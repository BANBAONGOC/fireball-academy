package com.fireball.academy.config;

import com.fireball.academy.model.Role;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Tạo tài khoản Admin đầu tiên (admin / admin123) nếu hệ thống chưa có Admin.
 * HÃY ĐỔI MẬT KHẨU sau khi đăng nhập lần đầu.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final MongoTemplate mongoTemplate;

    @Override
    public void run(String... args) {
        migrateOldRoles();

        // Chỉ tạo tài khoản quản trị đầu tiên khi hệ thống chưa có Admin nào.
        // Các tài khoản khác do Admin / Quản lý tạo ở trang Tài khoản.
        if (userRepository.findByRoleIn(java.util.List.of(Role.ADMIN)).isEmpty()) {
            createIfMissing("admin", "admin123", "Quản trị viên Fireball", Role.ADMIN);
        }
    }

    /** Đổi tên vai trò kiểu cũ (ROLE_ADMIN, FIELD_MANAGER...) sang tên mới. */
    private void migrateOldRoles() {
        Map<String, String> mapping = Map.of(
                "ROLE_ADMIN", "ADMIN",
                "ROLE_FIELD_MANAGER", "MANAGER",
                "FIELD_MANAGER", "MANAGER",
                "ROLE_MANAGER", "MANAGER",
                "ROLE_COACH", "COACH",
                "ROLE_PARENT", "PARENT");
        mapping.forEach((oldRole, newRole) -> mongoTemplate.updateMulti(
                Query.query(Criteria.where("role").is(oldRole)), Update.update("role", newRole), User.class));
        mongoTemplate.updateMulti(
                Query.query(Criteria.where("active").exists(false)), Update.update("active", true), User.class);
    }

    private void createIfMissing(String username, String rawPassword, String fullName, Role role) {
        if (userRepository.existsByUsername(username)) {
            return;
        }
        userRepository.save(User.builder()
                .username(username)
                .password(passwordEncoder.encode(rawPassword))
                .fullName(fullName)
                .role(role)
                .active(true)
                .build());
        log.info("Đã tạo tài khoản mặc định: {} / {} ({})", username, rawPassword, role.getLabel());
    }
}
