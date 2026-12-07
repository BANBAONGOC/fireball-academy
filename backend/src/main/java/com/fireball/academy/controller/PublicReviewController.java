package com.fireball.academy.controller;

import com.fireball.academy.dto.request.PublicReviewRequest;
import com.fireball.academy.model.User;
import com.fireball.academy.service.ReviewService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** Gửi đánh giá HLV từ trang chủ, không cần đăng nhập. Chỉ GỬI được; xem đánh giá vẫn chỉ dành cho ADMIN. */
@RestController
@RequestMapping("/api/public/reviews")
@RequiredArgsConstructor
public class PublicReviewController {

    private final ReviewService reviewService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> send(@AuthenticationPrincipal User user, @Valid @RequestBody PublicReviewRequest body,
                                    HttpServletRequest request) {
        reviewService.createFromHome(user, body, request.getRemoteAddr());
        return Map.of("message", "Cảm ơn bạn đã gửi đánh giá!");
    }
}
