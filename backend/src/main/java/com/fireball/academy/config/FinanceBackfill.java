package com.fireball.academy.config;

import com.fireball.academy.model.Payment;
import com.fireball.academy.repository.PaymentRepository;
import com.fireball.academy.service.PaymentService;
import com.fireball.academy.service.TransactionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** Khi khởi động: ghi vào sổ thu chi các khoản học phí đã thu nhưng chưa có trong sổ. */
@Slf4j
@Component
@Order(40)
@RequiredArgsConstructor
public class FinanceBackfill implements CommandLineRunner {

    private final PaymentRepository paymentRepository;
    private final PaymentService paymentService;
    private final TransactionService transactionService;

    @Override
    public void run(String... args) {
        int n = 0;
        for (Payment p : paymentRepository.findAll()) {
            if ("PAID".equals(p.getStatus()) && p.getAmount() > 0 && !transactionService.existsForRef("PAYMENT", p.getId())) {
                paymentService.syncTransaction(p, p.getConfirmedBy() == null ? "Hệ thống" : p.getConfirmedBy());
                n++;
            }
        }
        if (n > 0) log.info("Đã ghi {} khoản học phí đã thu vào sổ thu chi", n);
    }
}
