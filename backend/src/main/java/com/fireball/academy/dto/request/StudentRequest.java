package com.fireball.academy.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

@Data
public class StudentRequest {

    @NotBlank(message = "Vui lòng nhập họ tên")
    private String fullName;

    @NotNull(message = "Vui lòng chọn ngày sinh")
    @Past(message = "Ngày sinh không hợp lệ")
    private LocalDate dateOfBirth;

    @Pattern(regexp = "MALE|FEMALE", message = "Giới tính không hợp lệ")
    private String gender = "MALE";

    @NotBlank(message = "Vui lòng chọn lớp")
    private String className;

    @Size(max = 100)
    private String facilityName;

    @NotBlank(message = "Vui lòng nhập tên phụ huynh")
    private String parentName;

    @Pattern(regexp = "^0\\d{9}$", message = "Số điện thoại gồm 10 số, bắt đầu bằng 0")
    private String parentPhone;

    @NotNull(message = "Vui lòng chọn ngày nhập học")
    private LocalDate joinDate;

    @Pattern(regexp = "ACTIVE|PAUSED|STOPPED", message = "Trạng thái không hợp lệ")
    private String status = "ACTIVE";

    private String note;

    /** Ngày đăng ký học: SAT | SUN (một hoặc cả hai) */
    private java.util.List<String> studyDays;
}
