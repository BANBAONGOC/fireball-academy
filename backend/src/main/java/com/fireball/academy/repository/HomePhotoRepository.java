package com.fireball.academy.repository;

import com.fireball.academy.model.HomePhoto;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;

import java.util.List;

public interface HomePhotoRepository extends MongoRepository<HomePhoto, String> {

    /** Danh sách không kèm nội dung ảnh, chưa sắp xếp. Không dùng kết quả này để save() lại (sẽ mất ảnh). */
    @Query(value = "{}", fields = "{ 'data': 0 }")
    List<HomePhoto> findAllLight();
}
