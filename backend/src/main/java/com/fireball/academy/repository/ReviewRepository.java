package com.fireball.academy.repository;

import com.fireball.academy.model.Review;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.Instant;
import java.util.List;

public interface ReviewRepository extends MongoRepository<Review, String> {

    boolean existsByPhoneAndTargetUserIdAndCreatedAtAfter(String phone, String targetUserId, Instant after);

    boolean existsByParentIdAndTargetUserIdAndCreatedAtAfter(String parentId, String targetUserId, Instant after);

    List<Review> findAllByOrderByCreatedAtDesc();

    List<Review> findByTargetUserIdOrderByCreatedAtDesc(String targetUserId);
}
