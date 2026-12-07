package com.fireball.academy.controller;

import com.fireball.academy.dto.request.StaffAttendancePhotoRequest;
import com.fireball.academy.dto.request.StaffAttendanceRequest;
import com.fireball.academy.model.User;
import com.fireball.academy.service.StaffAttendanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** Điểm danh HLV / quản lý. ADMIN: cả hai. MANAGER: chỉ HLV của cơ sở mình. */
@RestController
@RequestMapping("/api/staff-attendance")
@RequiredArgsConstructor
public class StaffAttendanceController {

    private final StaffAttendanceService service;

    /** ?kind=COACH|MANAGER&facilityName=...&date=2026-11-20 */
    @GetMapping
    public List<StaffAttendanceService.Row> roster(@AuthenticationPrincipal User actor,
                                                   @RequestParam String kind,
                                                   @RequestParam String facilityName,
                                                   @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.roster(actor, kind, facilityName, date);
    }

    @PostMapping
    public List<StaffAttendanceService.Row> save(@AuthenticationPrincipal User actor,
                                                 @Valid @RequestBody StaffAttendanceRequest request) {
        return service.save(actor, request);
    }

    // ----- Hình ảnh của ngày (tối đa 6 ảnh / cơ sở / ngày) -----

    @GetMapping("/photos")
    public List<String> photos(@AuthenticationPrincipal User actor,
                               @RequestParam String kind,
                               @RequestParam String facilityName,
                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.photos(actor, kind, facilityName, date);
    }

    @PostMapping("/photos")
    public List<String> addPhoto(@AuthenticationPrincipal User actor, @Valid @RequestBody StaffAttendancePhotoRequest request) {
        return service.addPhoto(actor, request);
    }

    @DeleteMapping("/photos")
    public List<String> removePhoto(@AuthenticationPrincipal User actor,
                                    @RequestParam String kind,
                                    @RequestParam String facilityName,
                                    @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                    @RequestParam int index) {
        return service.removePhoto(actor, kind, facilityName, date, index);
    }
}
