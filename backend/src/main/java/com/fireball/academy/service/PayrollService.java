package com.fireball.academy.service;

import com.fireball.academy.model.Facility;
import com.fireball.academy.model.Payroll;
import com.fireball.academy.model.Staff;
import com.fireball.academy.model.User;
import com.fireball.academy.model.WorkShift;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.PayrollRepository;
import com.fireball.academy.repository.StaffRepository;
import com.fireball.academy.repository.WorkShiftRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Lương nhân viên – chỉ ADMIN.
 * Số ca / tháng tính từ Lịch làm việc:
 *  - HLV: các ca có tên mình.
 *  - Quản lý: các ca tại những cơ sở mình phụ trách (quản lý sân).
 */
@Service
@RequiredArgsConstructor
public class PayrollService {

    private final PayrollRepository payrollRepository;
    private final StaffRepository staffRepository;
    private final WorkShiftRepository workShiftRepository;
    private final FacilityRepository facilityRepository;
    private final TransactionService transactionService;

    public List<Payroll> list(String month) {
        return payrollRepository.findByMonthOrderByPositionDescStaffNameAsc(parse(month).toString());
    }

    /** Tạo bảng lương tháng cho mọi nhân sự đang làm việc chưa có bảng lương tháng đó. */
    public Map<String, Object> generate(String month) {
        YearMonth ym = parse(month);
        List<WorkShift> shifts = workShiftRepository.findAll().stream().filter(s -> s.getDayOfWeek() != null).toList();
        List<Facility> facilities = facilityRepository.findAll();

        List<Payroll> created = new ArrayList<>();
        int noRate = 0;
        for (Staff st : staffRepository.findAll()) {
            if (!"WORKING".equals(st.getStatus())) continue;
            if (payrollRepository.existsByStaffIdAndMonth(st.getId(), ym.toString())) continue;
            String payType = st.getPayType() == null ? "PER_SHIFT" : st.getPayType();
            long rate = st.getPayRate() == null ? 0 : st.getPayRate();
            if (rate == 0) noRate++;
            int count = countShifts(st, ym, shifts, facilities);
            Payroll p = Payroll.builder()
                    .staffId(st.getId()).staffName(st.getFullName()).position(st.getPosition())
                    .month(ym.toString()).payType(payType).rate(rate).shiftCount(count)
                    .bonus(0).deduction(0).status("PENDING").build();
            recalc(p);
            created.add(p);
        }
        payrollRepository.saveAll(created);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("month", ym.toString());
        out.put("created", created.size());
        out.put("withoutRate", noRate);
        return out;
    }

    /** Sửa số ca, thưởng, khấu trừ, đơn giá, ghi chú (chỉ khi chưa trả). */
    public Payroll update(String id, Map<String, Object> body) {
        Payroll p = find(id);
        if ("PAID".equals(p.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bảng lương đã trả – hãy hủy trả lương trước khi sửa");
        }
        if (body.get("shiftCount") instanceof Number n) p.setShiftCount(nonNeg(n.intValue(), "Số ca"));
        if (body.get("rate") instanceof Number n) p.setRate(nonNeg(n.longValue(), "Đơn giá"));
        if (body.get("bonus") instanceof Number n) p.setBonus(nonNeg(n.longValue(), "Thưởng"));
        if (body.get("deduction") instanceof Number n) p.setDeduction(nonNeg(n.longValue(), "Khấu trừ"));
        if (body.get("note") instanceof String s) p.setNote(s.isBlank() ? null : s.trim());
        recalc(p);
        return payrollRepository.save(p);
    }

    /** Đánh dấu đã trả lương → tự ghi khoản CHI vào sổ thu chi. */
    public Payroll pay(User actor, String id, String method) {
        Payroll p = find(id);
        if (p.getTotal() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tổng lương bằng 0 – hãy nhập mức lương trước");
        }
        p.setStatus("PAID");
        p.setPaidAt(LocalDate.now());
        p.setMethod("TRANSFER".equals(method) ? "TRANSFER" : "CASH");
        p.setPaidBy(actor.getFullName());
        Payroll saved = payrollRepository.save(p);
        YearMonth ym = YearMonth.parse(p.getMonth());
        transactionService.upsertForRef("PAYROLL", p.getId(), "EXPENSE", "SALARY", p.getTotal(), p.getPaidAt(),
                "Lương tháng " + String.format("%02d/%d", ym.getMonthValue(), ym.getYear()) + " – " + p.getStaffName(),
                p.getMethod(), actor.getFullName());
        return saved;
    }

    public Payroll unpay(String id) {
        Payroll p = find(id);
        p.setStatus("PENDING");
        p.setPaidAt(null);
        p.setMethod(null);
        p.setPaidBy(null);
        transactionService.removeForRef("PAYROLL", p.getId());
        return payrollRepository.save(p);
    }

    public void delete(String id) {
        Payroll p = find(id);
        if ("PAID".equals(p.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bảng lương đã trả – hãy hủy trả lương trước khi xóa");
        }
        payrollRepository.delete(p);
    }

    private int countShifts(Staff st, YearMonth ym, List<WorkShift> shifts, List<Facility> facilities) {
        String me = WorkShiftService.normalizeName(st.getFullName());
        List<WorkShift> mine;
        if ("MANAGER".equals(st.getPosition())) {
            Set<String> managed = facilities.stream()
                    .filter(f -> WorkShiftService.normalizeName(f.getContactName()).equals(me))
                    .map(Facility::getName).collect(Collectors.toSet());
            mine = shifts.stream().filter(s -> managed.contains(s.getFacilityName())).toList();
        } else {
            mine = shifts.stream().filter(s -> s.getCoaches().stream()
                    .anyMatch(c -> WorkShiftService.normalizeName(c.getName()).equals(me))).toList();
        }
        int total = 0;
        for (WorkShift s : mine) total += occurrences(ym, s.getDayOfWeek());
        return total;
    }

    /** Số lần một thứ trong tuần xuất hiện trong tháng */
    private static int occurrences(YearMonth ym, DayOfWeek day) {
        int n = 0;
        for (int d = 1; d <= ym.lengthOfMonth(); d++) if (ym.atDay(d).getDayOfWeek() == day) n++;
        return n;
    }

    private static void recalc(Payroll p) {
        long base = "MONTHLY".equals(p.getPayType()) ? p.getRate() : p.getRate() * p.getShiftCount();
        p.setBaseAmount(base);
        p.setTotal(Math.max(0, base + p.getBonus() - p.getDeduction()));
    }

    private Payroll find(String id) {
        return payrollRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bảng lương"));
    }

    private static <T extends Number> T nonNeg(T v, String label) {
        if (v.longValue() < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " không được âm");
        return v;
    }

    private static YearMonth parse(String month) {
        if (month == null || month.isBlank()) return YearMonth.now();
        try {
            return YearMonth.parse(month);
        } catch (DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tháng không hợp lệ (yyyy-MM)");
        }
    }
}
