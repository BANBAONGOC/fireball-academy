package com.fireball.academy.controller;

import com.fireball.academy.dto.request.FeePolicyRequest;
import com.fireball.academy.model.FeePolicy;
import com.fireball.academy.model.FeePolicyHistory;
import com.fireball.academy.model.User;
import com.fireball.academy.service.FeePolicyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Chính sách học phí theo cơ sở. GET: ADMIN, MANAGER (chỉ cơ sở của mình) — sửa/xóa: ADMIN. */
@RestController
@RequestMapping("/api/fee-policies")
@RequiredArgsConstructor
public class FeePolicyController {

    private final FeePolicyService feePolicyService;

    @GetMapping
    public List<FeePolicy> list(@AuthenticationPrincipal User actor) {
        return feePolicyService.list(actor);
    }

    /** Lịch sử đổi chính sách học phí của một cơ sở (mới nhất trước) */
    @GetMapping("/history")
    public List<FeePolicyHistory> history(@AuthenticationPrincipal User actor, @RequestParam String facilityName) {
        return feePolicyService.history(actor, facilityName);
    }

    /** Tạo mới hoặc cập nhật chính sách của một cơ sở */
    @PutMapping
    public FeePolicy save(@AuthenticationPrincipal User actor, @Valid @RequestBody FeePolicyRequest request) {
        return feePolicyService.save(actor, request);
    }

    /** ?facilityName=... – bỏ chính sách riêng, quay về mức chung */
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User actor, @RequestParam String facilityName) {
        feePolicyService.delete(actor, facilityName);
    }
}
