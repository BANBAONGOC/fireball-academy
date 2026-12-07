package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Nội dung ảnh của {@link HomePhoto}, để riêng cho danh sách ảnh nhẹ dù có hàng trăm ảnh.
 * id = id của HomePhoto (ảnh gốc) hoặc id + "-thumb" (ảnh nhỏ).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "home_photo_files")
public class HomePhotoFile {

    @Id
    private String id;

    private String contentType;

    private byte[] data;
}
