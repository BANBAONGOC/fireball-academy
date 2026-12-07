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

/** Phản ánh do phụ huynh gửi. Admin và Quản lý xem và trả lời. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "feedbacks")
public class Feedback {

    @Id
    private String id;

    private String parentId;
    private String parentName;
    private String parentPhone;

    /** CENTER | COACH | FACILITY | TUITION | OTHER */
    private String category;
    private String subject;
    private String content;

    /** NEW | IN_PROGRESS | RESOLVED */
    @Builder.Default
    private String status = "NEW";

    private String response;
    private String respondedBy;
    private Instant respondedAt;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
