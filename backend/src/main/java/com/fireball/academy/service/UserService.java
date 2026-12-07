package com.fireball.academy.service;

import com.fireball.academy.dto.request.CreateUserRequest;
import com.fireball.academy.dto.request.RegisterRequest;
import com.fireball.academy.dto.request.UpdateUserRequest;
import com.fireball.academy.dto.response.UserResponse;
import com.fireball.academy.model.Facility;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * Quy tắc quản lý tài khoản:
 * - ADMIN: tạo / sửa / khóa / xóa mọi tài khoản (trừ tự hạ quyền, tự khóa, tự xóa chính mình).
 * - Phụ huynh tự đăng ký được, nhưng phải chờ Admin duyệt mới đăng nhập được.
 * - MANAGER: chỉ xem, tạo, sửa, khóa tài khoản HLV và Phụ huynh; không được xóa.
 */
@Service
@RequiredArgsConstructor
public class UserService {

    /** Chặn đăng ký hàng loạt: quá số này phải duyệt bớt rồi mới nhận thêm */
    private static final int MAX_PENDING = 200;

    private static final Set<Role> MANAGER_SCOPE = EnumSet.of(Role.COACH, Role.PARENT);

    private final UserRepository userRepository;
    private final FacilityRepository facilityRepository;
    private final PasswordEncoder passwordEncoder;

    public List<UserResponse> list(User actor, Role role) {
        List<User> users = actor.getRole() == Role.ADMIN
                ? userRepository.findAll()
                : userRepository.findByRoleIn(MANAGER_SCOPE);
        return users.stream()
                .filter(u -> role == null || u.getRole() == role)
                .sorted(Comparator.comparing(User::getRole, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(User::getFullName, Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)))
                .map(UserResponse::from)
                .toList();
    }

    public UserResponse create(User actor, CreateUserRequest req) {
        checkCanAssign(actor, req.getRole());
        String username = req.getUsername().trim().toLowerCase();
        if (userRepository.existsByUsername(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên đăng nhập đã tồn tại");
        }
        User user = User.builder()
                .username(username)
                .password(passwordEncoder.encode(req.getPassword()))
                .fullName(req.getFullName().trim())
                .phone(blankToNull(req.getPhone()))
                .role(req.getRole())
                .active(true)
                .facilities(actor.getRole() == Role.ADMIN ? cleanFacilities(req.getFacilities()) : new java.util.ArrayList<>())
                .build();
        return UserResponse.from(userRepository.save(user));
    }

    /** Phụ huynh tự đăng ký (không cần đăng nhập): tên đăng nhập là số điện thoại, luôn là vai trò Phụ huynh. */
    public void register(RegisterRequest req) {
        String phone = req.getPhone().trim();
        if (userRepository.existsByUsername(phone)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Số điện thoại này đã được đăng ký");
        }
        if (userRepository.countByPendingApprovalTrue() >= MAX_PENDING) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Trung tâm đang có nhiều đăng ký chờ duyệt. Vui lòng gọi trung tâm để được tạo tài khoản.");
        }
        String facility = blankToNull(req.getChildFacility());
        if (facility != null) {
            facility = facilityRepository.findByNameIgnoreCase(facility).map(Facility::getName)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sân đang tập không có trong danh sách"));
        }
        try {
            userRepository.save(User.builder()
                    .username(phone)
                    .password(passwordEncoder.encode(req.getPassword()))
                    .fullName(req.getFullName().trim())
                    .phone(phone)
                    .childName(blankToNull(req.getChildName()))
                    .childFacility(facility)
                    .role(Role.PARENT)
                    .active(false)
                    .pendingApproval(true)
                    .build());
        } catch (DuplicateKeyException e) { // hai lần gửi cùng lúc
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Số điện thoại này đã được đăng ký");
        }
    }

    public UserResponse update(User actor, String id, UpdateUserRequest req) {
        User target = find(id);
        checkCanManage(actor, target);
        boolean isSelf = target.getId().equals(actor.getId());

        if (req.getRole() != null && req.getRole() != target.getRole()) {
            if (isSelf) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bạn không thể tự đổi vai trò của mình");
            }
            checkCanAssign(actor, req.getRole());
            target.setRole(req.getRole());
        }
        if (req.getFullName() != null && !req.getFullName().isBlank()) {
            target.setFullName(req.getFullName().trim());
        }
        if (req.getPhone() != null) {
            target.setPhone(blankToNull(req.getPhone()));
        }
        if (req.getActive() != null && req.getActive() != target.isActive()) {
            if (isSelf && !req.getActive()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bạn không thể tự khóa tài khoản của mình");
            }
            target.setActive(req.getActive());
            if (req.getActive()) target.setPendingApproval(null); // mở tài khoản = đã duyệt
        }
        if (req.getFacilities() != null && actor.getRole() == Role.ADMIN) {
            target.setFacilities(cleanFacilities(req.getFacilities()));
        }
        if (req.getPassword() != null && !req.getPassword().isBlank()) {
            if (req.getPassword().length() < 6) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu tối thiểu 6 ký tự");
            }
            target.setPassword(passwordEncoder.encode(req.getPassword()));
        }
        return UserResponse.from(userRepository.save(target));
    }

    public void delete(User actor, String id) {
        if (actor.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ quản trị viên mới được xóa tài khoản");
        }
        User target = find(id);
        if (target.getId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bạn không thể tự xóa tài khoản của mình");
        }
        userRepository.delete(target);
    }

    private User find(String id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
    }

    private void checkCanManage(User actor, User target) {
        if (actor.getRole() == Role.ADMIN) return;
        if (actor.getRole() == Role.MANAGER && MANAGER_SCOPE.contains(target.getRole())) return;
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn chỉ được quản lý tài khoản HLV và Phụ huynh");
    }

    private void checkCanAssign(User actor, Role role) {
        if (role == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn vai trò");
        }
        if (actor.getRole() == Role.ADMIN) return;
        if (actor.getRole() == Role.MANAGER && MANAGER_SCOPE.contains(role)) return;
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn chỉ được tạo tài khoản HLV hoặc Phụ huynh");
    }

    private static java.util.List<String> cleanFacilities(java.util.List<String> list) {
        if (list == null) return new java.util.ArrayList<>();
        return new java.util.ArrayList<>(list.stream().filter(f -> f != null && !f.isBlank()).map(String::trim).distinct().toList());
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
