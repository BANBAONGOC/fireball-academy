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
import java.time.LocalDate;
import java.util.List;

/** Học phí của một học viên: theo tháng, hoặc theo khóa (courseCount > 0). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "payments")
public class Payment {

    @Id
    private String id;

    private String studentId;
    private String studentName;
    private String className;
    private String facilityName;

    /** Tháng học phí / tháng đăng ký khóa, dạng yyyy-MM */
    private String month;

    /** Tổng số tiền phải đóng (VNĐ) = học phí + đồng phục */
    private long amount;

    /** [Theo khóa] Tên gói khóa đã đăng ký (VD: "Khóa 16 buổi") */
    private String packageName;
    /** [Theo khóa] Số khóa đăng ký (null = học phí tháng) */
    private Integer courseCount;
    /** [Theo khóa] Tổng số buổi của các khóa đã đăng ký */
    private Integer sessions;
    /** [Theo khóa] Phần học phí */
    private Long tuitionAmount;
    /** [Theo khóa] Phần đồng phục (0 nếu được miễn hoặc đã có) */
    private Long uniformAmount;

    /** Khoản gia hạn do hệ thống tự tạo khi học viên hết khóa (quá hạn cho tới khi đóng tiền) */
    private Boolean autoRenewal;

    /** PAID | PENDING | OVERDUE */
    @Builder.Default
    private String status = "PENDING";

    /** Ngày đóng tiền */
    private LocalDate paidAt;

    /** CASH | TRANSFER */
    private String method;

    private String note;
    private String confirmedBy;

    /** [Theo khóa] Ngày bắt đầu học của khóa */
    private LocalDate startDate;

    /** Mã giao dịch / nội dung chuyển khoản (khi đóng bằng chuyển khoản) */
    private String transferRef;

    /** Thông tin các ảnh chuyển khoản (nội dung ảnh lưu ở collection payment_proof_files) */
    private List<ProofFile> proofFiles;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProofFile {
        private String id;
        private String name;
        private String contentType;
        private long size;
        private Instant uploadedAt;
    }
}
