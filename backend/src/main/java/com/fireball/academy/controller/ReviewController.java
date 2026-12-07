package com.fireball.academy.controller;

import com.fireball.academy.model.Review;
import com.fireball.academy.service.ReviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Xem đánh giá HLV / Quản lý – CHỈ ADMIN (chặn trong SecurityConfig). */
@RestController
@RequestMapping("/api/admin/reviews")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    @GetMapping
    public List<Review> list(@RequestParam(required = false) String targetUserId) {
        return reviewService.findAll(targetUserId);
    }

    /** Xóa đánh giá rác */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") String id) {
        reviewService.delete(id);
    }

    @GetMapping("/summary")
    public List<ReviewService.ReviewSummary> summary() {
        return reviewService.summary();
    }
}
