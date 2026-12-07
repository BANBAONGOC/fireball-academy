package com.fireball.academy.repository;

import com.fireball.academy.model.WorkShift;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface WorkShiftRepository extends MongoRepository<WorkShift, String> {

    long countByDayOfWeekNotNull();
}
