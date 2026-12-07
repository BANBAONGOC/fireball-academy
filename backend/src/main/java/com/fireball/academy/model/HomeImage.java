package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** Ảnh dùng trong {@link HomeContent}, hiển thị CÔNG KHAI. Đổi ảnh = tạo bản ghi mới. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "home_images")
public class HomeImage {

    @Id
    private String id;

    private String contentType;

    private byte[] data;

    @CreatedDate
    private Instant createdAt;
}
