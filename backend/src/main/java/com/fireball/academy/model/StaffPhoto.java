package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** Ảnh đại diện của quản lý / HLV, hiển thị CÔNG KHAI trên trang chủ. Đổi ảnh = tạo bản ghi mới (id mới). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "staff_photos")
public class StaffPhoto {

    @Id
    private String id;

    private String staffId;

    private String contentType;

    private byte[] data;

    @CreatedDate
    private Instant createdAt;
}
