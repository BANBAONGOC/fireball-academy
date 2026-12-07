package com.fireball.academy.service;

import com.fireball.academy.dto.request.PublicReviewRequest;
import com.fireball.academy.dto.request.ReviewRequest;
import com.fireball.academy.model.Facility;
import com.fireball.academy.model.Review;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.ShiftCoach;
import com.fireball.academy.model.Student;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.ReviewRepository;
import com.fireball.academy.repository.StudentRepository;
import com.fireball.academy.repository.UserRepository;
import com.fireball.academy.repository.WorkShiftRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Comparator;
import java.util.Deque;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final UserRepository userRepository;
    private final WorkShiftRepository workShiftRepository;
    private final StudentRepository studentRepository;
    private final FacilityRepository facilityRepository;

    /** Chống gửi rác: mỗi địa chỉ mạng tối đa 10 lần gửi mỗi giờ, tính cả lần sai (để không dò được số điện thoại) */
    private static final int MAX_PER_HOUR = 10;
    private final Map<String, Deque<Instant>> recentByIp = new ConcurrentHashMap<>();

    /** Thống kê điểm trung bình theo từng HLV / quản lý */
    public record ReviewSummary(String targetUserId, String targetName, Role targetRole, String roleLabel,
                                double average, long count) {
    }

    public void create(User parent, ReviewRequest req) {
        User target = userRepository.findById(req.getTargetUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người được đánh giá"));
        if (target.getRole() != Role.COACH && target.getRole() != Role.MANAGER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ được đánh giá HLV hoặc Quản lý");
        }
        if (!target.isActive()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Người này hiện không còn làm việc tại trung tâm");
        }
        if (!reviewableNames(parent).contains(WorkShiftService.normalizeName(target.getFullName()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn chỉ đánh giá được HLV và quản lý ở sân con đang tập");
        }
        reviewRepository.save(Review.builder()
                .facilityName(String.join(", ", facilitiesOf(parent)))
                .parentId(parent.getId())
                .parentName(parent.getFullName())
                .targetUserId(target.getId())
                .targetName(target.getFullName())
                .targetRole(target.getRole())
                .rating(req.getRating())
                .comment(req.getComment() == null ? null : req.getComment().trim())
                .build());
    }

    /**
     * Các sân con của phụ huynh đang tập, theo hồ sơ học viên có cùng số điện thoại.
     * Chưa có hồ sơ khớp số thì lấy sân phụ huynh khai lúc đăng ký (Admin đã duyệt).
     */
    public Set<String> facilitiesOf(User parent) {
        Set<String> found = facilitiesOfPhone(parent.getPhone());
        if (found.isEmpty() && parent.getChildFacility() != null) found.add(parent.getChildFacility());
        return found;
    }

    private Set<String> facilitiesOfPhone(String phone) {
        Set<String> out = new LinkedHashSet<>();
        if (phone == null || phone.isBlank()) return out;
        for (Student s : studentRepository.findByParentPhone(phone.trim())) {
            boolean active = s.getStatus() == null || "ACTIVE".equals(s.getStatus());
            if (active && s.getFacilityName() != null && !s.getFacilityName().isBlank()) out.add(s.getFacilityName());
        }
        return out;
    }

    /** Họ tên (đã chuẩn hóa) của HLV có ca dạy và quản lý ở sân con đang tập – những người phụ huynh được đánh giá */
    public Set<String> reviewableNames(User parent) {
        Set<String> names = new HashSet<>();
        for (String f : facilitiesOf(parent)) {
            coachesAt(f).forEach(c -> names.add(WorkShiftService.normalizeName(c)));
            facilityRepository.findByNameIgnoreCase(f).map(Facility::getContactName).filter(n -> !n.isBlank())
                    .ifPresent(n -> names.add(WorkShiftService.normalizeName(n)));
        }
        return names;
    }

    private List<String> coachesAt(String facilityName) {
        String key = WorkShiftService.normalizeName(facilityName);
        return workShiftRepository.findAll().stream()
                .filter(s -> s.getCoaches() != null && s.getFacilityName() != null && WorkShiftService.normalizeName(s.getFacilityName()).equals(key))
                .flatMap(s -> s.getCoaches().stream()).map(ShiftCoach::getName)
                .filter(n -> n != null && !n.isBlank())
                .toList();
    }

    /** Gửi từ trang chủ. user = null nếu khách chưa đăng nhập. */
    public void createFromHome(User user, PublicReviewRequest req, String ip) {
        if (user != null && user.getRole() != Role.PARENT) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản của trung tâm không gửi đánh giá được. Hãy đăng xuất nếu bạn muốn gửi với tư cách phụ huynh.");
        }
        boolean guest = user == null;
        if (guest && (req.getFullName() == null || req.getFullName().isBlank() || req.getPhone() == null || req.getPhone().isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập họ tên và số điện thoại");
        }

        checkRate(ip);
        // Con tập sân nào chỉ đánh giá được HLV của sân đó
        String wanted = WorkShiftService.normalizeName(req.getFacilityName());
        String facility = (guest ? facilitiesOfPhone(req.getPhone()) : facilitiesOf(user)).stream()
                .filter(f -> WorkShiftService.normalizeName(f).equals(wanted)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, guest
                        ? "Số điện thoại này không có học viên đang tập tại " + req.getFacilityName().trim() + ". Hãy dùng số đã đăng ký với trung tâm và chọn đúng sân con đang tập."
                        : "Con của bạn không tập tại " + req.getFacilityName().trim() + " nên không đánh giá được HLV của sân này."));
        String key = WorkShiftService.normalizeName(req.getCoachName());
        String coach = coachesAt(facility).stream()
                .filter(n -> WorkShiftService.normalizeName(n).equals(key)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Huấn luyện viên này không dạy tại " + facility));
        String targetId = userRepository.findByRoleIn(EnumSet.of(Role.COACH, Role.MANAGER)).stream()
                .filter(u -> WorkShiftService.normalizeName(u.getFullName()).equals(key))
                .map(User::getId).findFirst().orElse("ten:" + key);

        Instant dayAgo = Instant.now().minus(Duration.ofDays(1));
        boolean sent = guest
                ? reviewRepository.existsByPhoneAndTargetUserIdAndCreatedAtAfter(req.getPhone(), targetId, dayAgo)
                : reviewRepository.existsByParentIdAndTargetUserIdAndCreatedAtAfter(user.getId(), targetId, dayAgo);
        if (sent) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Bạn vừa đánh giá huấn luyện viên này. Mỗi người gửi một lần trong 24 giờ.");
        }
        reviewRepository.save(Review.builder()
                .parentId(guest ? null : user.getId())
                .parentName(guest ? req.getFullName().trim() : user.getFullName())
                .guest(guest)
                .phone(guest ? req.getPhone() : user.getPhone())
                .targetUserId(targetId)
                .targetName(coach.trim())
                .targetRole(Role.COACH)
                .facilityName(facility)
                .rating(req.getRating())
                .comment(req.getComment() == null || req.getComment().isBlank() ? null : req.getComment().trim())
                .build());
    }

    private void checkRate(String ip) {
        Instant hourAgo = Instant.now().minus(Duration.ofHours(1));
        if (recentByIp.size() > 5000) recentByIp.values().removeIf(q -> q.isEmpty() || q.peekLast().isBefore(hourAgo));
        recentByIp.compute(ip, (k, old) -> {
            Deque<Instant> q = old == null ? new ArrayDeque<>() : old;
            while (!q.isEmpty() && q.peekFirst().isBefore(hourAgo)) q.pollFirst();
            if (q.size() >= MAX_PER_HOUR) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Bạn đã gửi quá nhiều lần. Vui lòng thử lại sau một giờ.");
            }
            q.addLast(Instant.now());
            return q;
        });
    }

    public void delete(String id) {
        if (!reviewRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đánh giá");
        }
        reviewRepository.deleteById(id);
    }

    public List<Review> findAll(String targetUserId) {
        return targetUserId == null || targetUserId.isBlank()
                ? reviewRepository.findAllByOrderByCreatedAtDesc()
                : reviewRepository.findByTargetUserIdOrderByCreatedAtDesc(targetUserId);
    }

    public List<ReviewSummary> summary() {
        Map<String, List<Review>> byTarget = reviewRepository.findAll().stream()
                .collect(Collectors.groupingBy(Review::getTargetUserId));
        return byTarget.values().stream()
                .map(list -> {
                    Review first = list.get(0);
                    double avg = list.stream().mapToInt(Review::getRating).average().orElse(0);
                    return new ReviewSummary(first.getTargetUserId(), first.getTargetName(), first.getTargetRole(),
                            first.getTargetRole() == null ? null : first.getTargetRole().getLabel(),
                            Math.round(avg * 10) / 10.0, list.size());
                })
                .sorted(Comparator.comparingDouble(ReviewSummary::average).reversed())
                .toList();
    }
}
