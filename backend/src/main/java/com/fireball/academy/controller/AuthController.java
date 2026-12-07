package com.fireball.academy.controller;

import com.fireball.academy.dto.request.LoginRequest;
import com.fireball.academy.dto.request.RegisterRequest;
import com.fireball.academy.dto.response.AuthResponse;
import com.fireball.academy.dto.response.UserResponse;
import com.fireball.academy.model.User;
import com.fireball.academy.service.AccessScopeService;
import com.fireball.academy.service.AuthService;
import com.fireball.academy.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final UserService userService;
    private final AccessScopeService accessScopeService;

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    /** Phụ huynh tự đăng ký – công khai. Tài khoản chờ Admin duyệt, chưa đăng nhập được ngay. */
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public java.util.Map<String, String> register(@Valid @RequestBody RegisterRequest request) {
        userService.register(request);
        return java.util.Map.of("message", "Đã gửi đăng ký, vui lòng chờ trung tâm duyệt");
    }

    /** Phạm vi cơ sở: { all: true } với Admin, hoặc { all: false, facilities: [...] } */
    @GetMapping("/scope")
    public java.util.Map<String, Object> scope(@AuthenticationPrincipal User user) {
        java.util.Set<String> f = accessScopeService.facilitiesOf(user);
        java.util.Map<String, Object> m = new java.util.LinkedHashMap<>();
        m.put("all", f == null);
        m.put("facilities", f == null ? java.util.List.of() : f.stream().sorted().toList());
        return m;
    }

    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal User user) {
        return UserResponse.from(user);
    }
}
