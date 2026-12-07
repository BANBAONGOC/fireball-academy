package com.fireball.academy.service;

import com.fireball.academy.model.Attendance;
import com.fireball.academy.model.Facility;
import com.fireball.academy.model.Payment;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.ShiftCoach;
import com.fireball.academy.model.Student;
import com.fireball.academy.model.User;
import com.fireball.academy.model.WorkShift;
import com.fireball.academy.repository.AttendanceRepository;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.PaymentRepository;
import com.fireball.academy.repository.StudentRepository;
import com.fireball.academy.repository.WorkShiftRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/** Số liệu trang Tổng quan, tính trực tiếp từ MongoDB. */
@Service
@RequiredArgsConstructor
public class DashboardService {

    private static final String[] DAY_SHORT = {"T2", "T3", "T4", "T5", "T6", "T7", "CN"};

    private final StudentRepository studentRepository;
    private final PaymentRepository paymentRepository;
    private final AttendanceRepository attendanceRepository;
    private final FacilityRepository facilityRepository;
    private final WorkShiftRepository workShiftRepository;
    private final WorkShiftService workShiftService;
    private final AccessScopeService scope;

    public Map<String, Object> summary(User actor) {
        LocalDate today = LocalDate.now();
        YearMonth thisMonth = YearMonth.from(today);
        boolean canSeeFinance = actor.getRole() == Role.ADMIN || actor.getRole() == Role.MANAGER;

        Map<String, Object> out = new LinkedHashMap<>();

        // ---- Học viên
        java.util.Set<String> facScope = scope.facilitiesOf(actor);
        List<Student> students = scope.students(actor);
        java.util.Set<String> ids = facScope == null ? null : students.stream().map(Student::getId).collect(Collectors.toSet());
        List<Student> active = students.stream().filter(s -> "ACTIVE".equals(s.getStatus())).toList();
        out.put("totalStudents", active.size());
        out.put("newStudentsThisMonth", students.stream()
                .filter(s -> s.getJoinDate() != null && YearMonth.from(s.getJoinDate()).equals(thisMonth)).count());
        out.put("activeClasses", active.stream().map(Student::getClassName).filter(Objects::nonNull).distinct().count());

        // ---- Cơ sở & HLV
        List<Facility> facilities = facilityRepository.findAll().stream()
                .filter(f -> facScope == null || facScope.contains(f.getName())).toList();
        out.put("totalFields", facilities.stream().filter(f -> "ACTIVE".equals(f.getStatus())).count());
        List<WorkShift> allShifts = workShiftRepository.findAll().stream().filter(s -> s.getDayOfWeek() != null)
                .filter(s -> facScope == null || facScope.contains(s.getFacilityName())).toList();
        out.put("totalCoaches", allShifts.stream().flatMap(s -> s.getCoaches().stream())
                .map(c -> WorkShiftService.normalizeName(c.getName())).distinct().count());

        // ---- Lịch dạy hôm nay (HLV chỉ thấy ca của mình)
        Map<String, String> managerByFacility = facilities.stream()
                .filter(f -> f.getName() != null && f.getContactName() != null)
                .collect(Collectors.toMap(Facility::getName, Facility::getContactName, (a, b) -> a));
        List<Map<String, Object>> sessions = new ArrayList<>();
        for (WorkShift s : workShiftService.list(actor, today.getDayOfWeek(), null)) {
            if (facScope != null && actor.getRole() == Role.MANAGER && !facScope.contains(s.getFacilityName())) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", s.getId());
            m.put("facility", s.getFacilityName());
            m.put("time", s.getStartTime() + " – " + s.getEndTime());
            m.put("coaches", s.getCoaches().stream().map(ShiftCoach::getName).toList());
            m.put("manager", managerByFacility.get(s.getFacilityName()));
            sessions.add(m);
        }
        out.put("todaySessions", sessions);

        // ---- Điểm danh 7 ngày qua
        List<Attendance> recent = attendanceRepository.findByDateGreaterThanEqualOrderByDateAsc(today.minusDays(6)).stream()
                .filter(a -> ids == null || ids.contains(a.getStudentId())).toList();
        long present = recent.stream().filter(a -> "PRESENT".equals(a.getStatus())).count();
        out.put("attendanceRate", recent.isEmpty() ? null : Math.round(present * 100.0 / recent.size()));
        List<Map<String, Object>> weekly = new ArrayList<>();
        Map<LocalDate, List<Attendance>> byDate = recent.stream().collect(Collectors.groupingBy(Attendance::getDate));
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            List<Attendance> list = byDate.get(d);
            if (list == null || list.isEmpty()) continue;
            long p = list.stream().filter(a -> "PRESENT".equals(a.getStatus())).count();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("day", DAY_SHORT[d.getDayOfWeek().getValue() - 1] + " " + String.format("%02d/%02d", d.getDayOfMonth(), d.getMonthValue()));
            m.put("rate", Math.round(p * 100.0 / list.size()));
            weekly.add(m);
        }
        out.put("weeklyAttendance", weekly);

        // ---- Cảnh báo
        List<Map<String, Object>> alerts = new ArrayList<>();
        long absent3 = attendanceRepository.findByDateGreaterThanEqualOrderByDateAsc(today.minusDays(30)).stream()
                .filter(a -> ids == null || ids.contains(a.getStudentId()))
                .collect(Collectors.groupingBy(Attendance::getStudentId))
                .values().stream()
                .filter(list -> {
                    List<Attendance> sorted = list.stream().sorted(Comparator.comparing(Attendance::getDate).reversed()).limit(3).toList();
                    return sorted.size() == 3 && sorted.stream().allMatch(a -> "ABSENT".equals(a.getStatus()));
                })
                .count();
        if (absent3 > 0) alerts.add(alert("warning", absent3 + " học viên vắng 3 buổi liên tiếp"));

        // ---- Học phí (chỉ Admin / Quản lý)
        List<Payment> monthPayments = paymentRepository.findByMonthOrderByStudentNameAsc(thisMonth.toString()).stream()
                .filter(p -> ids == null || ids.contains(p.getStudentId())).toList();
        long unpaid = monthPayments.stream().filter(p -> !"PAID".equals(p.getStatus())).count();
        long overdue = monthPayments.stream().filter(p -> "OVERDUE".equals(p.getStatus())).count();
        if (canSeeFinance) {
            long revenue = monthPayments.stream().filter(p -> "PAID".equals(p.getStatus())).mapToLong(Payment::getAmount).sum();
            long prevRevenue = paymentRepository.findByMonthOrderByStudentNameAsc(thisMonth.minusMonths(1).toString()).stream()
                    .filter(p -> ids == null || ids.contains(p.getStudentId()))
                    .filter(p -> "PAID".equals(p.getStatus())).mapToLong(Payment::getAmount).sum();
            out.put("monthlyRevenue", revenue);
            out.put("revenueGrowth", prevRevenue == 0 ? null : Math.round((revenue - prevRevenue) * 1000.0 / prevRevenue) / 10.0);
            out.put("unpaidCount", unpaid);
            List<Map<String, Object>> recentPayments = new ArrayList<>();
            List<Payment> recentList = ids == null ? paymentRepository.findTop8ByOrderByUpdatedAtDesc()
                    : monthPayments.stream().sorted(Comparator.comparing(Payment::getUpdatedAt, Comparator.nullsLast(Comparator.reverseOrder()))).limit(8).toList();
            for (Payment p : recentList) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", p.getId());
                m.put("student", p.getStudentName());
                m.put("className", p.getClassName());
                m.put("amount", p.getAmount());
                m.put("date", p.getPaidAt() != null ? p.getPaidAt().toString() : null);
                m.put("month", p.getMonth());
                m.put("status", p.getStatus());
                recentPayments.add(m);
            }
            out.put("recentPayments", recentPayments);
            if (overdue > 0) alerts.add(alert("danger", overdue + " học viên quá hạn đóng học phí tháng " + thisMonth.getMonthValue()));
        }

        facilities.stream().filter(f -> "MAINTENANCE".equals(f.getStatus()))
                .forEach(f -> alerts.add(alert("info", f.getName() + " đang bảo trì")));
        out.put("alerts", alerts);
        return out;
    }

    private static Map<String, Object> alert(String type, String text) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", type + "-" + text.hashCode());
        m.put("type", type);
        m.put("text", text);
        return m;
    }
}
