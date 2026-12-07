package com.fireball.academy.repository;

import com.fireball.academy.model.StaffAttendanceDay;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.LocalDate;
import java.util.Optional;

public interface StaffAttendanceDayRepository extends MongoRepository<StaffAttendanceDay, String> {

    Optional<StaffAttendanceDay> findByDateAndKindAndFacilityName(LocalDate date, String kind, String facilityName);
}
