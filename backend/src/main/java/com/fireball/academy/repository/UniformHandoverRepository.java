package com.fireball.academy.repository;

import com.fireball.academy.model.UniformHandover;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface UniformHandoverRepository extends MongoRepository<UniformHandover, String> {

    boolean existsByUniformId(String uniformId);
}
