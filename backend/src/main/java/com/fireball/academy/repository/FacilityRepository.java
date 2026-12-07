package com.fireball.academy.repository;

import com.fireball.academy.model.Facility;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface FacilityRepository extends MongoRepository<Facility, String> {

    List<Facility> findByStatus(String status, Sort sort);

    Optional<Facility> findByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCase(String name);
}
