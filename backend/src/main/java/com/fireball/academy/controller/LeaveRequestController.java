package com.fireball.academy.controller;

import com.fireball.academy.dto.request.LeaveCreateRequest;
import com.fireball.academy.dto.request.LeaveReviewRequest;
import com.fireball.academy.model.LeaveRequest;
import com.fireball.academy.model.User;
import com.fireball.academy.service.LeaveRequestService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Xin nghỉ phép. HLV / quản lý: tạo, xem, hủy đơn của mình.
 * ADMIN / MANAGER: danh sách đơn cần duyệt, duyệt / từ chối (quyền chi tiết kiểm tra trong service).
 */
@RestController
@RequestMapping("/api/leave-requests")
@RequiredArgsConstructor
public class LeaveRequestController {

    private final LeaveRequestService service;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public LeaveRequest create(@AuthenticationPrincipal User actor, @Valid @RequestBody LeaveCreateRequest request) {
        return service.create(actor, request);
    }

    @GetMapping("/mine")
    public List<LeaveRequest> mine(@AuthenticationPrincipal User actor) {
        return service.mine(actor);
    }

    /** Đơn cần duyệt: ?status=PENDING&facilityName=... */
    @GetMapping
    public List<LeaveRequest> review(@AuthenticationPrincipal User actor,
                                     @RequestParam(required = false) String status,
                                     @RequestParam(required = false) String facilityName) {
        return service.review(actor, status, facilityName);
    }

    @GetMapping("/{id}")
    public LeaveRequest get(@AuthenticationPrincipal User actor, @PathVariable String id) {
        return service.get(actor, id);
    }

    @PostMapping("/{id}/approve")
    public LeaveRequest approve(@AuthenticationPrincipal User actor, @PathVariable String id,
                                @Valid @RequestBody(required = false) LeaveReviewRequest request) {
        return service.approve(actor, id, request == null ? null : request.getNote());
    }

    @PostMapping("/{id}/reject")
    public LeaveRequest reject(@AuthenticationPrincipal User actor, @PathVariable String id,
                               @Valid @RequestBody LeaveReviewRequest request) {
        return service.reject(actor, id, request.getNote());
    }

    @PostMapping("/{id}/cancel")
    public LeaveRequest cancel(@AuthenticationPrincipal User actor, @PathVariable String id) {
        return service.cancel(actor, id);
    }
}
