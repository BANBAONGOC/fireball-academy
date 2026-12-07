package com.fireball.academy.controller;

import com.fireball.academy.dto.request.UniformHandoverRequest;
import com.fireball.academy.dto.request.UniformRejectRequest;
import com.fireball.academy.dto.request.UniformRequest;
import com.fireball.academy.model.Uniform;
import com.fireball.academy.model.UniformHandover;
import com.fireball.academy.model.User;
import com.fireball.academy.service.UniformService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Đồng phục.
 * Kho trung tâm + bàn giao/thu hồi: ADMIN. Xem tồn tại cơ sở và lịch sử bàn giao: ADMIN, MANAGER (chỉ cơ sở của mình).
 */
@RestController
@RequestMapping("/api/uniforms")
@RequiredArgsConstructor
public class UniformController {

    private final UniformService uniformService;

    // ----- Kho trung tâm (ADMIN) -----

    @GetMapping
    public List<Uniform> stock(@RequestParam(required = false) String type) {
        return uniformService.listStock(type);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Uniform create(@AuthenticationPrincipal User actor, @Valid @RequestBody UniformRequest request) {
        return uniformService.create(actor, request);
    }

    @PutMapping("/{id}")
    public Uniform update(@AuthenticationPrincipal User actor, @PathVariable String id,
                          @Valid @RequestBody UniformRequest request) {
        return uniformService.update(actor, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        uniformService.delete(id);
    }

    /** Quản lý của một cơ sở (để chọn người nhận khi bàn giao). */
    @GetMapping("/receivers")
    public List<UniformService.Receiver> receivers(@RequestParam String facilityName) {
        return uniformService.receivers(facilityName);
    }

    // ----- Tồn tại cơ sở & bàn giao -----

    @GetMapping("/holdings")
    public List<UniformService.Holding> holdings(@AuthenticationPrincipal User actor,
                                                 @RequestParam(required = false) String facilityName,
                                                 @RequestParam(required = false) String type) {
        return uniformService.holdings(actor, facilityName, type);
    }

    @GetMapping("/handovers")
    public List<UniformHandover> handovers(@AuthenticationPrincipal User actor,
                                           @RequestParam(required = false) String facilityName,
                                           @RequestParam(required = false) String type) {
        return uniformService.handovers(actor, facilityName, type);
    }

    @PostMapping("/handovers")
    @ResponseStatus(HttpStatus.CREATED)
    public UniformHandover handover(@AuthenticationPrincipal User actor,
                                    @Valid @RequestBody UniformHandoverRequest request) {
        return uniformService.handover(actor, request);
    }

    /** Quản lý (người nhận) xác nhận đã nhận đồng phục. */
    @PostMapping("/handovers/{id}/confirm")
    public UniformHandover confirm(@AuthenticationPrincipal User actor, @PathVariable String id) {
        return uniformService.confirm(actor, id);
    }

    /** Quản lý (người nhận) từ chối phiếu: thiếu / sai size... Số lượng hoàn về kho trung tâm. */
    @PostMapping("/handovers/{id}/reject")
    public UniformHandover reject(@AuthenticationPrincipal User actor, @PathVariable String id,
                                  @Valid @RequestBody UniformRejectRequest request) {
        return uniformService.reject(actor, id, request);
    }

    @DeleteMapping("/handovers/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@AuthenticationPrincipal User actor, @PathVariable String id) {
        uniformService.revoke(actor, id);
    }
}
