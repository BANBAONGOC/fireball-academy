package com.fireball.academy.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ReviewRequest {

    @NotBlank(message = "Vui lòng chọn người được đánh giá")
    private String targetUserId;

    @Min(value = 1, message = "Vui lòng chọn từ 1 đến 5 sao")
    @Max(value = 5, message = "Vui lòng chọn từ 1 đến 5 sao")
    private int rating;

    @Size(max = 1000, message = "Nhận xét tối đa 1000 ký tự")
    private String comment;
}
