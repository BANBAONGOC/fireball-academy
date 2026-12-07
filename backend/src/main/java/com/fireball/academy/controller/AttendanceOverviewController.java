package com.fireball.academy.controller;

import com.fireball.academy.service.AttendanceOverviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

/** Tổng quan điểm danh (học viên + HLV + quản lý) theo ngày / tháng / quý — chỉ ADMIN (chặn trong SecurityConfig). */
@RestController
@RequestMapping("/api/attendance-overview")
@RequiredArgsConstructor
public class AttendanceOverviewController {

    private final AttendanceOverviewService service;

    /** ?period=DAY|MONTH|QUARTER|YEAR&date=2026-11-20&facilityName=... (date là một ngày bất kỳ trong kỳ) */
    @GetMapping
    public AttendanceOverviewService.Overview overview(
            @RequestParam String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String facilityName) {
        return service.overview(period, date, facilityName);
    }

    /** Xu hướng % điểm danh theo tháng, quý (của năm chứa date) và theo năm (5 năm gần nhất). */
    @GetMapping("/trend")
    public AttendanceOverviewService.Trend trend(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String facilityName) {
        return service.trend(date, facilityName);
    }
}
