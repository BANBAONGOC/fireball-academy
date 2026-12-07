package com.fireball.academy.config;

import com.fireball.academy.repository.UserRepository;
import com.fireball.academy.security.JwtAuthEntryPoint;
import com.fireball.academy.security.JwtAuthFilter;
import com.fireball.academy.security.JwtService;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * BẢNG PHÂN QUYỀN
 * ┌───────────────────────────┬───────┬─────────┬───────┬────────┐
 * │ API                       │ ADMIN │ MANAGER │ COACH │ PARENT │
 * ├───────────────────────────┼───────┼─────────┼───────┼────────┤
 * │ /api/auth/login, register │  công khai (đăng ký: chỉ Phụ huynh, chờ duyệt) │
 * │ /api/public/** (trang chủ)│  công khai, chỉ GET (và POST /reviews: gửi đánh giá HLV) │
 * │ /api/home-photos, home-events, home-content │   ✔   │ (sửa trang chủ) │
 * │ /api/settings (TT trung tâm)│ GET: nhân viên — sửa: ADMIN │
 * │ /api/transactions, payrolls│   ✔ (thu chi, lương: chỉ ADMIN)   │
 * │ /api/admin/reviews        │   ✔   │         │       │        │
 * │ /api/admin/users          │   ✔   │         │       │        │
 * │ /api/feedback             │   ✔   │   ✔     │       │        │
 * │ /api/payments             │   ✔   │   ✔     │       │        │
 * │ /api/staff (nhân sự)      │   ✔   │ ✔ (HLV) │       │        │
 * │ students/classes/coaches  │ GET: ✔ ✔ ✔ — thêm/sửa/xóa: ADMIN, MANAGER │
 * │ /api/schedules            │ GET: ✔ ✔ ✔ (HLV chỉ thấy lịch của mình) — xếp ca: ADMIN, MANAGER │
 * │ /api/facilities (cơ sở)   │ GET: ✔ ✔ ✔ — thêm/sửa/xóa: ADMIN, MANAGER │
 * │ /api/equipment (đồ tập)   │ GET: ✔ ✔ ✔ — thêm/sửa/xóa: ADMIN, MANAGER │
 * │ /api/uniforms (đồng phục) │ kho + bàn giao: ADMIN — xem tồn cơ sở/lịch sử: ADMIN, MANAGER (cơ sở mình) │
 * │ /api/attendance-overview  │   ✔ (tổng quan điểm danh ngày/tháng/quý)         │
 * │ /api/staff-attendance     │ xem: ADMIN, MANAGER — điểm danh/tải ảnh: MANAGER (cơ sở mình) │
 * │ /api/leave-requests       │ tạo/xem/hủy đơn mình: COACH, MANAGER — duyệt: MANAGER (HLV cơ sở mình), ADMIN │
 * │ /api/attendance, dashboard│   ✔   │   ✔     │   ✔   │        │
 * │ /api/parent/**            │       │         │       │   ✔    │
 * └───────────────────────────┴───────┴─────────┴───────┴────────┘
 * Quản lý tài khoản (/api/admin/users): chỉ ADMIN.
 */
@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private static final String ADMIN = "ADMIN";
    private static final String MANAGER = "MANAGER";
    private static final String COACH = "COACH";
    private static final String PARENT = "PARENT";

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final JwtAuthEntryPoint jwtAuthEntryPoint;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(e -> e
                        .authenticationEntryPoint(jwtAuthEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler()))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/error").permitAll()
                        .requestMatchers("/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/register").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/public/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/public/reviews").permitAll()

                        .requestMatchers("/api/home-photos/**", "/api/home-events/**", "/api/home-content/**").hasRole(ADMIN)

                        .requestMatchers("/api/admin/reviews/**").hasRole(ADMIN)
                        .requestMatchers("/api/transactions/**", "/api/payrolls/**").hasRole(ADMIN)
                        .requestMatchers(HttpMethod.GET, "/api/settings/**").hasAnyRole(ADMIN, MANAGER, COACH)
                        .requestMatchers("/api/settings/**").hasRole(ADMIN)
                        .requestMatchers("/api/admin/users/**").hasRole(ADMIN)
                        .requestMatchers("/api/feedback/**").hasAnyRole(ADMIN, MANAGER)
                        .requestMatchers("/api/payments/**").hasAnyRole(ADMIN, MANAGER)
                        .requestMatchers(HttpMethod.GET, "/api/fee-policies/**").hasAnyRole(ADMIN, MANAGER)
                        .requestMatchers("/api/fee-policies/**").hasRole(ADMIN)
                        .requestMatchers(HttpMethod.GET, "/api/uniforms/holdings/**", "/api/uniforms/handovers/**").hasAnyRole(ADMIN, MANAGER)
                        .requestMatchers(HttpMethod.POST, "/api/uniforms/handovers/*/confirm", "/api/uniforms/handovers/*/reject").hasAnyRole(ADMIN, MANAGER)
                        .requestMatchers("/api/uniforms/**").hasRole(ADMIN)
                        .requestMatchers("/api/staff/**").hasAnyRole(ADMIN, MANAGER)

                        .requestMatchers("/api/parent/**").hasRole(PARENT)

                        .requestMatchers(HttpMethod.GET,
                                "/api/students/**", "/api/classes/**", "/api/coaches/**", "/api/fields/**")
                        .hasAnyRole(ADMIN, MANAGER, COACH)
                        .requestMatchers("/api/students/**", "/api/classes/**", "/api/coaches/**", "/api/fields/**")
                        .hasAnyRole(ADMIN, MANAGER)

                        .requestMatchers(HttpMethod.GET, "/api/schedules/**", "/api/equipment/**", "/api/facilities/**").hasAnyRole(ADMIN, MANAGER, COACH)
                        .requestMatchers("/api/schedules/**", "/api/equipment/**", "/api/facilities/**").hasAnyRole(ADMIN, MANAGER)

                        .requestMatchers(HttpMethod.GET, "/api/leave-requests").hasAnyRole(ADMIN, MANAGER)
                        .requestMatchers(HttpMethod.GET, "/api/leave-requests/mine").hasAnyRole(COACH, MANAGER)
                        .requestMatchers(HttpMethod.GET, "/api/leave-requests/*").hasAnyRole(ADMIN, MANAGER, COACH)
                        .requestMatchers(HttpMethod.POST, "/api/leave-requests/*/approve", "/api/leave-requests/*/reject").hasAnyRole(ADMIN, MANAGER)
                        .requestMatchers("/api/leave-requests", "/api/leave-requests/**").hasAnyRole(COACH, MANAGER)
                        .requestMatchers("/api/attendance-overview/**").hasRole(ADMIN)
                        .requestMatchers("/api/staff-attendance/**").hasAnyRole(ADMIN, MANAGER)
                        .requestMatchers("/api/attendance/**", "/api/dashboard/**").hasAnyRole(ADMIN, MANAGER, COACH)

                        .anyRequest().authenticated())
                .addFilterBefore(new JwtAuthFilter(jwtService, userRepository), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    private AccessDeniedHandler accessDeniedHandler() {
        return (request, response, ex) -> {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"message\":\"Bạn không có quyền thực hiện thao tác này\"}");
        };
    }

    @Bean
    public UserDetailsService userDetailsService() {
        return username -> userRepository.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("Không tìm thấy tài khoản: " + username));
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }
}
