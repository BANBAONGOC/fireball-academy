package com.fireball.academy.model;

/**
 * 4 vai trò, xếp theo cấp quyền:
 * ADMIN > MANAGER > COACH. PARENT dùng giao diện riêng (cổng phụ huynh).
 */
public enum Role {
    ADMIN("Quản trị viên"),
    MANAGER("Quản lý"),
    COACH("Huấn luyện viên"),
    PARENT("Phụ huynh");

    private final String label;

    Role(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    public String authority() {
        return "ROLE_" + name();
    }
}
