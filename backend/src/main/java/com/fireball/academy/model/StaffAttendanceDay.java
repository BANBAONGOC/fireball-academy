package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Hình ảnh minh chứng của một buổi điểm danh HLV / quản lý (theo cơ sở và ngày). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "staff_attendance_days")
public class StaffAttendanceDay {

    @Id
    private String id;

    /** COACH | MANAGER */
    private String kind;
    private String facilityName;
    private LocalDate date;

    /** Ảnh dạng data URL (jpeg/png/webp), đã nén ở trình duyệt */
    @Builder.Default
    private List<String> images = new ArrayList<>();

    private String updatedBy;

    @LastModifiedDate
    private Instant updatedAt;
}
