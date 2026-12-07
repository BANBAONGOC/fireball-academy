package com.fireball.academy.dto.request;

import jakarta.validation.constraints.Size;
import lombok.Data;

/** Ghi chú khi duyệt / từ chối đơn nghỉ phép (bắt buộc khi từ chối). */
@Data
public class LeaveReviewRequest {

    @Size(max = 300)
    private String note;
}
