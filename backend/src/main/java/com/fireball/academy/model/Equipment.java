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

/** Đồ tập đặt tại một sân. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "equipment")
public class Equipment {

    @Id
    private String id;

    /** VD: "Sân số 1" */
    private String field;

    private String name;

    /** BALL | CONE | BIB | GOAL | TRAINING | MEDICAL | OTHER */
    private String category;

    /** Tổng số lượng */
    private int quantity;

    /** Số lượng hỏng / cần thay */
    private int damagedQuantity;

    /** VD: quả, cái, bộ */
    private String unit;

    private String note;

    private String updatedBy;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
