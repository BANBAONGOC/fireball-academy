package com.fireball.academy.repository;

import com.fireball.academy.model.StaffAttendance;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface StaffAttendanceRepository extends MongoRepository<StaffAttendance, String> {

    List<StaffAttendance> findByDateAndKindAndFacilityName(LocalDate date, String kind, String facilityName);

    // @Query: derived query không cho hai điều kiện trên cùng trường date (gây lỗi 500)
    @Query("{ 'date': { $gte: ?0, $lte: ?1 } }")
    List<StaffAttendance> findByDateGreaterThanEqualAndDateLessThanEqual(LocalDate from, LocalDate to);

    Optional<StaffAttendance> findByDateAndKindAndFacilityNameAndStaffKey(
            LocalDate date, String kind, String facilityName, String staffKey);
}
