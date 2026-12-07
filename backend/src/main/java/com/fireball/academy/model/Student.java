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

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "students")
public class Student {

    @Id
    private String id;

    private String fullName;
    private LocalDate dateOfBirth;
    /** MALE | FEMALE */
    private String gender;
    private String className;
    /** Cơ sở tập luyện học viên theo học */
    private String facilityName;
    private String parentName;
    private String parentPhone;
    private LocalDate joinDate;
    /** ACTIVE | PAUSED | STOPPED */
    private String status;
    private String note;
    /** Đã có ảnh học viên (nội dung ảnh lưu ở collection student_photos) */
    private Boolean hasPhoto;
    /** Các ngày trong tuần học viên đăng ký học: MON..SUN (thứ 2 … chủ nhật) – có thể nhiều ngày */
    private java.util.List<String> studyDays;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
