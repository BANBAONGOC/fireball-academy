package com.fireball.academy.service;

import com.fireball.academy.dto.request.AttendanceBulkRequest;
import com.fireball.academy.model.Attendance;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.Student;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.AttendanceRepository;
import com.fireball.academy.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** Điểm danh – xem và lưu theo ngày, theo cơ sở, theo lớp. Mỗi cơ sở có bản điểm danh riêng. */
@Service
@RequiredArgsConstructor
public class AttendanceService {

    private static final Pattern IMAGE_DATA_URL = Pattern.compile("^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$");

    private final AttendanceRepository attendanceRepository;
    private final StudentRepository studentRepository;
    private final AccessScopeService scope;

    public List<Attendance> list(User actor, LocalDate date, String className) {
        return list(actor, date, className, null);
    }

    public List<Attendance> list(User actor, LocalDate date, String className, String facilityName) {
        LocalDate d = date == null ? LocalDate.now() : date;
        boolean hasFacility = facilityName != null && !facilityName.isBlank();
        if (hasFacility) {
            scope.check(actor, facilityName);
        }
        List<Attendance> list = className == null || className.isBlank()
                ? attendanceRepository.findByDateOrderByClassNameAscStudentNameAsc(d)
                : attendanceRepository.findByDateAndClassNameOrderByStudentNameAsc(d, className);
        Set<String> ids = scope.studentIds(actor);
        return list.stream()
                .filter(a -> ids == null || ids.contains(a.getStudentId()))
                .filter(a -> !hasFacility || facilityName.equals(a.getFacilityName()))
                .toList();
    }

    /** Ghi (hoặc sửa) điểm danh của một buổi tại một cơ sở. */
    public List<Attendance> saveBulk(User actor, AttendanceBulkRequest req) {
        if (actor.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin chỉ xem điểm danh, không thao tác. Quản lý / HLV của cơ sở điểm danh.");
        }
        if (req.getDate().isAfter(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể điểm danh cho ngày trong tương lai");
        }
        String facility = req.getFacilityName().trim();
        scope.check(actor, facility);

        Map<String, Student> students = studentRepository.findAllById(
                        req.getRecords().stream().map(AttendanceBulkRequest.Item::getStudentId).toList())
                .stream().collect(Collectors.toMap(Student::getId, Function.identity()));
        List<Attendance> toSave = new ArrayList<>();
        for (AttendanceBulkRequest.Item item : req.getRecords()) {
            Student s = students.get(item.getStudentId());
            if (s == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không tìm thấy học viên " + item.getStudentId());
            }
            if (!facility.equals(s.getFacilityName())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Học viên " + s.getFullName() + " không thuộc cơ sở " + facility);
            }
            scope.check(actor, s.getFacilityName());
            Attendance a = attendanceRepository.findByStudentIdAndDate(s.getId(), req.getDate())
                    .orElseGet(() -> Attendance.builder().studentId(s.getId()).date(req.getDate()).build());
            a.setStudentName(s.getFullName());
            a.setClassName(req.getClassName());
            a.setFacilityName(s.getFacilityName());
            a.setStatus(item.getStatus());
            a.setNote(item.getNote() == null || item.getNote().isBlank() ? null : item.getNote().trim());
            applyEvidence(a, item);
            a.setRecordedBy(actor.getFullName());
            toSave.add(a);
        }
        return attendanceRepository.saveAll(toSave);
    }

    /** Ảnh giấy phép chỉ có ý nghĩa khi học viên nghỉ. */
    private void applyEvidence(Attendance a, AttendanceBulkRequest.Item item) {
        if ("PRESENT".equals(item.getStatus())) {
            a.setEvidenceImage(null);
            return;
        }
        String img = item.getEvidenceImage();
        if (img == null) {
            return; // giữ nguyên ảnh cũ
        }
        if (img.isBlank()) {
            a.setEvidenceImage(null);
            return;
        }
        if (!IMAGE_DATA_URL.matcher(img).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh giấy phép không hợp lệ (chỉ nhận JPG, PNG, WEBP)");
        }
        a.setEvidenceImage(img);
    }
}
