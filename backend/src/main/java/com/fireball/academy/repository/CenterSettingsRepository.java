package com.fireball.academy.repository;

import com.fireball.academy.model.CenterSettings;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface CenterSettingsRepository extends MongoRepository<CenterSettings, String> {
}
