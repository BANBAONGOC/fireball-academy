package com.fireball.academy.controller;

import com.fireball.academy.model.HomeContent;
import com.fireball.academy.model.User;
import com.fireball.academy.service.HomeContentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

/** Admin sửa nội dung ngay trên trang chủ – chỉ ADMIN (chặn trong SecurityConfig). */
@RestController
@RequestMapping("/api/home-content")
@RequiredArgsConstructor
public class HomeContentController {

    private final HomeContentService service;

    /** Chỉ gửi phần cần đổi, VD: { "texts": { "ctaTitle": "..." } } hoặc { "classes": [...] } */
    @PutMapping
    public HomeContent update(@AuthenticationPrincipal User actor, @Valid @RequestBody HomeContent patch) {
        return service.update(actor, patch);
    }

    /** Tải ảnh lên; trả về { id } để dùng trong nội dung */
    @PostMapping(value = "/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> upload(@RequestParam("file") MultipartFile file) {
        return Map.of("id", service.addImage(file));
    }
}
