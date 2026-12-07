package com.fireball.academy.controller;

import com.fireball.academy.model.User;
import com.fireball.academy.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** Trang Tổng quan – ADMIN, MANAGER, COACH (HLV không thấy số liệu học phí). */
@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/summary")
    public Map<String, Object> summary(@AuthenticationPrincipal User actor) {
        return dashboardService.summary(actor);
    }
}
