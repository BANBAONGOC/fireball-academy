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

/** Lưu điểm danh một buổi của một lớp tại một cơ sở. */
@Data
public class AttendanceBulkRequest {

    @NotNull(message = "Vui lòng chọn ngày")
    private LocalDate date;

    @NotBlank(message = "Vui lòng chọn cơ sở")
    private String facilityName;

    @NotBlank(message = "Vui lòng chọn lớp")
    private String className;

    @NotEmpty(message = "Chưa có học viên nào được điểm danh")
    @Size(max = 200)
    private List<@Valid Item> records;

    @Data
    public static class Item {
        @NotBlank
        private String studentId;

        @Pattern(regexp = "PRESENT|ABSENT|EXCUSED", message = "Trạng thái điểm danh không hợp lệ")
        @NotBlank
        private String status;

        @Size(max = 200)
        private String note;

        /**
         * Ảnh giấy phép (data URL). null = giữ nguyên ảnh cũ; chuỗi rỗng = xóa ảnh; có giá trị = thay ảnh.
         * Tối đa ~900.000 ký tự (≈ 650 KB ảnh).
         */
        @Size(max = 900_000, message = "Ảnh quá lớn")
        private String evidenceImage;
    }
}
