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

/**
 * Một khoản thu hoặc chi trong sổ thu chi.
 * Khoản tự động (học phí đã thu, lương đã trả) có refType/refId trỏ về bản ghi gốc.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "transactions")
public class Transaction {

    @Id
    private String id;

    /** INCOME | EXPENSE */
    private String type;

    /**
     * Thu: TUITION, SPONSOR, OTHER_INCOME.
     * Chi: SALARY, FIELD_RENT, EQUIPMENT, UTILITIES, MARKETING, OTHER_EXPENSE.
     */
    private String category;

    /** Số tiền (VNĐ), luôn dương */
    private long amount;

    private LocalDate date;
    private String description;

    /** CASH | TRANSFER */
    private String method;

    /** Cơ sở liên quan (không bắt buộc) */
    private String facilityName;

    /** PAYMENT | PAYROLL | null (nhập tay) */
    private String refType;
    private String refId;

    private String createdBy;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
