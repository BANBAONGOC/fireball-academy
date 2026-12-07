package com.fireball.academy.repository;

import com.fireball.academy.model.LeaveRequest;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface LeaveRequestRepository extends MongoRepository<LeaveRequest, String> {

    List<LeaveRequest> findByUserIdOrderByCreatedAtDesc(String userId);

    /** Đơn của một người có khoảng nghỉ giao với [from, to] (dùng kiểm tra trùng). */
    List<LeaveRequest> findByUserIdAndStatusInAndFromDateLessThanEqualAndToDateGreaterThanEqual(
            String userId, Collection<String> statuses, LocalDate to, LocalDate from);

    /** Mọi đơn có khoảng nghỉ chứa ngày d. */
    List<LeaveRequest> findByFromDateLessThanEqualAndToDateGreaterThanEqual(LocalDate d1, LocalDate d2);
}
