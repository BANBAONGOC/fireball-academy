package com.fireball.academy.dto.request;

import com.fireball.academy.model.Role;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CreateUserRequest {

    @NotBlank(message = "Vui lòng nhập tên đăng nhập")
    @Size(min = 3, max = 30, message = "Tên đăng nhập dài 3–30 ký tự")
    @Pattern(regexp = "^[a-zA-Z0-9._]+$", message = "Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm hoặc gạch dưới")
    private String username;

    @NotBlank(message = "Vui lòng nhập mật khẩu")
    @Size(min = 6, max = 100, message = "Mật khẩu tối thiểu 6 ký tự")
    private String password;

    @NotBlank(message = "Vui lòng nhập họ tên")
    private String fullName;

    @Pattern(regexp = "^$|^0\\d{9}$", message = "Số điện thoại gồm 10 số, bắt đầu bằng 0")
    private String phone;

    @NotNull(message = "Vui lòng chọn vai trò")
    private Role role;

    /** Cơ sở phụ trách (chỉ Admin đặt, dành cho Quản lý) */
    private java.util.List<String> facilities;
}
