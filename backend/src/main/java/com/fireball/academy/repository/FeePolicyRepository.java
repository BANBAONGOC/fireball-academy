package com.fireball.academy.repository;

import com.fireball.academy.model.FeePolicy;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface FeePolicyRepository extends MongoRepository<FeePolicy, String> {

    Optional<FeePolicy> findByFacilityName(String facilityName);
}
