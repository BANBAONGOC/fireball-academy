package com.fireball.academy.repository;

import com.fireball.academy.model.HomeEvent;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface HomeEventRepository extends MongoRepository<HomeEvent, String> {
}
