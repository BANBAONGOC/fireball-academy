package com.fireball.academy.repository;

import com.fireball.academy.model.Payroll;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface PayrollRepository extends MongoRepository<Payroll, String> {

    List<Payroll> findByMonthOrderByPositionDescStaffNameAsc(String month);

    boolean existsByStaffIdAndMonth(String staffId, String month);
}
