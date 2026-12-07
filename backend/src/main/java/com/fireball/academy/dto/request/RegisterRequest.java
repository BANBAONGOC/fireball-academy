package com.fireball.academy.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/** Phụ huynh tự đăng ký tài khoản. Không có trường vai trò: tài khoản tạo ra luôn là Phụ huynh, chờ duyệt. */
@Data
public class RegisterRequest {

    @NotBlank(message = "Vui lòng nhập họ tên")
    @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
    private String fullName;

    /** Dùng làm tên đăng nhập */
    @NotBlank(message = "Vui lòng nhập số điện thoại")
    @Pattern(regexp = "^0\\d{9}$", message = "Số điện thoại gồm 10 số, bắt đầu bằng 0")
    private String phone;

    /** Họ tên con đang học (không bắt buộc) – giúp trung tâm xác nhận */
    @Size(max = 200, message = "Tên học viên tối đa 200 ký tự")
    private String childName;

    /** Sân con đang tập, phải là tên một sân có trong hệ thống */
    @Size(max = 200, message = "Tên sân tối đa 200 ký tự")
    private String childFacility;

    @NotBlank(message = "Vui lòng nhập mật khẩu")
    @Size(min = 6, max = 50, message = "Mật khẩu dài 6–50 ký tự")
    private String password;
}
