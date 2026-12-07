package com.fireball.academy.controller;

import com.fireball.academy.model.Payroll;
import com.fireball.academy.model.User;
import com.fireball.academy.service.PayrollService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Lương nhân viên – chỉ ADMIN (chặn trong SecurityConfig). */
@RestController
@RequestMapping("/api/payrolls")
@RequiredArgsConstructor
public class PayrollController {

    private final PayrollService service;

    @GetMapping
    public List<Payroll> list(@RequestParam(required = false) String month) {
        return service.list(month);
    }

    @PostMapping("/generate")
    public Map<String, Object> generate(@RequestParam(required = false) String month) {
        return service.generate(month);
    }

    /** body: { shiftCount, rate, bonus, deduction, note } – trường nào có thì sửa */
    @PatchMapping("/{id}")
    public Payroll update(@PathVariable String id, @RequestBody Map<String, Object> body) {
        return service.update(id, body);
    }

    /** body: { "method": "CASH" | "TRANSFER" } */
    @PostMapping("/{id}/pay")
    public Payroll pay(@AuthenticationPrincipal User actor, @PathVariable String id, @RequestBody(required = false) Map<String, String> body) {
        return service.pay(actor, id, body == null ? null : body.get("method"));
    }

    @PostMapping("/{id}/unpay")
    public Payroll unpay(@PathVariable String id) {
        return service.unpay(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        service.delete(id);
    }
}
