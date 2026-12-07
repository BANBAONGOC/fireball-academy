package com.fireball.academy.controller;

import com.fireball.academy.dto.request.FeedbackUpdateRequest;
import com.fireball.academy.model.Feedback;
import com.fireball.academy.model.User;
import com.fireball.academy.service.FeedbackService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Xử lý phản ánh của phụ huynh – ADMIN và MANAGER. */
@RestController
@RequestMapping("/api/feedback")
@RequiredArgsConstructor
public class FeedbackController {

    private final FeedbackService feedbackService;

    @GetMapping
    public List<Feedback> list(@RequestParam(required = false) String status) {
        return feedbackService.findAll(status);
    }

    @PatchMapping("/{id}")
    public Feedback update(@AuthenticationPrincipal User staff, @PathVariable String id,
                           @Valid @RequestBody FeedbackUpdateRequest request) {
        return feedbackService.update(staff, id, request);
    }
}
