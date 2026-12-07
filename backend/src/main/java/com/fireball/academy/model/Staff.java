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

/** Hồ sơ nhân sự (Quản lý, HLV). Tách biệt với tài khoản đăng nhập. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "staff")
public class Staff {

    @Id
    private String id;

    private String fullName;

    /** MANAGER | COACH */
    private String position;

    /** OFFICIAL (Chính thức) | PROBATION (Thử việc) | APPRENTICE (Học việc) | PART_TIME (Bán thời gian) */
    @Builder.Default
    private String employmentType = "OFFICIAL";

    private String phone;
    private String email;
    private LocalDate dateOfBirth;
    private LocalDate startDate;

    /** WORKING | ON_LEAVE | LEFT */
    @Builder.Default
    private String status = "WORKING";

    /** Cách tính lương: PER_SHIFT (theo ca) | MONTHLY (cố định tháng) */
    @Builder.Default
    private String payType = "PER_SHIFT";

    /** Tiền / ca hoặc lương tháng (VNĐ) – chỉ Admin xem và sửa */
    private Long payRate;

    private String note;

    /** id ảnh đại diện trong collection staff_photos (null = chưa có ảnh) */
    private String photoId;
    private String updatedBy;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
