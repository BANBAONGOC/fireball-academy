package com.fireball.academy.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

/** Đơn xin nghỉ phép. */
@Data
public class LeaveCreateRequest {

    @NotBlank(message = "Chọn cơ sở")
    private String facilityName;

    @NotBlank
    @Pattern(regexp = "ANNUAL|SICK|PERSONAL|OTHER", message = "Loại nghỉ không hợp lệ")
    private String leaveType;

    @NotNull(message = "Chọn ngày bắt đầu")
    private LocalDate fromDate;

    @NotNull(message = "Chọn ngày kết thúc")
    private LocalDate toDate;

    @NotBlank(message = "Nhập lý do xin nghỉ")
    @Size(max = 500)
    private String reason;

    /** Ảnh minh chứng (data URL), tối đa 3 ảnh */
    @Size(max = 3, message = "Tối đa 3 ảnh minh chứng")
    private List<@Size(max = 900000, message = "Ảnh quá lớn") String> images;
}
