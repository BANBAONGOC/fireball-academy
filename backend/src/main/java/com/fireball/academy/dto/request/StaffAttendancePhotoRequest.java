package com.fireball.academy.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

/** Thêm một ảnh minh chứng cho buổi điểm danh HLV / quản lý của một cơ sở trong một ngày. */
@Data
public class StaffAttendancePhotoRequest {

    @NotBlank
    @Pattern(regexp = "COACH|MANAGER", message = "Loại điểm danh không hợp lệ")
    private String kind;

    @NotBlank(message = "Chọn cơ sở")
    private String facilityName;

    @NotNull(message = "Chọn ngày")
    private LocalDate date;

    @NotBlank(message = "Chọn ảnh")
    @Size(max = 900000, message = "Ảnh quá lớn")
    private String image;
}
