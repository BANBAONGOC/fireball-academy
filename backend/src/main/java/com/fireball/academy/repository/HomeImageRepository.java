package com.fireball.academy.repository;

import com.fireball.academy.model.HomeImage;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface HomeImageRepository extends MongoRepository<HomeImage, String> {
}
