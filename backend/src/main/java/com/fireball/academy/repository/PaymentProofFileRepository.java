package com.fireball.academy.repository;

import com.fireball.academy.model.PaymentProofFile;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface PaymentProofFileRepository extends MongoRepository<PaymentProofFile, String> {

    void deleteByPaymentId(String paymentId);
}
