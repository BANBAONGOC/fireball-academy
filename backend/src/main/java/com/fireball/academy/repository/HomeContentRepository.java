package com.fireball.academy.repository;

import com.fireball.academy.model.HomeContent;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface HomeContentRepository extends MongoRepository<HomeContent, String> {
}
