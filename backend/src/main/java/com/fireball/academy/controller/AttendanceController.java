package com.fireball.academy.controller;

import com.fireball.academy.dto.request.AttendanceBulkRequest;
import com.fireball.academy.model.Attendance;
import com.fireball.academy.model.User;
import com.fireball.academy.service.AttendanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** Điểm danh – ADMIN, MANAGER, COACH. Mỗi người chỉ thao tác trên cơ sở trong phạm vi của mình. */
@RestController
@RequestMapping("/api/attendance")
@RequiredArgsConstructor
public class AttendanceController {

    private final AttendanceService attendanceService;

    /** ?date=2026-11-20&facilityName=...&className=... */
    @GetMapping
    public List<Attendance> list(@AuthenticationPrincipal User actor,
                                 @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                 @RequestParam(required = false) String className,
                                 @RequestParam(required = false) String facilityName,
                                 @RequestParam(required = false, defaultValue = "false") boolean light) {
        List<Attendance> list = attendanceService.list(actor, date, className, facilityName);
        if (light) {
            // Không trả ảnh (base64 rất nặng) – chỉ đánh dấu có/không có ảnh
            list.forEach(a -> {
                a.setHasEvidence(a.getEvidenceImage() != null && !a.getEvidenceImage().isBlank());
                a.setEvidenceImage(null);
            });
        }
        return list;
    }

    /** Lưu điểm danh một buổi của một lớp tại một cơ sở */
    @PostMapping("/bulk")
    public List<Attendance> saveBulk(@AuthenticationPrincipal User actor, @Valid @RequestBody AttendanceBulkRequest request) {
        return attendanceService.saveBulk(actor, request);
    }
}
