package com.fireball.academy.service;

import com.fireball.academy.dto.request.StaffRequest;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.Staff;
import com.fireball.academy.model.StaffPhoto;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.StaffPhotoRepository;
import com.fireball.academy.repository.StaffRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Nhân sự.
 * - ADMIN: thêm / sửa / xóa mọi hồ sơ.
 * - MANAGER: xem tất cả; thêm / sửa / xóa hồ sơ HLV (không sửa hồ sơ Quản lý).
 */
@Service
@RequiredArgsConstructor
public class StaffService {

    private static final long MAX_PHOTO_BYTES = 5L * 1024 * 1024;

    private final StaffRepository staffRepository;
    private final StaffPhotoRepository photoRepository;

    /** Quản lý không được xem mức lương. */
    public List<Staff> list(User actor) {
        boolean admin = actor.getRole() == Role.ADMIN;
        return staffRepository.findAll().stream()
                .peek(s -> { if (!admin) s.setPayRate(null); })
                .sorted(Comparator.comparing(Staff::getPosition, Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(s -> WorkShiftService.normalizeName(s.getFullName())))
                .toList();
    }

    public Staff create(User actor, StaffRequest req) {
        checkCanEdit(actor, req.getPosition());
        checkDuplicate(req.getFullName(), null);
        Staff s = new Staff();
        apply(s, req, actor);
        return staffRepository.save(s);
    }

    public Staff update(User actor, String id, StaffRequest req) {
        Staff s = find(id);
        checkCanEdit(actor, s.getPosition());
        checkCanEdit(actor, req.getPosition());
        checkDuplicate(req.getFullName(), id);
        apply(s, req, actor);
        return staffRepository.save(s);
    }

    public void delete(User actor, String id) {
        Staff s = find(id);
        checkCanEdit(actor, s.getPosition());
        staffRepository.delete(s);
        photoRepository.deleteByStaffId(id);
    }

    // ===== Ảnh đại diện (công khai trên trang chủ) =====

    /** Thêm hoặc đổi ảnh đại diện; trả về id ảnh mới. */
    public String setPhoto(User actor, String id, MultipartFile file) {
        Staff s = find(id);
        checkCanEdit(actor, s.getPosition());
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chưa chọn ảnh");
        }
        if (file.getSize() > MAX_PHOTO_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh tối đa 5MB");
        }
        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không đọc được ảnh");
        }
        String type = HomePhotoService.sniffImageType(data);
        if (type == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ nhận ảnh JPG, PNG hoặc WEBP");
        }
        StaffPhoto photo = photoRepository.save(StaffPhoto.builder().staffId(id).contentType(type).data(data).build());
        s.setPhotoId(photo.getId());
        s.setUpdatedBy(actor.getFullName());
        staffRepository.save(s);
        photoRepository.deleteByStaffIdAndIdNot(id, photo.getId());
        return photo.getId();
    }

    public void removePhoto(User actor, String id) {
        Staff s = find(id);
        checkCanEdit(actor, s.getPosition());
        s.setPhotoId(null);
        s.setUpdatedBy(actor.getFullName());
        staffRepository.save(s);
        photoRepository.deleteByStaffId(id);
    }

    public StaffPhoto getPhoto(String photoId) {
        return photoRepository.findById(photoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh"));
    }

    /** Số điện thoại của các Quản lý đang làm việc, theo họ tên đã chuẩn hóa (không có HLV). */
    public Map<String, String> managerPhonesByName() {
        Map<String, String> out = new HashMap<>();
        for (Staff s : staffRepository.findAll()) {
            if ("MANAGER".equals(s.getPosition()) && !"LEFT".equals(s.getStatus()) && s.getPhone() != null && !s.getPhone().isBlank()) {
                out.put(WorkShiftService.normalizeName(s.getFullName()), s.getPhone().trim());
            }
        }
        return out;
    }

    /** Ảnh đại diện theo họ tên đã chuẩn hóa, của những người chưa nghỉ việc. */
    public Map<String, String> photoIdsByName() {
        Map<String, String> out = new HashMap<>();
        for (Staff s : staffRepository.findAll()) {
            if (s.getPhotoId() != null && !"LEFT".equals(s.getStatus())) {
                out.put(WorkShiftService.normalizeName(s.getFullName()), s.getPhotoId());
            }
        }
        return out;
    }

    private Staff find(String id) {
        return staffRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ nhân sự"));
    }

    private void checkCanEdit(User actor, String position) {
        if (actor.getRole() == Role.ADMIN) return;
        if (actor.getRole() == Role.MANAGER && "COACH".equals(position)) return;
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn chỉ được quản lý hồ sơ HLV");
    }

    private void checkDuplicate(String fullName, String exceptId) {
        String n = WorkShiftService.normalizeName(fullName);
        boolean dup = staffRepository.findAll().stream()
                .anyMatch(s -> !s.getId().equals(exceptId) && WorkShiftService.normalizeName(s.getFullName()).equals(n));
        if (dup) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đã có hồ sơ tên \"" + fullName.trim() + "\"");
        }
    }

    private void apply(Staff s, StaffRequest r, User actor) {
        s.setFullName(r.getFullName().trim().replaceAll("\\s+", " "));
        s.setPosition(r.getPosition());
        s.setEmploymentType(r.getEmploymentType() == null ? "OFFICIAL" : r.getEmploymentType());
        s.setPhone(blank(r.getPhone()));
        s.setEmail(blank(r.getEmail()));
        s.setDateOfBirth(r.getDateOfBirth());
        s.setStartDate(r.getStartDate());
        s.setStatus(r.getStatus() == null ? "WORKING" : r.getStatus());
        s.setNote(blank(r.getNote()));
        // Chỉ Admin được đặt mức lương
        if (actor.getRole() == Role.ADMIN) {
            if (r.getPayType() != null) s.setPayType(r.getPayType());
            s.setPayRate(r.getPayRate());
        }
        s.setUpdatedBy(actor.getFullName());
    }

    private static String blank(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }
}
