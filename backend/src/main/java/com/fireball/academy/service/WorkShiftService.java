package com.fireball.academy.service;

import com.fireball.academy.dto.request.WorkShiftRequest;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.ShiftCoach;
import com.fireball.academy.model.User;
import com.fireball.academy.model.WorkShift;
import com.fireball.academy.repository.UserRepository;
import com.fireball.academy.repository.WorkShiftRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.time.DayOfWeek;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Lịch dạy cố định hằng tuần.
 * - ADMIN / MANAGER: xem tất cả, thêm / sửa / xóa ca.
 * - COACH: chỉ thấy các ca có tên mình (khớp theo tài khoản hoặc theo họ tên).
 */
@Service
@RequiredArgsConstructor
public class WorkShiftService {

    private final WorkShiftRepository workShiftRepository;
    private final UserRepository userRepository;

    /** So khớp họ tên: bỏ dấu, viết thường, gộp khoảng trắng. */
    public static String normalizeName(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s.trim(), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return n.replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    public List<WorkShift> list(User actor, DayOfWeek day, String facilityName) {
        List<WorkShift> all = workShiftRepository.findAll().stream()
                .filter(s -> s.getDayOfWeek() != null) // bỏ qua ca kiểu cũ (theo ngày)
                .filter(s -> day == null || s.getDayOfWeek() == day)
                .filter(s -> facilityName == null || facilityName.isBlank() || facilityName.equals(s.getFacilityName()))
                .sorted(Comparator.comparing(WorkShift::getDayOfWeek).thenComparing(WorkShift::getStartTime))
                .toList();

        if (actor.getRole() == Role.COACH) {
            String me = normalizeName(actor.getFullName());
            return all.stream()
                    .filter(s -> s.getCoaches().stream().anyMatch(c ->
                            actor.getId().equals(c.getUserId()) || normalizeName(c.getName()).equals(me)))
                    .toList();
        }
        return all;
    }

    public WorkShift create(User actor, WorkShiftRequest req) {
        WorkShift shift = new WorkShift();
        shift.setCreatedBy(actor.getFullName());
        apply(shift, req);
        return workShiftRepository.save(shift);
    }

    public WorkShift update(String id, WorkShiftRequest req) {
        WorkShift shift = workShiftRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ca dạy"));
        apply(shift, req);
        return workShiftRepository.save(shift);
    }

    public void delete(String id) {
        if (!workShiftRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ca dạy");
        }
        workShiftRepository.deleteById(id);
    }

    /** Dùng chung cho form và cho việc nhập lịch có sẵn. */
    public List<ShiftCoach> toCoaches(List<WorkShiftRequest.CoachItem> items) {
        Map<String, User> accounts = userRepository.findByRoleIn(EnumSet.of(Role.COACH)).stream()
                .filter(User::isActive)
                .collect(Collectors.toMap(u -> normalizeName(u.getFullName()), Function.identity(), (a, b) -> a));
        return items.stream()
                .map(i -> {
                    String name = i.getName().trim().replaceAll("\\s+", " ");
                    User acc = accounts.get(normalizeName(name));
                    String note = i.getNote() == null || i.getNote().isBlank() ? null : i.getNote().trim();
                    return ShiftCoach.builder().name(name).userId(acc == null ? null : acc.getId()).note(note).build();
                })
                .toList();
    }

    private void apply(WorkShift shift, WorkShiftRequest req) {
        if (req.getEndTime().compareTo(req.getStartTime()) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giờ kết thúc phải sau giờ bắt đầu");
        }
        shift.setFacilityName(req.getFacilityName().trim());
        shift.setDayOfWeek(req.getDayOfWeek());
        shift.setStartTime(req.getStartTime());
        shift.setEndTime(req.getEndTime());
        shift.setCoaches(toCoaches(req.getCoaches()));
        shift.setNote(req.getNote() == null || req.getNote().isBlank() ? null : req.getNote().trim());
    }
}
