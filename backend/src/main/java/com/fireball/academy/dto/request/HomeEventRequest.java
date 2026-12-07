package com.fireball.academy.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

/** Thêm / sửa thông báo hoạt động trên trang chủ. */
@Data
public class HomeEventRequest {

    private static final String TIME = "^$|^([01]\\d|2[0-3]):[0-5]\\d$";

    @NotBlank(message = "Vui lòng nhập tên hoạt động")
    @Size(max = 150, message = "Tên hoạt động tối đa 150 ký tự")
    private String title;

    @NotNull(message = "Vui lòng chọn ngày diễn ra")
    private LocalDate startDate;

    private LocalDate endDate;

    @Pattern(regexp = TIME, message = "Giờ bắt đầu không hợp lệ")
    private String startTime;

    @Pattern(regexp = TIME, message = "Giờ kết thúc không hợp lệ")
    private String endTime;

    @Size(max = 200, message = "Địa điểm tối đa 200 ký tự")
    private String location;

    @Size(max = 1000, message = "Nội dung tối đa 1000 ký tự")
    private String description;
}
