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

/** Thông báo hoạt động sắp tới, hiển thị CÔNG KHAI trên trang chủ đến hết ngày diễn ra. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "home_events")
public class HomeEvent {

    @Id
    private String id;

    private String title;

    private LocalDate startDate;

    /** null = hoạt động trong một ngày */
    private LocalDate endDate;

    /** HH:mm, không bắt buộc */
    private String startTime;
    private String endTime;

    private String location;

    private String description;

    private String updatedBy;

    @CreatedDate
    private Instant createdAt;

    /** Ngày cuối cùng của hoạt động */
    public LocalDate lastDay() {
        return endDate == null ? startDate : endDate;
    }
}
