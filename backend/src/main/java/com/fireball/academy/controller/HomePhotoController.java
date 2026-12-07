package com.fireball.academy.controller;

import com.fireball.academy.model.HomePhoto;
import com.fireball.academy.model.User;
import com.fireball.academy.service.HomePhotoService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

/** Quản lý ảnh trang chủ – chỉ ADMIN (chặn trong SecurityConfig). */
@RestController
@RequestMapping("/api/home-photos")
@RequiredArgsConstructor
public class HomePhotoController {

    private final HomePhotoService service;

    @GetMapping
    public List<HomePhoto> list() {
        return service.list();
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public HomePhoto upload(@AuthenticationPrincipal User actor,
                            @RequestParam("file") MultipartFile file,
                            @RequestParam(value = "thumb", required = false) MultipartFile thumb,
                            @RequestParam(value = "caption", required = false) String caption,
                            @RequestParam(value = "facilityName", required = false) String facilityName,
                            @RequestParam(value = "cover", defaultValue = "false") boolean cover) {
        return service.add(actor, file, thumb, caption, facilityName, cover);
    }

    /** body: { "videoUrl": "https://...", "caption": "..." } */
    @PostMapping("/videos")
    @ResponseStatus(HttpStatus.CREATED)
    public HomePhoto addVideo(@AuthenticationPrincipal User actor, @RequestBody Map<String, String> body) {
        return service.addVideo(actor, body.get("videoUrl"), body.get("caption"));
    }

    /** Tải video từ máy: thân request là chính nội dung file, nên không bị giới hạn dung lượng của form ảnh */
    @PostMapping("/video-files")
    @ResponseStatus(HttpStatus.CREATED)
    public HomePhoto uploadVideo(@AuthenticationPrincipal User actor, HttpServletRequest request) throws IOException {
        return service.addVideoFile(actor, request.getInputStream());
    }

    /** Ảnh đại diện của video */
    @PostMapping(value = "/{id}/thumb", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void uploadThumb(@PathVariable("id") String id, @RequestParam("file") MultipartFile file) {
        service.setThumb(id, file);
    }

    /** body: { "caption": "...", "facilityName": "..." } – để trống = xóa nội dung đó */
    @PutMapping("/{id}")
    public HomePhoto update(@PathVariable("id") String id, @RequestBody Map<String, String> body) {
        return service.update(id, body.get("caption"), body.get("facilityName"));
    }

    /** Đưa ảnh lên phần bìa (on=true) hoặc gỡ xuống (on=false); trả về danh sách mới */
    @PostMapping("/{id}/cover")
    public List<HomePhoto> setCover(@PathVariable("id") String id, @RequestParam(value = "on", defaultValue = "true") boolean on) {
        return service.setCover(id, on);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") String id) {
        service.delete(id);
    }
}
