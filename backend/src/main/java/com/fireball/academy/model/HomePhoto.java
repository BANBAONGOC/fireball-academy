package com.fireball.academy.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** Ảnh hoặc video hoạt động hiển thị CÔNG KHAI trên trang chủ (Admin tải lên ở "Thông tin trung tâm"). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "home_photos")
public class HomePhoto {

    @Id
    private String id;

    private String caption;

    /** Cơ sở trong ảnh (không bắt buộc) */
    private String facilityName;

    /** Ảnh bìa ở đầu trang chủ; có nhiều ảnh thì trang chủ tự chuyển lần lượt */
    private boolean cover;

    private String contentType;

    private long size;

    /** Link video (YouTube, Facebook, TikTok); null = đây là ảnh */
    private String videoUrl;

    /** Tên file video tải lên từ máy (xem HomeVideoStorage); null = không phải video tải lên */
    private String videoFile;

    /** Chỉ ảnh tải lên từ bản cũ mới còn nội dung ở đây; ảnh mới nằm trong {@link HomePhotoFile} */
    @JsonIgnore
    private byte[] data;

    private String uploadedBy;

    @CreatedDate
    private Instant createdAt;
}
