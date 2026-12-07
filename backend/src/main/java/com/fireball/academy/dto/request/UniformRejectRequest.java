package com.fireball.academy.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/** Quản lý từ chối nhận phiếu bàn giao (thiếu / sai size...). */
@Data
public class UniformRejectRequest {

    @NotBlank(message = "Nhập lý do (thiếu, sai size, hỏng...)")
    @Size(max = 500)
    private String reason;
}
