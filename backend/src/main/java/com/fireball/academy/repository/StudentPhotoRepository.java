package com.fireball.academy.repository;

import com.fireball.academy.model.StudentPhoto;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface StudentPhotoRepository extends MongoRepository<StudentPhoto, String> {
}
