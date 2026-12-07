package com.fireball.academy.service;

import com.fireball.academy.dto.request.LeaveCreateRequest;
import com.fireball.academy.model.LeaveRequest;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.LeaveRequestRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Xin nghỉ phép của HLV và quản lý.
 * - HLV, quản lý: tạo đơn (kèm ảnh minh chứng), xem và hủy đơn của mình.
 * - Đơn của HLV: quản lý của cơ sở đó duyệt (Admin cũng duyệt được).
 * - Đơn của quản lý: chỉ Admin duyệt. Không ai tự duyệt đơn của mình.
 * Danh sách không trả kèm ảnh (nặng); xem chi tiết một đơn mới có ảnh.
 */
@Service
@RequiredArgsConstructor
public class LeaveRequestService {

    private static final Pattern IMAGE = Pattern.compile("^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$");
    private static final int MAX_DAYS = 60;

    private final LeaveRequestRepository repository;
    private final AccessScopeService scope;

    public LeaveRequest create(User actor, LeaveCreateRequest req) {
        if (actor.getRole() != Role.COACH && actor.getRole() != Role.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ HLV và quản lý được xin nghỉ phép");
        }
        String facility = req.getFacilityName().trim();
        scope.check(actor, facility);

        if (req.getToDate().isBefore(req.getFromDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu");
        }
        int days = (int) ChronoUnit.DAYS.between(req.getFromDate(), req.getToDate()) + 1;
        if (days > MAX_DAYS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mỗi đơn nghỉ tối đa " + MAX_DAYS + " ngày");
        }
        if (!repository.findByUserIdAndStatusInAndFromDateLessThanEqualAndToDateGreaterThanEqual(
                actor.getId(), List.of("PENDING", "APPROVED"), req.getToDate(), req.getFromDate()).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Bạn đã có đơn nghỉ khác trùng thời gian này");
        }

        List<String> images = new ArrayList<>();
        if (req.getImages() != null) {
            for (String img : req.getImages()) {
                if (img == null || img.isBlank()) continue;
                if (!IMAGE.matcher(img).matches()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh không hợp lệ (chỉ nhận JPG, PNG, WEBP)");
                }
                images.add(img);
            }
        }

        LeaveRequest l = LeaveRequest.builder()
                .userId(actor.getId())
                .userName(actor.getFullName())
                .role(actor.getRole().name())
                .facilityName(facility)
                .leaveType(req.getLeaveType())
                .fromDate(req.getFromDate())
                .toDate(req.getToDate())
                .days(days)
                .reason(req.getReason().trim())
                .images(images)
                .imageCount(images.size())
                .status("PENDING")
                .build();
        return light(repository.save(l));
    }

    public List<LeaveRequest> mine(User actor) {
        return repository.findByUserIdOrderByCreatedAtDesc(actor.getId()).stream().map(LeaveRequestService::light).toList();
    }

    /** Đơn cần duyệt / theo dõi: ADMIN thấy tất cả; MANAGER thấy đơn của HLV trong cơ sở của mình. */
    public List<LeaveRequest> review(User actor, String status, String facilityName) {
        return repository.findAll().stream()
                .filter(l -> canView(actor, l) && !l.getUserId().equals(actor.getId()))
                .filter(l -> status == null || status.isBlank() || status.equals(l.getStatus()))
                .filter(l -> facilityName == null || facilityName.isBlank() || facilityName.equals(l.getFacilityName()))
                .sorted(Comparator.comparing(LeaveRequest::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(LeaveRequestService::light)
                .toList();
    }

    /** Chi tiết một đơn (kèm ảnh minh chứng). */
    public LeaveRequest get(User actor, String id) {
        LeaveRequest l = find(id);
        if (!l.getUserId().equals(actor.getId()) && !canView(actor, l)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xem đơn này");
        }
        return l;
    }

    public LeaveRequest approve(User actor, String id, String note) {
        return decide(actor, id, "APPROVED", note);
    }

    public LeaveRequest reject(User actor, String id, String note) {
        if (note == null || note.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nhập lý do từ chối");
        }
        return decide(actor, id, "REJECTED", note);
    }

    /** Người xin nghỉ tự hủy khi đơn còn chờ duyệt (hoặc đã duyệt nhưng chưa đến ngày nghỉ). */
    public LeaveRequest cancel(User actor, String id) {
        LeaveRequest l = find(id);
        if (!l.getUserId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ người xin nghỉ mới hủy được đơn");
        }
        boolean ok = "PENDING".equals(l.getStatus())
                || ("APPROVED".equals(l.getStatus()) && l.getFromDate().isAfter(LocalDate.now()));
        if (!ok) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đơn này không thể hủy");
        }
        l.setStatus("CANCELLED");
        return light(repository.save(l));
    }

    // ===== nội bộ =====

    private LeaveRequest decide(User actor, String id, String status, String note) {
        LeaveRequest l = find(id);
        if (l.getUserId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không được tự duyệt đơn của mình");
        }
        if (!canReview(actor, l)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "MANAGER".equals(l.getRole()) ? "Đơn của quản lý chỉ Admin duyệt" : "Bạn không phụ trách cơ sở " + l.getFacilityName());
        }
        if (!"PENDING".equals(l.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đơn này đã được xử lý");
        }
        l.setStatus(status);
        l.setReviewedBy(actor.getFullName());
        l.setReviewedAt(Instant.now());
        l.setReviewNote(note == null || note.isBlank() ? null : note.trim());
        return light(repository.save(l));
    }

    private boolean canReview(User actor, LeaveRequest l) {
        if (actor.getRole() == Role.ADMIN) return true;
        return actor.getRole() == Role.MANAGER && "COACH".equals(l.getRole()) && scope.canAccess(actor, l.getFacilityName());
    }

    private boolean canView(User actor, LeaveRequest l) {
        return canReview(actor, l);
    }

    private LeaveRequest find(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn xin nghỉ"));
    }

    /** Bản nhẹ không kèm ảnh để trả về trong danh sách. */
    private static LeaveRequest light(LeaveRequest l) {
        return l.toBuilder().images(new ArrayList<>()).build();
    }
}
