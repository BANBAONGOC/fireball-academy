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

/** Đơn xin nghỉ phép của HLV hoặc quản lý. */
@Data
@Builder(toBuilder = true)
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "leave_requests")
public class LeaveRequest {

    @Id
    private String id;

    private String userId;
    private String userName;

    /** COACH | MANAGER (vai trò của người xin nghỉ) */
    private String role;

    /** Cơ sở người xin nghỉ đang phụ trách */
    private String facilityName;

    /** ANNUAL (phép năm) | SICK (ốm) | PERSONAL (việc riêng) | OTHER */
    private String leaveType;

    private LocalDate fromDate;
    private LocalDate toDate;

    /** Số ngày nghỉ (tính cả ngày đầu và ngày cuối) */
    private int days;

    private String reason;

    /** Ảnh minh chứng (giấy khám bệnh, giấy tờ...) dạng data URL, tối đa 3 ảnh */
    @Builder.Default
    private List<String> images = new ArrayList<>();

    private int imageCount;

    /** PENDING | APPROVED | REJECTED | CANCELLED */
    @Builder.Default
    private String status = "PENDING";

    private String reviewedBy;
    private Instant reviewedAt;
    private String reviewNote;

    @CreatedDate
    private Instant createdAt;
}
