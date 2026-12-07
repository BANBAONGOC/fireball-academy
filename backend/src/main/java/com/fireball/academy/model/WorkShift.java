package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.DayOfWeek;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** Ca dạy cố định hằng tuần tại một cơ sở. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "work_shifts")
public class WorkShift {

    @Id
    private String id;

    /** Tên cơ sở / sân tập */
    private String facilityName;

    /** Thứ trong tuần: MONDAY … SUNDAY */
    private DayOfWeek dayOfWeek;

    /** HH:mm */
    private String startTime;
    /** HH:mm */
    private String endTime;

    @Builder.Default
    private List<ShiftCoach> coaches = new ArrayList<>();

    private String note;
    private String createdBy;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
