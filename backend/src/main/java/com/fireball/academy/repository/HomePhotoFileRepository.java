package com.fireball.academy.repository;

import com.fireball.academy.model.HomePhotoFile;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface HomePhotoFileRepository extends MongoRepository<HomePhotoFile, String> {
}
