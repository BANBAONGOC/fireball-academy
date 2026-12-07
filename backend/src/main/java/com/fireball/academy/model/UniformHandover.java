package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Một lần trung tâm bàn giao đồng phục cho quản lý một cơ sở. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "uniform_handovers")
public class UniformHandover {

    @Id
    private String id;

    private String uniformId;

    /** Bản chụp tên/loại tại thời điểm bàn giao */
    private String uniformName;
    private String type;

    /** Cơ sở nhận (khóa phạm vi truy cập) */
    private String facilityName;

    @Builder.Default
    private List<Uniform.SizeStock> items = new ArrayList<>();

    private LocalDate handoverDate;

    /** Người nhận: quản lý của cơ sở nhận */
    private String receiverId;
    private String receiverName;

    private String note;

    private String createdBy;

    /** PENDING = chờ quản lý xác nhận, RECEIVED = đã nhận, REJECTED = bị từ chối (đã hoàn về kho) (null = phiếu cũ, coi như đã nhận) */
    private String status;

    private Instant receivedAt;

    /** Khi quản lý từ chối (status = REJECTED): lý do và thời điểm */
    private String rejectReason;
    private Instant rejectedAt;

    @CreatedDate
    private Instant createdAt;
}
