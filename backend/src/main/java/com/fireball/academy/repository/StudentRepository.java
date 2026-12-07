package com.fireball.academy.repository;

import com.fireball.academy.model.Student;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface StudentRepository extends MongoRepository<Student, String> {

    List<Student> findAllByOrderByCreatedAtDesc();

    List<Student> findByParentPhone(String parentPhone);

    long countByStatus(String status);
}
