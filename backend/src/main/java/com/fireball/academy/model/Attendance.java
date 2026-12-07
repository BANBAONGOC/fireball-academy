package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.Transient;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;

/** Điểm danh một học viên trong một buổi tập. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "attendance")
public class Attendance {

    @Id
    private String id;

    private String studentId;
    private String studentName;
    private String className;
    private String facilityName;

    private LocalDate date;

    /** PRESENT | ABSENT | EXCUSED */
    private String status;

    /** Lý do nghỉ / ghi chú */
    private String note;

    /** Ảnh giấy phép / minh chứng khi nghỉ (data URL jpeg/png/webp, đã nén ở trình duyệt) */
    private String evidenceImage;

    private String recordedBy;

    /** Chỉ dùng khi list ở chế độ nhẹ (không trả ảnh): có ảnh minh chứng hay không */
    @Transient
    private Boolean hasEvidence;

    @CreatedDate
    private Instant createdAt;
}
