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

/** Ảnh hợp đồng thuê sân của một cơ sở. Chỉ Admin được xem/tải lên/xóa. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "facility_contract_files")
public class FacilityContractFile {

    @Id
    private String id;

    @Indexed
    private String facilityId;

    private String name;

    /** image/jpeg | image/png | image/webp | image/gif (xác định từ nội dung file, không tin tên file) */
    private String contentType;

    private long size;

    private byte[] data;

    @CreatedDate
    private Instant createdAt;
}
