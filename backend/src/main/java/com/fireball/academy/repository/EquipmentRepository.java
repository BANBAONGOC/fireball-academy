package com.fireball.academy.repository;

import com.fireball.academy.model.Equipment;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface EquipmentRepository extends MongoRepository<Equipment, String> {

    List<Equipment> findByField(String field, Sort sort);

    Optional<Equipment> findByFieldAndName(String field, String name);
}
