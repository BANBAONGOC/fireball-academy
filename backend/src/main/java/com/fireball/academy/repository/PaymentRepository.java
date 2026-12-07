package com.fireball.academy.repository;

import com.fireball.academy.model.Payment;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface PaymentRepository extends MongoRepository<Payment, String> {

    List<Payment> findByMonthOrderByStudentNameAsc(String month);

    List<Payment> findTop8ByOrderByUpdatedAtDesc();

    boolean existsByStudentIdAndMonth(String studentId, String month);

    /** Mọi khoản học phí của một học viên, mới nhất trước */
    List<Payment> findByStudentIdOrderByCreatedAtDesc(String studentId);
}
