package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "users")
public class User implements UserDetails {

    @Id
    private String id;

    private String username;
    private String password;
    private String fullName;
    private String phone;
    private Role role;

    /** Cơ sở phụ trách (Quản lý, HLV). Quản lý chỉ xem được dữ liệu của các cơ sở này; HLV xem thêm học viên các cơ sở này. */
    @Builder.Default
    private List<String> facilities = new java.util.ArrayList<>();

    @Builder.Default
    private boolean active = true;

    /** Phụ huynh tự đăng ký, chờ Admin duyệt (khi đó active = false). null / false = tài khoản bình thường. */
    private Boolean pendingApproval;

    /** Họ tên con do phụ huynh khai khi đăng ký */
    private String childName;

    /** Sân con đang tập, do phụ huynh chọn khi đăng ký (không dùng để phân quyền) */
    private String childFacility;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return role == null ? List.of() : List.of(new SimpleGrantedAuthority(role.authority()));
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return active;
    }
}
