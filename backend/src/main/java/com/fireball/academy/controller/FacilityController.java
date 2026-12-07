package com.fireball.academy.controller;

import com.fireball.academy.dto.request.FacilityRequest;
import com.fireball.academy.model.Facility;
import com.fireball.academy.model.FacilityContractFile;
import com.fireball.academy.model.User;
import com.fireball.academy.service.FacilityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/** Cơ sở tập luyện. GET: ADMIN, MANAGER, COACH (chỉ cơ sở trong phạm vi) — thêm/sửa/xóa: ADMIN, MANAGER. */
@RestController
@RequestMapping("/api/facilities")
@RequiredArgsConstructor
public class FacilityController {

    private final FacilityService facilityService;

    @GetMapping
    public List<Facility> list(@AuthenticationPrincipal User actor, @RequestParam(required = false) String status) {
        return facilityService.list(actor, status);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Facility create(@AuthenticationPrincipal User actor, @Valid @RequestBody FacilityRequest request) {
        return facilityService.create(actor, request);
    }

    @PutMapping("/{id}")
    public Facility update(@AuthenticationPrincipal User actor, @PathVariable String id,
                           @Valid @RequestBody FacilityRequest request) {
        return facilityService.update(actor, id, request);
    }

    /** Ảnh hợp đồng thuê sân – chỉ Admin (service kiểm tra lại quyền). */
    @PostMapping(value = "/{id}/contract-files", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Facility uploadContractFile(@AuthenticationPrincipal User actor, @PathVariable String id,
                                       @RequestParam("file") MultipartFile file) {
        return facilityService.addContractFile(actor, id, file);
    }

    @GetMapping("/{id}/contract-files/{fileId}")
    public ResponseEntity<byte[]> contractFile(@AuthenticationPrincipal User actor, @PathVariable String id,
                                               @PathVariable String fileId) {
        FacilityContractFile f = facilityService.getContractFile(actor, id, fileId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(f.getContentType()))
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.noStore())
                .body(f.getData());
    }

    @DeleteMapping("/{id}/contract-files/{fileId}")
    public Facility removeContractFile(@AuthenticationPrincipal User actor, @PathVariable String id,
                                       @PathVariable String fileId) {
        return facilityService.removeContractFile(actor, id, fileId);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User actor, @PathVariable String id) {
        facilityService.delete(actor, id);
    }
}
