package com.fireball.academy.service;

import com.fireball.academy.dto.request.LoginRequest;
import com.fireball.academy.dto.response.AuthResponse;
import com.fireball.academy.dto.response.UserResponse;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.UserRepository;
import com.fireball.academy.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserRepository userRepository;

    public AuthResponse login(LoginRequest request) {
        try {
            Authentication auth = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            request.getUsername().trim().toLowerCase(), request.getPassword()));
            User user = (User) auth.getPrincipal();
            return new AuthResponse(jwtService.generateToken(user), UserResponse.from(user));
        } catch (DisabledException e) {
            boolean pending = userRepository.findByUsername(request.getUsername().trim().toLowerCase())
                    .map(u -> Boolean.TRUE.equals(u.getPendingApproval())).orElse(false);
            if (pending) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản đang chờ trung tâm duyệt. Bạn sẽ đăng nhập được sau khi được duyệt.");
            }
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.");
        } catch (AuthenticationException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sai tên đăng nhập hoặc mật khẩu");
        }
    }
}
