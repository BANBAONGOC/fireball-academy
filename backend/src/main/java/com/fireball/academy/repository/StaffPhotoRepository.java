package com.fireball.academy.repository;

import com.fireball.academy.model.StaffPhoto;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface StaffPhotoRepository extends MongoRepository<StaffPhoto, String> {

    void deleteByStaffId(String staffId);

    void deleteByStaffIdAndIdNot(String staffId, String id);
}
