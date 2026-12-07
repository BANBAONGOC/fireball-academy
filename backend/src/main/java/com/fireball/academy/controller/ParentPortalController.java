package com.fireball.academy.controller;

import com.fireball.academy.dto.request.FeedbackRequest;
import com.fireball.academy.dto.request.ReviewRequest;
import com.fireball.academy.model.CenterSettings;
import com.fireball.academy.model.Feedback;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.UserRepository;
import com.fireball.academy.service.CenterSettingsService;
import com.fireball.academy.service.FeedbackService;
import com.fireball.academy.service.ReviewService;
import com.fireball.academy.service.WorkShiftService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Cổng phụ huynh – chỉ tài khoản PARENT. */
@RestController
@RequestMapping("/api/parent")
@RequiredArgsConstructor
public class ParentPortalController {

    private final UserRepository userRepository;
    private final FacilityRepository facilityRepository;
    private final FeedbackService feedbackService;
    private final ReviewService reviewService;
    private final CenterSettingsService centerSettingsService;

    public record StaffItem(String id, String fullName, Role role, String roleLabel, boolean canReview) {
    }

    /** Thông tin trung tâm hiển thị cho phụ huynh – lấy từ "Thông tin trung tâm" và "Cơ sở tập luyện". */
    @GetMapping("/center")
    public Map<String, Object> center() {
        CenterSettings cs = centerSettingsService.get();
        Map<String, Object> info = new LinkedHashMap<>();
        info.put("name", cs.getName());
        info.put("slogan", cs.getSlogan());
        info.put("address", cs.getAddress());
        info.put("hotline", cs.getHotline());
        info.put("email", cs.getEmail());
        info.put("openingHours", cs.getOpeningHours());
        info.put("classes", cs.getClasses());
        info.put("rules", cs.getRules());
        info.put("facilities", facilityRepository.findByStatus("ACTIVE", Sort.by("displayOrder").ascending().and(Sort.by("name"))).stream()
                .map(f -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("name", f.getName());
                    m.put("address", f.getAddress());
                    m.put("pitchCount", f.getPitchCount());
                    m.put("pitchType", f.getPitchType());
                    m.put("openingHours", f.getOpeningHours());
                    m.put("contactPhone", f.getContactPhone());
                    return m;
                })
                .toList());
        return info;
    }

    /** Sân con đang tập – phụ huynh chỉ đánh giá được HLV của các sân này */
    @GetMapping("/review-facilities")
    public Set<String> reviewFacilities(@AuthenticationPrincipal User parent) {
        return reviewService.facilitiesOf(parent);
    }

    /** Danh sách HLV và Quản lý; canReview = người ở sân con đang tập, được phép đánh giá */
    @GetMapping("/staff")
    public List<StaffItem> staff(@AuthenticationPrincipal User parent) {
        Set<String> reviewable = reviewService.reviewableNames(parent);
        return userRepository.findByRoleInAndActiveTrue(EnumSet.of(Role.COACH, Role.MANAGER)).stream()
                .sorted(Comparator.comparing(User::getRole).thenComparing(User::getFullName,
                        Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)))
                .map(u -> new StaffItem(u.getId(), u.getFullName(), u.getRole(), u.getRole().getLabel(), reviewable.contains(WorkShiftService.normalizeName(u.getFullName()))))
                .toList();
    }

    @PostMapping("/feedback")
    @ResponseStatus(HttpStatus.CREATED)
    public Feedback sendFeedback(@AuthenticationPrincipal User parent, @Valid @RequestBody FeedbackRequest request) {
        return feedbackService.create(parent, request);
    }

    /** Phụ huynh chỉ xem được phản ánh của chính mình */
    @GetMapping("/feedback")
    public List<Feedback> myFeedback(@AuthenticationPrincipal User parent) {
        return feedbackService.findMine(parent);
    }

    /** Gửi đánh giá. Phụ huynh KHÔNG xem lại được đánh giá – chỉ Admin xem. */
    @PostMapping("/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> sendReview(@AuthenticationPrincipal User parent, @Valid @RequestBody ReviewRequest request) {
        reviewService.create(parent, request);
        return Map.of("message", "Cảm ơn bạn đã gửi đánh giá!");
    }
}
