package com.fireball.academy.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.DayOfWeek;
import java.util.List;

@Data
public class WorkShiftRequest {

    @NotBlank(message = "Vui lòng chọn sân tập")
    private String facilityName;

    @NotNull(message = "Vui lòng chọn thứ")
    private DayOfWeek dayOfWeek;

    @NotBlank(message = "Vui lòng nhập giờ bắt đầu")
    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Giờ bắt đầu không hợp lệ (HH:mm)")
    private String startTime;

    @NotBlank(message = "Vui lòng nhập giờ kết thúc")
    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Giờ kết thúc không hợp lệ (HH:mm)")
    private String endTime;

    @NotEmpty(message = "Vui lòng thêm ít nhất 1 HLV")
    @Size(max = 15, message = "Tối đa 15 HLV một ca")
    private List<@Valid CoachItem> coaches;

    @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
    private String note;

    @Data
    public static class CoachItem {
        @NotBlank(message = "Tên HLV không được để trống")
        @Size(max = 100, message = "Tên HLV tối đa 100 ký tự")
        private String name;

        @Size(max = 50, message = "Ghi chú HLV tối đa 50 ký tự")
        private String note;
    }
}
