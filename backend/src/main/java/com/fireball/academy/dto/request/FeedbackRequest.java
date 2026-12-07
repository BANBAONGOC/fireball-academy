package com.fireball.academy.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class FeedbackRequest {

    @Pattern(regexp = "CENTER|COACH|FACILITY|TUITION|OTHER", message = "Loại phản ánh không hợp lệ")
    private String category = "OTHER";

    @NotBlank(message = "Vui lòng nhập tiêu đề")
    @Size(max = 150, message = "Tiêu đề tối đa 150 ký tự")
    private String subject;

    @NotBlank(message = "Vui lòng nhập nội dung")
    @Size(max = 2000, message = "Nội dung tối đa 2000 ký tự")
    private String content;
}
