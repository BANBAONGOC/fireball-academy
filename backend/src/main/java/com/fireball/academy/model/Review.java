package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** Đánh giá HLV / Quản lý do phụ huynh hoặc khách trên trang chủ gửi. CHỈ ADMIN được xem. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "reviews")
public class Review {

    @Id
    private String id;

    private String parentId;
    private String parentName;

    /** Đánh giá gửi từ trang chủ, người gửi chưa đăng nhập (tên và số điện thoại do khách tự khai) */
    private Boolean guest;
    private String phone;

    /** id tài khoản; HLV chưa có tài khoản thì là "ten:" + họ tên đã chuẩn hóa */
    private String targetUserId;
    private String targetName;
    private Role targetRole;

    /** Sân con đang tập lúc gửi đánh giá */
    private String facilityName;

    /** 1 – 5 sao */
    private int rating;
    private String comment;

    @CreatedDate
    private Instant createdAt;
}
