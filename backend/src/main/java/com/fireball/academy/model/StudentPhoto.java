package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** Ảnh đại diện của học viên (mỗi học viên một ảnh, id trùng với id học viên). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "student_photos")
public class StudentPhoto {

    /** = id học viên */
    @Id
    private String id;

    private String name;

    /** image/jpeg | image/png | image/webp | image/gif (xác định từ nội dung file, không tin tên file) */
    private String contentType;

    private long size;

    private byte[] data;

    @CreatedDate
    private Instant createdAt;
}
