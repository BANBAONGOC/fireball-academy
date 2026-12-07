package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.List;

/** Lịch sử thay đổi chính sách học phí của một cơ sở (ai sửa, sửa gì, giá cũ → giá mới). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "fee_policy_history")
public class FeePolicyHistory {

    @Id
    private String id;

    @Indexed
    private String facilityName;

    /** CREATE | UPDATE | DELETE */
    private String action;

    private String changedBy;

    private Instant changedAt;

    /** Các thay đổi, mỗi dòng một ý (VD: "Khóa 16 buổi · Lớp Thành Công: 40.000đ → 1.690.000đ") */
    private List<String> changes;
}
