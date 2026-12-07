package com.fireball.academy.service;

import com.fireball.academy.dto.request.StaffAttendanceRequest;
import com.fireball.academy.model.LeaveRequest;
import com.fireball.academy.model.Role;
import com.fireball.academy.dto.request.StaffAttendancePhotoRequest;
import com.fireball.academy.model.StaffAttendance;
import com.fireball.academy.model.StaffAttendanceDay;
import com.fireball.academy.model.User;
import com.fireball.academy.model.WorkShift;
import com.fireball.academy.repository.LeaveRequestRepository;
import com.fireball.academy.repository.StaffAttendanceDayRepository;
import com.fireball.academy.repository.StaffAttendanceRepository;
import com.fireball.academy.repository.UserRepository;
import com.fireball.academy.repository.WorkShiftRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Điểm danh nhân sự theo cơ sở.
 * - COACH (HLV): danh sách lấy từ Lịch làm việc của ngày đó + HLV được gán cơ sở.
 * - MANAGER (quản lý): các quản lý được gán cơ sở.
 * - ADMIN điểm danh (và tải ảnh) được mọi cơ sở; MANAGER chỉ cơ sở của mình; HLV không tự điểm danh.
 */
@Service
@RequiredArgsConstructor
public class StaffAttendanceService {

    private static final Pattern IMAGE = Pattern.compile("^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$");

    private static final int MAX_PHOTOS = 6;

    private final StaffAttendanceRepository repository;
    private final StaffAttendanceDayRepository dayRepository;
    private final LeaveRequestRepository leaveRepository;
    private final WorkShiftRepository workShiftRepository;
    private final UserRepository userRepository;
    private final AccessScopeService scope;

    /** Một dòng trong bảng điểm danh (kèm trạng thái đã lưu, nếu có). */
    public record Row(String staffKey, String name, String userId, String shiftTime,
                      String status, String note, String evidenceImage, String recordedBy,
                      String leaveStatus, String leaveNote) {}

    private record Person(String key, String name, String userId, String shiftTime) {}

    public List<Row> roster(User actor, String kind, String facilityName, LocalDate date) {
        checkRead(actor, kind, facilityName);
        LocalDate d = date == null ? LocalDate.now() : date;

        Map<String, Person> people = people(kind, facilityName, d);
        Map<String, StaffAttendance> saved = new LinkedHashMap<>();
        repository.findByDateAndKindAndFacilityName(d, kind, facilityName).forEach(a -> saved.put(a.getStaffKey(), a));

        // Người đã được điểm danh nhưng sau đó không còn trong lịch vẫn giữ lại để không mất dữ liệu
        saved.forEach((key, a) -> people.putIfAbsent(key,
                new Person(key, a.getStaffName(), a.getUserId(), a.getShiftTime())));

        // Đơn xin nghỉ phép (chờ duyệt / đã duyệt) trùng ngày này, để người điểm danh biết
        Map<String, LeaveRequest> leaves = new LinkedHashMap<>();
        leaveRepository.findByFromDateLessThanEqualAndToDateGreaterThanEqual(d, d).stream()
                .filter(l -> "PENDING".equals(l.getStatus()) || "APPROVED".equals(l.getStatus()))
                .forEach(l -> leaves.merge(l.getUserId(), l, (x, y) -> "APPROVED".equals(x.getStatus()) ? x : y));

        List<Row> rows = new ArrayList<>();
        for (Person p : people.values()) {
            LeaveRequest lv = p.userId() == null ? null : leaves.get(p.userId());
            StaffAttendance a = saved.get(p.key());
            rows.add(new Row(p.key(), p.name(), p.userId(), p.shiftTime(),
                    a == null ? null : a.getStatus(), a == null ? null : a.getNote(),
                    a == null ? null : a.getEvidenceImage(), a == null ? null : a.getRecordedBy(),
                    lv == null ? null : lv.getStatus(),
                    lv == null ? null : lv.getFromDate() + " → " + lv.getToDate() + ": " + lv.getReason()));
        }
        rows.sort(Comparator.comparing(Row::name, String.CASE_INSENSITIVE_ORDER));
        return rows;
    }

    public List<Row> save(User actor, StaffAttendanceRequest req) {
        String facility = req.getFacilityName().trim();
        checkWrite(actor, req.getKind(), facility);
        if (req.getDate().isAfter(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể điểm danh cho ngày trong tương lai");
        }
        Map<String, Person> people = people(req.getKind(), facility, req.getDate());
        repository.findByDateAndKindAndFacilityName(req.getDate(), req.getKind(), facility)
                .forEach(a -> people.putIfAbsent(a.getStaffKey(),
                        new Person(a.getStaffKey(), a.getStaffName(), a.getUserId(), a.getShiftTime())));

        List<StaffAttendance> toSave = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (StaffAttendanceRequest.Item item : req.getRecords()) {
            Person p = people.get(item.getStaffKey());
            if (p == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Người này không thuộc danh sách điểm danh của " + facility);
            }
            if (!seen.add(p.key())) continue;
            StaffAttendance a = repository
                    .findByDateAndKindAndFacilityNameAndStaffKey(req.getDate(), req.getKind(), facility, p.key())
                    .orElseGet(() -> StaffAttendance.builder()
                            .kind(req.getKind()).facilityName(facility).date(req.getDate()).staffKey(p.key()).build());
            a.setStaffName(p.name());
            a.setUserId(p.userId());
            a.setShiftTime(p.shiftTime());
            a.setStatus(item.getStatus());
            boolean absent = "ABSENT".equals(item.getStatus()) || "EXCUSED".equals(item.getStatus());
            boolean late = "LATE".equals(item.getStatus());
            a.setNote((absent || late) && item.getNote() != null && !item.getNote().isBlank() ? item.getNote().trim() : null);
            applyEvidence(a, item.getEvidenceImage(), absent);
            a.setRecordedBy(actor.getFullName());
            toSave.add(a);
        }
        repository.saveAll(toSave);
        return roster(actor, req.getKind(), facility, req.getDate());
    }

    // ===== Hình ảnh của ngày =====

    public List<String> photos(User actor, String kind, String facilityName, LocalDate date) {
        checkRead(actor, kind, facilityName);
        return dayRepository.findByDateAndKindAndFacilityName(date == null ? LocalDate.now() : date, kind, facilityName.trim())
                .map(StaffAttendanceDay::getImages).orElseGet(List::of);
    }

    public List<String> addPhoto(User actor, StaffAttendancePhotoRequest req) {
        String facility = req.getFacilityName().trim();
        checkWrite(actor, req.getKind(), facility);
        if (req.getDate().isAfter(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể tải ảnh cho ngày trong tương lai");
        }
        if (!IMAGE.matcher(req.getImage()).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh không hợp lệ (chỉ nhận JPG, PNG, WEBP)");
        }
        StaffAttendanceDay day = dayRepository.findByDateAndKindAndFacilityName(req.getDate(), req.getKind(), facility)
                .orElseGet(() -> StaffAttendanceDay.builder()
                        .kind(req.getKind()).facilityName(facility).date(req.getDate()).build());
        if (day.getImages().size() >= MAX_PHOTOS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tối đa " + MAX_PHOTOS + " ảnh cho mỗi ngày");
        }
        day.getImages().add(req.getImage());
        day.setUpdatedBy(actor.getFullName());
        return dayRepository.save(day).getImages();
    }

    public List<String> removePhoto(User actor, String kind, String facilityName, LocalDate date, int index) {
        checkWrite(actor, kind, facilityName);
        StaffAttendanceDay day = dayRepository.findByDateAndKindAndFacilityName(date, kind, facilityName.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Chưa có ảnh nào"));
        if (index < 0 || index >= day.getImages().size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh");
        }
        day.getImages().remove(index);
        day.setUpdatedBy(actor.getFullName());
        return dayRepository.save(day).getImages();
    }

    // ===== nội bộ =====

    private static void validateKind(String kind) {
        if (!"COACH".equals(kind) && !"MANAGER".equals(kind)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Loại điểm danh không hợp lệ");
        }
    }

    /** Xem: ADMIN (mọi cơ sở) và MANAGER (cơ sở của mình). */
    private void checkRead(User actor, String kind, String facilityName) {
        validateKind(kind);
        if (actor.getRole() != Role.ADMIN && actor.getRole() != Role.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xem điểm danh nhân sự");
        }
        scope.check(actor, facilityName);
    }

    /** Thao tác (điểm danh, tải ảnh): ADMIN (mọi cơ sở) hoặc MANAGER của cơ sở. HLV không tự điểm danh. */
    private void checkWrite(User actor, String kind, String facilityName) {
        validateKind(kind);
        if (actor.getRole() == Role.ADMIN) return;
        if (actor.getRole() != Role.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền điểm danh nhân sự");
        }
        scope.check(actor, facilityName);
    }

    /** Danh sách người cần điểm danh của một cơ sở trong một ngày. */
    private Map<String, Person> people(String kind, String facility, LocalDate date) {
        Map<String, Person> people = new LinkedHashMap<>();
        Set<String> names = new HashSet<>();

        if ("COACH".equals(kind)) {
            Map<String, List<String>> times = new LinkedHashMap<>();
            Map<String, Person> base = new LinkedHashMap<>();
            for (WorkShift s : workShiftRepository.findAll()) {
                if (s.getDayOfWeek() != date.getDayOfWeek() || !facility.equals(s.getFacilityName())) continue;
                s.getCoaches().forEach(c -> {
                    String norm = WorkShiftService.normalizeName(c.getName());
                    String key = c.getUserId() != null && !c.getUserId().isBlank() ? c.getUserId() : "name:" + norm;
                    base.putIfAbsent(key, new Person(key, c.getName(), blankToNull(c.getUserId()), null));
                    times.computeIfAbsent(key, k -> new ArrayList<>())
                            .add(s.getStartTime() + "–" + s.getEndTime());
                });
            }
            base.forEach((key, p) -> {
                people.put(key, new Person(key, p.name(), p.userId(), String.join(", ", times.get(key))));
                names.add(WorkShiftService.normalizeName(p.name()));
            });
        }

        Role role = "COACH".equals(kind) ? Role.COACH : Role.MANAGER;
        for (User u : userRepository.findByRoleInAndActiveTrue(List.of(role))) {
            if (u.getFacilities() == null || !u.getFacilities().contains(facility)) continue;
            String norm = WorkShiftService.normalizeName(u.getFullName());
            if (people.containsKey(u.getId()) || names.contains(norm)) continue;
            people.put(u.getId(), new Person(u.getId(), u.getFullName(), u.getId(), null));
            names.add(norm);
        }
        return people;
    }

    private void applyEvidence(StaffAttendance a, String img, boolean absent) {
        if (!absent) {
            a.setEvidenceImage(null);
            return;
        }
        if (img == null) return; // giữ ảnh cũ
        if (img.isBlank()) {
            a.setEvidenceImage(null);
        } else if (IMAGE.matcher(img).matches()) {
            a.setEvidenceImage(img);
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh giấy phép không hợp lệ (chỉ nhận JPG, PNG, WEBP)");
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }
}
