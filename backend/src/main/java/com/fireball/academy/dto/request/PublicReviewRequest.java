package com.fireball.academy.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/** Khách gửi đánh giá HLV từ trang chủ. Phụ huynh đã đăng nhập thì không cần họ tên, số điện thoại. */
@Data
public class PublicReviewRequest {

    @NotBlank(message = "Vui lòng chọn sân con đang tập")
    @Size(max = 200, message = "Tên sân không hợp lệ")
    private String facilityName;

    @NotBlank(message = "Vui lòng chọn huấn luyện viên")
    @Size(max = 100, message = "Tên huấn luyện viên không hợp lệ")
    private String coachName;

    @Min(value = 1, message = "Vui lòng chọn từ 1 đến 5 sao")
    @Max(value = 5, message = "Vui lòng chọn từ 1 đến 5 sao")
    private int rating;

    @Size(max = 1000, message = "Nhận xét tối đa 1000 ký tự")
    private String comment;

    @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
    private String fullName;

    @Pattern(regexp = "^$|^0\\d{9}$", message = "Số điện thoại gồm 10 số, bắt đầu bằng 0")
    private String phone;
}
