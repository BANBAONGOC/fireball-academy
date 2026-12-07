package com.fireball.academy.controller;

import com.fireball.academy.dto.request.StudentRequest;
import com.fireball.academy.model.Student;
import com.fireball.academy.model.StudentPhoto;
import com.fireball.academy.model.User;
import com.fireball.academy.service.StudentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/students")
@RequiredArgsConstructor
public class StudentController {

    private final StudentService studentService;

    @GetMapping
    public List<Student> getAll(@AuthenticationPrincipal User actor) {
        return studentService.findAll(actor);
    }

    @GetMapping("/{id}")
    public Student getById(@AuthenticationPrincipal User actor, @PathVariable String id) {
        return studentService.findById(actor, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Student create(@AuthenticationPrincipal User actor, @Valid @RequestBody StudentRequest request) {
        return studentService.create(actor, request);
    }

    @PutMapping("/{id}")
    public Student update(@AuthenticationPrincipal User actor, @PathVariable String id, @Valid @RequestBody StudentRequest request) {
        return studentService.update(actor, id, request);
    }

    /** body: { "status": "ACTIVE" | "PAUSED" | "STOPPED" } */
    @PatchMapping("/{id}/status")
    public Student setStatus(@AuthenticationPrincipal User actor, @PathVariable String id, @RequestBody Map<String, String> body) {
        return studentService.setStatus(actor, id, body.get("status"));
    }

    /** Ảnh học viên (không bắt buộc) – thêm/đổi ảnh: ADMIN, MANAGER; xem: nhân viên trong phạm vi cơ sở. */
    @PostMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Student uploadPhoto(@AuthenticationPrincipal User actor, @PathVariable String id,
                               @RequestParam("file") MultipartFile file) {
        return studentService.setPhoto(actor, id, file);
    }

    @GetMapping("/{id}/photo")
    public ResponseEntity<byte[]> photo(@AuthenticationPrincipal User actor, @PathVariable String id) {
        StudentPhoto p = studentService.getPhoto(actor, id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(p.getContentType()))
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.noStore())
                .body(p.getData());
    }

    @DeleteMapping("/{id}/photo")
    public Student removePhoto(@AuthenticationPrincipal User actor, @PathVariable String id) {
        return studentService.removePhoto(actor, id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User actor, @PathVariable String id) {
        studentService.delete(actor, id);
    }

    /** Trả lỗi validate dạng { message, errors: { field: message } } */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new LinkedHashMap<>();
        for (FieldError fe : ex.getBindingResult().getFieldErrors()) {
            errors.putIfAbsent(fe.getField(), fe.getDefaultMessage());
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Dữ liệu không hợp lệ");
        body.put("errors", errors);
        return ResponseEntity.badRequest().body(body);
    }
}
