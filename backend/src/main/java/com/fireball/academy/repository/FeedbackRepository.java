package com.fireball.academy.repository;

import com.fireball.academy.model.Feedback;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface FeedbackRepository extends MongoRepository<Feedback, String> {

    List<Feedback> findAllByOrderByCreatedAtDesc();

    List<Feedback> findByStatusOrderByCreatedAtDesc(String status);

    List<Feedback> findByParentIdOrderByCreatedAtDesc(String parentId);
}
