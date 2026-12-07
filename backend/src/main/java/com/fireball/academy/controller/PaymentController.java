package com.fireball.academy.controller;

import com.fireball.academy.dto.request.PaymentEnrollRequest;
import com.fireball.academy.model.Payment;
import com.fireball.academy.model.PaymentProofFile;
import com.fireball.academy.model.User;
import com.fireball.academy.service.PaymentService;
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
import java.util.Map;

/** Học phí – ADMIN, MANAGER (chặn trong SecurityConfig). Quản lý chỉ thao tác trên cơ sở mình phụ trách. */
@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    /** ?month=2026-11 (mặc định tháng hiện tại) */
    @GetMapping
    public List<Payment> list(@AuthenticationPrincipal User actor, @RequestParam(required = false) String month) {
        return paymentService.list(actor, month);
    }

    /** Lịch sử học phí của một học viên (dùng để biết đã mua đồng phục chưa) */
    @GetMapping("/student/{studentId}")
    public List<Payment> byStudent(@AuthenticationPrincipal User actor, @PathVariable String studentId) {
        return paymentService.listByStudent(actor, studentId);
    }

    /** Học viên sắp hết khóa (còn ≤ threshold buổi, mặc định 2) hoặc đã hết khóa */
    @GetMapping("/expiring")
    public List<Map<String, Object>> expiring(@AuthenticationPrincipal User actor, @RequestParam(defaultValue = "2") int threshold) {
        return paymentService.expiring(actor, Math.max(0, Math.min(threshold, 10)));
    }

    /** Tiến độ khóa học (đã học / tổng buổi / còn lại) của một học viên */
    @GetMapping("/progress/{studentId}")
    public Map<String, Object> progress(@AuthenticationPrincipal User actor, @PathVariable String studentId) {
        return paymentService.studentProgress(actor, studentId);
    }

    /** Tạo học phí tháng cho học viên đang học (cơ sở tính theo tháng): ?month=2026-11 */
    @PostMapping("/generate")
    public Map<String, Object> generate(@AuthenticationPrincipal User actor, @RequestParam(required = false) String month) {
        return paymentService.generate(actor, month);
    }

    /** Đăng ký khóa cho một học viên (cơ sở tính theo khóa): { studentId, packageName, startDate, payMethod, transferRef, note, includeUniform } */
    @PostMapping("/enroll")
    @ResponseStatus(HttpStatus.CREATED)
    public Payment enroll(@AuthenticationPrincipal User actor, @Valid @RequestBody PaymentEnrollRequest request) {
        return paymentService.enroll(actor, request);
    }

    /** body: { "status": "PAID", "method": "CASH", "note": "...", "amount": 1200000 } – mọi trường đều không bắt buộc */
    @PatchMapping("/{id}")
    public Payment update(@AuthenticationPrincipal User actor, @PathVariable String id, @RequestBody Map<String, Object> body) {
        Object amount = body.get("amount");
        return paymentService.update(actor, id,
                (String) body.get("status"), (String) body.get("method"), (String) body.get("note"),
                amount instanceof Number n ? n.longValue() : null,
                (String) body.get("transferRef"));
    }

    /** Ảnh chuyển khoản / biên lai (service kiểm tra phạm vi cơ sở). */
    @PostMapping(value = "/{id}/proofs", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Payment uploadProof(@AuthenticationPrincipal User actor, @PathVariable String id,
                               @RequestParam("file") MultipartFile file) {
        return paymentService.addProof(actor, id, file);
    }

    @GetMapping("/{id}/proofs/{fileId}")
    public ResponseEntity<byte[]> proof(@AuthenticationPrincipal User actor, @PathVariable String id,
                                        @PathVariable String fileId) {
        PaymentProofFile f = paymentService.getProof(actor, id, fileId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(f.getContentType()))
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.noStore())
                .body(f.getData());
    }

    @DeleteMapping("/{id}/proofs/{fileId}")
    public Payment removeProof(@AuthenticationPrincipal User actor, @PathVariable String id,
                               @PathVariable String fileId) {
        return paymentService.removeProof(actor, id, fileId);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User actor, @PathVariable String id) {
        paymentService.delete(actor, id);
    }
}
