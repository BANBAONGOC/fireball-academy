package com.fireball.academy.controller;

import com.fireball.academy.dto.request.WorkShiftRequest;
import com.fireball.academy.model.User;
import com.fireball.academy.model.WorkShift;
import com.fireball.academy.service.WorkShiftService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.DayOfWeek;
import java.util.List;

/** Lịch dạy hằng tuần. GET: ADMIN, MANAGER, COACH — thêm/sửa/xóa: ADMIN, MANAGER. */
@RestController
@RequestMapping("/api/schedules")
@RequiredArgsConstructor
public class WorkShiftController {

    private final WorkShiftService workShiftService;

    @GetMapping
    public List<WorkShift> list(@AuthenticationPrincipal User actor,
                                @RequestParam(required = false) DayOfWeek day,
                                @RequestParam(required = false) String facility) {
        return workShiftService.list(actor, day, facility);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WorkShift create(@AuthenticationPrincipal User actor, @Valid @RequestBody WorkShiftRequest request) {
        return workShiftService.create(actor, request);
    }

    @PutMapping("/{id}")
    public WorkShift update(@PathVariable String id, @Valid @RequestBody WorkShiftRequest request) {
        return workShiftService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        workShiftService.delete(id);
    }
}
