package com.fireball.academy.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

/** Lưu điểm danh HLV / quản lý của một cơ sở trong một ngày. */
@Data
public class StaffAttendanceRequest {

    @NotBlank
    @Pattern(regexp = "COACH|MANAGER", message = "Loại điểm danh không hợp lệ")
    private String kind;

    @NotBlank(message = "Chọn cơ sở")
    private String facilityName;

    @NotNull(message = "Chọn ngày")
    private LocalDate date;

    @Valid
    @NotEmpty(message = "Chưa có ai để điểm danh")
    private List<Item> records;

    @Data
    public static class Item {
        @NotBlank
        private String staffKey;

        @NotBlank
        @Pattern(regexp = "PRESENT|LATE|ABSENT|EXCUSED", message = "Trạng thái không hợp lệ")
        private String status;

        @Size(max = 200)
        private String note;

        /** null = giữ ảnh cũ, "" = xóa ảnh, data URL = ảnh mới */
        @Size(max = 900000, message = "Ảnh quá lớn")
        private String evidenceImage;
    }
}
