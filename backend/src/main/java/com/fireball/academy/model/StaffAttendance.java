package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;

/** Điểm danh một HLV hoặc quản lý tại một cơ sở trong một ngày. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "staff_attendance")
public class StaffAttendance {

    @Id
    private String id;

    /** COACH | MANAGER */
    private String kind;

    /** id tài khoản, hoặc "name:<tên không dấu>" nếu HLV chỉ có tên trên lịch */
    private String staffKey;
    private String staffName;
    private String userId;

    private String facilityName;
    private LocalDate date;

    /** Ca theo lịch (bản chụp), VD "17:00–19:00" */
    private String shiftTime;

    /** PRESENT | LATE | ABSENT | EXCUSED */
    private String status;

    private String note;

    /** Ảnh giấy phép / minh chứng khi nghỉ (data URL jpeg/png/webp) */
    private String evidenceImage;

    private String recordedBy;

    @CreatedDate
    private Instant createdAt;
}
