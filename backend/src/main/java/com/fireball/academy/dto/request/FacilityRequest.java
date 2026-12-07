package com.fireball.academy.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

@Data
public class FacilityRequest {

    @NotBlank(message = "Vui lòng nhập tên cơ sở")
    @Size(max = 100, message = "Tên tối đa 100 ký tự")
    private String name;

    @Min(value = 0, message = "Thứ tự không được âm")
    private Integer displayOrder;

    @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự")
    private String address;

    @Size(max = 1000, message = "Link Google Maps quá dài")
    @Pattern(regexp = "^$|^https://(?:(?:www\\.)?google\\.com(?:\\.vn)?/maps|maps\\.google\\.com|maps\\.app\\.goo\\.gl|goo\\.gl/maps)(?:[/?]\\S*)?$",
            message = "Link phải là link Google Maps (https://maps.app.goo.gl/... hoặc https://www.google.com/maps/...)")
    private String mapUrl;

    @Min(value = 0, message = "Số sân không được âm")
    @Max(value = 100, message = "Số sân quá lớn")
    private int pitchCount = 1;

    @Size(max = 100)
    private String pitchType;

    @Size(max = 100)
    private String openingHours;

    @Size(max = 100)
    private String contactName;

    @Pattern(regexp = "^$|^0\\d{9}$", message = "Số điện thoại gồm 10 số, bắt đầu bằng 0")
    private String contactPhone;

    /** Số sân thuê theo ngày [T2..CN]; không gửi = giữ nguyên */
    @Size(min = 7, max = 7, message = "Số sân theo ngày phải đủ 7 ngày (T2–CN)")
    private List<@NotNull @Min(value = 0, message = "Số sân không được âm") @Max(value = 100, message = "Số sân quá lớn") Integer> weeklyPitches;

    @Pattern(regexp = "ACTIVE|MAINTENANCE|CLOSED", message = "Trạng thái không hợp lệ")
    private String status = "ACTIVE";

    @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
    private String note;

    // ===== Hợp đồng thuê sân: tất cả tùy chọn, chỉ Admin được thay đổi =====
    private LocalDate contractStart;
    private LocalDate contractEnd;

    @Min(value = 0, message = "Tiền thuê không được âm")
    private Long rentAmount;

    @Pattern(regexp = "^$|MONTH|SESSION", message = "Kỳ tính tiền thuê không hợp lệ")
    private String rentPeriod;

    @Size(max = 100)
    private String ownerName;

    @Pattern(regexp = "^$|^0\\d{9}$", message = "Số điện thoại chủ sân gồm 10 số, bắt đầu bằng 0")
    private String ownerPhone;

    @Size(max = 500, message = "Ghi chú hợp đồng tối đa 500 ký tự")
    private String contractNote;
}
