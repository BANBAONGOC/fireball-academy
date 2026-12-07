package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** Ảnh chuyển khoản / biên lai của một khoản học phí. Admin và Quản lý (trong phạm vi cơ sở) được xem. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "payment_proof_files")
public class PaymentProofFile {

    @Id
    private String id;

    @Indexed
    private String paymentId;

    private String name;

    /** image/jpeg | image/png | image/webp | image/gif (xác định từ nội dung file, không tin tên file) */
    private String contentType;

    private long size;

    private byte[] data;

    @CreatedDate
    private Instant createdAt;
}
