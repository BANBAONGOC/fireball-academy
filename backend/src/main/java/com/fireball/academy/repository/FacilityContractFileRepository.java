package com.fireball.academy.repository;

import com.fireball.academy.model.FacilityContractFile;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface FacilityContractFileRepository extends MongoRepository<FacilityContractFile, String> {

    void deleteByFacilityId(String facilityId);
}
