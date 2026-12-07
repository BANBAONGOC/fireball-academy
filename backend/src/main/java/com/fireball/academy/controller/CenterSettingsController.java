package com.fireball.academy.controller;

import com.fireball.academy.dto.request.CenterSettingsRequest;
import com.fireball.academy.model.CenterSettings;
import com.fireball.academy.model.User;
import com.fireball.academy.service.CenterSettingsService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Thông tin trung tâm. GET: nhân viên — PUT: chỉ ADMIN. */
@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
public class CenterSettingsController {

    private final CenterSettingsService service;

    @GetMapping
    public CenterSettings get() {
        return service.get();
    }

    @PutMapping
    public CenterSettings update(@AuthenticationPrincipal User actor, @Valid @RequestBody CenterSettingsRequest request) {
        return service.update(actor, request);
    }
}
