package com.fireball.academy.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.config.EnableMongoAuditing;

/** Bật tự điền createdAt / updatedAt cho các document. */
@Configuration
@EnableMongoAuditing
public class MongoAuditingConfig {
}
