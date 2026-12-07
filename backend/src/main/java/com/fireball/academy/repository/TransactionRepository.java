package com.fireball.academy.repository;

import com.fireball.academy.model.Transaction;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TransactionRepository extends MongoRepository<Transaction, String> {

    List<Transaction> findByDateGreaterThanEqualAndDateLessThanEqual(LocalDate from, LocalDate to, Sort sort);

    Optional<Transaction> findFirstByRefTypeAndRefId(String refType, String refId);

    void deleteByRefTypeAndRefId(String refType, String refId);
}
