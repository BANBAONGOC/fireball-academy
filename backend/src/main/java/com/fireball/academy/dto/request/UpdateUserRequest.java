package com.fireball.academy.dto.request;

import com.fireball.academy.model.Role;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/** Các trường để trống (null) sẽ giữ nguyên giá trị cũ. */
@Data
public class UpdateUserRequest {

    private String fullName;

    @Pattern(regexp = "^$|^0\\d{9}$", message = "Số điện thoại gồm 10 số, bắt đầu bằng 0")
    private String phone;

    private Role role;

    private Boolean active;

    /** Cơ sở phụ trách (chỉ Admin đặt, dành cho Quản lý); null = giữ nguyên */
    private java.util.List<String> facilities;

    /** Để trống nếu không đổi mật khẩu */
    @Size(max = 100)
    private String password;
}
