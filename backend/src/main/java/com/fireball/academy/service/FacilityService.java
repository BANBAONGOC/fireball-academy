package com.fireball.academy.service;

import com.fireball.academy.dto.request.FacilityRequest;
import com.fireball.academy.model.Facility;
import com.fireball.academy.model.FacilityContractFile;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.FacilityContractFileRepository;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.FeePolicyHistoryRepository;
import com.fireball.academy.repository.FeePolicyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * Cơ sở tập luyện. Admin thấy tất cả; Quản lý / HLV chỉ thấy cơ sở trong phạm vi của mình (AccessScopeService).
 * Thêm/sửa/xóa: ADMIN, MANAGER (chỉ với cơ sở mình phụ trách).
 */
@Service
@RequiredArgsConstructor
public class FacilityService {

    private static final Sort ORDER = Sort.by("displayOrder").ascending().and(Sort.by("name").ascending());

    private final FacilityRepository facilityRepository;
    private final FeePolicyRepository feePolicyRepository;
    private final FeePolicyHistoryRepository feePolicyHistoryRepository;
    private final FacilityContractFileRepository contractFileRepository;
    private final AccessScopeService scope;

    /** Danh sách không lọc theo người dùng – chỉ dùng cho tác vụ nội bộ của hệ thống. */
    public List<Facility> list(String status) {
        return status == null || status.isBlank()
                ? facilityRepository.findAll(ORDER)
                : facilityRepository.findByStatus(status, ORDER);
    }

    /** Danh sách cơ sở người dùng được xem. */
    public List<Facility> list(User actor, String status) {
        List<Facility> all = list(status);
        Set<String> allowed = scope.facilitiesOf(actor);
        List<Facility> visible = allowed == null ? all : all.stream().filter(f -> allowed.contains(f.getName())).toList();
        visible.forEach(f -> maskContract(actor, f));
        return visible;
    }

    public Facility create(User actor, FacilityRequest req) {
        scope.check(actor, req.getName().trim());
        Facility f = new Facility();
        apply(f, req, actor);
        return maskContract(actor, facilityRepository.save(f));
    }

    public Facility update(User actor, String id, FacilityRequest req) {
        Facility f = facilityRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy cơ sở"));
        scope.check(actor, f.getName());
        scope.check(actor, req.getName().trim());
        String oldName = f.getName();
        apply(f, req, actor);
        Facility saved = facilityRepository.save(f);
        // Chính sách học phí gắn với cơ sở theo tên → đổi tên thì đổi theo, tránh mất liên kết
        if (!oldName.equals(saved.getName())) {
            feePolicyRepository.findByFacilityName(oldName).ifPresent(p -> {
                p.setFacilityName(saved.getName());
                feePolicyRepository.save(p);
            });
            var history = feePolicyHistoryRepository.findByFacilityName(oldName);
            history.forEach(h -> h.setFacilityName(saved.getName()));
            feePolicyHistoryRepository.saveAll(history);
        }
        return maskContract(actor, saved);
    }

    public void delete(User actor, String id) {
        Facility f = facilityRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy cơ sở"));
        scope.check(actor, f.getName());
        contractFileRepository.deleteByFacilityId(id);
        facilityRepository.deleteById(id);
    }

    public void delete(String id) {
        if (!facilityRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy cơ sở");
        }
        contractFileRepository.deleteByFacilityId(id);
        facilityRepository.deleteById(id);
    }

    private void apply(Facility f, FacilityRequest req, User actor) {
        String name = req.getName().trim();
        facilityRepository.findByNameIgnoreCase(name)
                .filter(other -> !other.getId().equals(f.getId()))
                .ifPresent(other -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Đã có cơ sở tên \"" + name + "\"");
                });
        f.setName(name);
        f.setDisplayOrder(req.getDisplayOrder());
        f.setAddress(blankToNull(req.getAddress()));
        f.setMapUrl(blankToNull(req.getMapUrl()));
        f.setPitchCount(req.getPitchCount());
        f.setPitchType(blankToNull(req.getPitchType()));
        f.setOpeningHours(blankToNull(req.getOpeningHours()));
        if (req.getWeeklyPitches() != null) f.setWeeklyPitches(new ArrayList<>(req.getWeeklyPitches()));
        f.setContactName(blankToNull(req.getContactName()));
        f.setContactPhone(blankToNull(req.getContactPhone()));
        f.setStatus(req.getStatus() == null ? "ACTIVE" : req.getStatus());
        f.setNote(blankToNull(req.getNote()));
        // Hợp đồng thuê sân: chỉ Admin được thay đổi; vai trò khác giữ nguyên giá trị cũ
        if (actor.getRole() == Role.ADMIN) {
            if (req.getContractStart() != null && req.getContractEnd() != null
                    && req.getContractEnd().isBefore(req.getContractStart())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ngày hết hạn hợp đồng phải sau ngày bắt đầu");
            }
            f.setContractStart(req.getContractStart());
            f.setContractEnd(req.getContractEnd());
            f.setRentAmount(req.getRentAmount());
            f.setRentPeriod(blankToNull(req.getRentPeriod()));
            f.setOwnerName(blankToNull(req.getOwnerName()));
            f.setOwnerPhone(blankToNull(req.getOwnerPhone()));
            f.setContractNote(blankToNull(req.getContractNote()));
        }
        f.setUpdatedBy(actor.getFullName());
    }

    /** Ẩn thông tin hợp đồng với người không phải Admin (chỉ thay đổi bản trả về, không lưu lại DB). */
    private static Facility maskContract(User actor, Facility f) {
        if (actor.getRole() != Role.ADMIN) {
            f.setContractStart(null);
            f.setContractEnd(null);
            f.setRentAmount(null);
            f.setRentPeriod(null);
            f.setOwnerName(null);
            f.setOwnerPhone(null);
            f.setContractNote(null);
            f.setContractFiles(null);
        }
        return f;
    }

    // ===== Ảnh hợp đồng thuê sân (chỉ Admin) =====

    private static final long MAX_FILE_BYTES = 5L * 1024 * 1024;
    private static final int MAX_FILES = 10;

    public Facility addContractFile(User actor, String id, MultipartFile file) {
        requireAdmin(actor);
        Facility f = findFacility(id);
        scope.check(actor, f.getName());
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chưa chọn ảnh");
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mỗi ảnh tối đa 5MB");
        }
        List<Facility.ContractFile> files = f.getContractFiles() == null ? new ArrayList<>() : new ArrayList<>(f.getContractFiles());
        if (files.size() >= MAX_FILES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tối đa " + MAX_FILES + " ảnh hợp đồng cho mỗi cơ sở");
        }
        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không đọc được ảnh");
        }
        String type = sniffImageType(data);
        if (type == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF");
        }
        FacilityContractFile saved = contractFileRepository.save(FacilityContractFile.builder()
                .facilityId(f.getId()).name(safeName(file.getOriginalFilename())).contentType(type)
                .size(data.length).data(data).build());
        files.add(new Facility.ContractFile(saved.getId(), saved.getName(), type, data.length, Instant.now()));
        f.setContractFiles(files);
        f.setUpdatedBy(actor.getFullName());
        return facilityRepository.save(f);
    }

    public FacilityContractFile getContractFile(User actor, String id, String fileId) {
        requireAdmin(actor);
        Facility f = findFacility(id);
        scope.check(actor, f.getName());
        return contractFileRepository.findById(fileId)
                .filter(c -> id.equals(c.getFacilityId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh hợp đồng"));
    }

    public Facility removeContractFile(User actor, String id, String fileId) {
        requireAdmin(actor);
        Facility f = findFacility(id);
        scope.check(actor, f.getName());
        List<Facility.ContractFile> files = f.getContractFiles() == null ? new ArrayList<>() : new ArrayList<>(f.getContractFiles());
        if (!files.removeIf(c -> fileId.equals(c.getId()))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh hợp đồng");
        }
        contractFileRepository.findById(fileId).filter(c -> id.equals(c.getFacilityId())).ifPresent(contractFileRepository::delete);
        f.setContractFiles(files);
        f.setUpdatedBy(actor.getFullName());
        return facilityRepository.save(f);
    }

    private Facility findFacility(String id) {
        return facilityRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy cơ sở"));
    }

    private static void requireAdmin(User actor) {
        if (actor.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Admin được xem và thay đổi hợp đồng thuê sân");
        }
    }

    /** Nhận dạng loại ảnh từ nội dung (không tin vào tên file / content-type do client gửi). */
    private static String sniffImageType(byte[] d) {
        if (d.length >= 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF) return "image/jpeg";
        if (d.length >= 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G') return "image/png";
        if (d.length >= 6 && d[0] == 'G' && d[1] == 'I' && d[2] == 'F' && d[3] == '8') return "image/gif";
        if (d.length >= 12 && d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F'
                && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P') return "image/webp";
        return null;
    }

    private static String safeName(String original) {
        if (original == null || original.isBlank()) return "hop-dong";
        String n = original.replace('\\', '/');
        n = n.substring(n.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}<>\"]", "").trim();
        if (n.isEmpty()) return "hop-dong";
        return n.length() > 100 ? n.substring(n.length() - 100) : n;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
