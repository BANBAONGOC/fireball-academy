package com.fireball.academy.repository;

import com.fireball.academy.model.Attendance;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AttendanceRepository extends MongoRepository<Attendance, String> {

    List<Attendance> findByDateGreaterThanEqualOrderByDateAsc(LocalDate from);

    List<Attendance> findByDateAndClassNameOrderByStudentNameAsc(LocalDate date, String className);

    List<Attendance> findByDateOrderByClassNameAscStudentNameAsc(LocalDate date);

    // @Query: derived query không cho hai điều kiện trên cùng trường date (gây lỗi 500)
    @Query("{ 'date': { $gte: ?0, $lte: ?1 } }")
    List<Attendance> findByDateGreaterThanEqualAndDateLessThanEqual(LocalDate from, LocalDate to);

    Optional<Attendance> findByStudentIdAndDate(String studentId, LocalDate date);
}
