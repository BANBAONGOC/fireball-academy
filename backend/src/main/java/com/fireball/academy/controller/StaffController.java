package com.fireball.academy.controller;

import com.fireball.academy.dto.request.StaffRequest;
import com.fireball.academy.model.Staff;
import com.fireball.academy.model.User;
import com.fireball.academy.service.StaffService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

/** Nhân sự – ADMIN, MANAGER (MANAGER chỉ sửa hồ sơ HLV, kiểm tra trong StaffService). */
@RestController
@RequestMapping("/api/staff")
@RequiredArgsConstructor
public class StaffController {

    private final StaffService staffService;

    @GetMapping
    public List<Staff> list(@AuthenticationPrincipal User actor) {
        return staffService.list(actor);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Staff create(@AuthenticationPrincipal User actor, @Valid @RequestBody StaffRequest request) {
        return staffService.create(actor, request);
    }

    @PutMapping("/{id}")
    public Staff update(@AuthenticationPrincipal User actor, @PathVariable String id, @Valid @RequestBody StaffRequest request) {
        return staffService.update(actor, id, request);
    }

    /** Ảnh đại diện; trả về { photoId } */
    @PostMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, String> uploadPhoto(@AuthenticationPrincipal User actor, @PathVariable("id") String id,
                                           @RequestParam("file") MultipartFile file) {
        return Map.of("photoId", staffService.setPhoto(actor, id, file));
    }

    @DeleteMapping("/{id}/photo")
    public Map<String, String> removePhoto(@AuthenticationPrincipal User actor, @PathVariable("id") String id) {
        staffService.removePhoto(actor, id);
        return Map.of();
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User actor, @PathVariable String id) {
        staffService.delete(actor, id);
    }
}
