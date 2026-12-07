package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** Thông tin chung của trung tâm (một bản ghi duy nhất, id = "main"). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "center_settings")
public class CenterSettings {

    public static final String MAIN_ID = "main";

    @Id
    private String id;

    private String name;
    private String slogan;
    private String address;
    private String hotline;
    private String email;
    private String openingHours;

    /** Nội quy hiển thị cho phụ huynh */
    @Builder.Default
    private List<String> rules = new ArrayList<>();

    /** Danh sách lớp và học phí / tháng */
    @Builder.Default
    private List<ClassOption> classes = new ArrayList<>();

    /** Đã tự thêm học viên ban đầu cho các cơ sở (chỉ chạy một lần) */
    private Instant studentsSeededAt;

    private String updatedBy;

    @LastModifiedDate
    private Instant updatedAt;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ClassOption {
        private String name;
        /** Học phí / tháng (VNĐ) */
        private long fee;
        /** VD: 6 – 8 tuổi */
        private String ageRange;
    }
}
