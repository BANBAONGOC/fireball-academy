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

/** Bảng lương một nhân sự trong một tháng. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "payrolls")
public class Payroll {

    @Id
    private String id;

    private String staffId;
    private String staffName;
    private String position;

    /** yyyy-MM */
    private String month;

    /** PER_SHIFT (theo ca) | MONTHLY (cố định tháng) */
    private String payType;

    /** Đơn giá: tiền / ca, hoặc lương tháng */
    private long rate;

    /** Số ca trong tháng (tính từ lịch dạy, có thể sửa) */
    private int shiftCount;

    private long baseAmount;
    private long bonus;
    private long deduction;
    private long total;

    /** PENDING | PAID */
    @Builder.Default
    private String status = "PENDING";

    private LocalDate paidAt;
    private String method;
    private String note;
    private String paidBy;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
