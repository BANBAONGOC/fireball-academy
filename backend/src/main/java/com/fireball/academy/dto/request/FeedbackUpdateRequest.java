package com.fireball.academy.dto.request;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class FeedbackUpdateRequest {

    @Pattern(regexp = "NEW|IN_PROGRESS|RESOLVED", message = "Trạng thái không hợp lệ")
    private String status;

    @Size(max = 2000, message = "Phản hồi tối đa 2000 ký tự")
    private String response;
}
