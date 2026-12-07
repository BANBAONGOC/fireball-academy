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
import java.util.ArrayList;
import java.util.List;

/**
 * Đồng phục trong KHO TRUNG TÂM (trung tâm nhập về và đang giữ), theo size.
 * Khi bàn giao cho cơ sở, số lượng tại đây bị trừ và ghi vào {@link UniformHandover}.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "uniforms")
public class Uniform {

    @Id
    private String id;

    /** STUDENT | COACH */
    private String type;

    /** VD: "Bộ thi đấu áo cam", "Áo khoác HLV" */
    private String name;

    /** Ảnh minh họa dạng data URL (jpeg/png/webp), có thể trống */
    private String image;

    /** Số lượng trung tâm còn giữ theo size */
    @Builder.Default
    private List<SizeStock> sizes = new ArrayList<>();

    private String note;

    private String updatedBy;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SizeStock {
        private String size;
        private int quantity;
    }
}
