package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Cơ sở tập luyện (sân / địa điểm) của trung tâm. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "facilities")
public class Facility {

    @Id
    private String id;

    private String name;

    /** Thứ tự hiển thị (TT trên lịch dạy) */
    private Integer displayOrder;

    private String address;

    /** Link Google Maps của sân (không bắt buộc) – mở khi khách bấm xem vị trí trên trang chủ */
    private String mapUrl;

    /** Số sân tại cơ sở */
    private int pitchCount;
    /** VD: Sân 7 người, cỏ nhân tạo */
    private String pitchType;

    private String openingHours;

    /**
     * Số sân thuê theo từng ngày trong tuần, 7 phần tử: [T2, T3, T4, T5, T6, T7, CN].
     * VD: [1,1,1,1,1,2,2] = T2–T6 thuê 1 sân, T7–CN thuê 2 sân. null = chưa nhập.
     */
    private List<Integer> weeklyPitches;
    /** Quản lý sân */
    private String contactName;
    private String contactPhone;

    /** ACTIVE | MAINTENANCE | CLOSED */
    @Builder.Default
    private String status = "ACTIVE";

    private String note;

    // ===== Hợp đồng thuê sân (tùy chọn, chỉ Admin xem/sửa) =====
    private LocalDate contractStart;
    private LocalDate contractEnd;
    /** Tiền thuê sân (VNĐ) theo {@link #rentPeriod} */
    private Long rentAmount;
    /** MONTH (theo tháng) | SESSION (theo buổi) */
    private String rentPeriod;
    private String ownerName;
    private String ownerPhone;
    private String contractNote;
    /** Thông tin các ảnh hợp đồng (nội dung ảnh lưu ở collection facility_contract_files) */
    private List<ContractFile> contractFiles;

    private String updatedBy;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ContractFile {
        private String id;
        private String name;
        private String contentType;
        private long size;
        private Instant uploadedAt;
    }
}
