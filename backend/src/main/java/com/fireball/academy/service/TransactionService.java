package com.fireball.academy.service;

import com.fireball.academy.dto.request.TransactionRequest;
import com.fireball.academy.model.Transaction;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/** Sổ thu chi – chỉ ADMIN. */
@Service
@RequiredArgsConstructor
public class TransactionService {

    private static final Set<String> INCOME_CATS = Set.of("TUITION", "SPONSOR", "OTHER_INCOME");
    private static final Sort ORDER = Sort.by("date").descending().and(Sort.by("createdAt").descending());

    private final TransactionRepository repository;

    public List<Transaction> list(LocalDate from, LocalDate to, String type) {
        LocalDate[] r = range(from, to);
        return repository.findByDateGreaterThanEqualAndDateLessThanEqual(r[0], r[1], ORDER).stream()
                .filter(t -> type == null || type.isBlank() || type.equals(t.getType()))
                .toList();
    }

    /** Tổng thu, tổng chi, chênh lệch và chi tiết theo hạng mục trong khoảng thời gian. */
    public Map<String, Object> summary(LocalDate from, LocalDate to) {
        LocalDate[] r = range(from, to);
        long income = 0;
        long expense = 0;
        Map<String, Long> byCategory = new TreeMap<>();
        for (Transaction t : repository.findByDateGreaterThanEqualAndDateLessThanEqual(r[0], r[1], ORDER)) {
            if ("INCOME".equals(t.getType())) income += t.getAmount();
            else expense += t.getAmount();
            byCategory.merge(t.getCategory(), t.getAmount(), Long::sum);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("from", r[0].toString());
        out.put("to", r[1].toString());
        out.put("income", income);
        out.put("expense", expense);
        out.put("balance", income - expense);
        out.put("byCategory", byCategory);
        return out;
    }

    public Transaction create(User actor, TransactionRequest req) {
        Transaction t = new Transaction();
        apply(t, req);
        t.setCreatedBy(actor.getFullName());
        return repository.save(t);
    }

    public Transaction update(String id, TransactionRequest req) {
        Transaction t = findManual(id);
        apply(t, req);
        return repository.save(t);
    }

    public void delete(String id) {
        repository.delete(findManual(id));
    }

    /** Ghi / cập nhật khoản tự động gắn với một bản ghi gốc (học phí, lương). */
    public void upsertForRef(String refType, String refId, String type, String category, long amount,
                             LocalDate date, String description, String method, String createdBy) {
        Transaction t = repository.findFirstByRefTypeAndRefId(refType, refId).orElseGet(Transaction::new);
        t.setRefType(refType);
        t.setRefId(refId);
        t.setType(type);
        t.setCategory(category);
        t.setAmount(amount);
        t.setDate(date == null ? LocalDate.now() : date);
        t.setDescription(description);
        t.setMethod(method);
        if (t.getCreatedBy() == null) t.setCreatedBy(createdBy);
        repository.save(t);
    }

    public void removeForRef(String refType, String refId) {
        repository.deleteByRefTypeAndRefId(refType, refId);
    }

    public boolean existsForRef(String refType, String refId) {
        return repository.findFirstByRefTypeAndRefId(refType, refId).isPresent();
    }

    private Transaction findManual(String id) {
        Transaction t = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy khoản thu chi"));
        if (t.getRefType() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "PAYMENT".equals(t.getRefType())
                    ? "Khoản này ghi tự động từ Học phí – hãy sửa ở trang Học phí"
                    : "Khoản này ghi tự động từ Lương – hãy sửa ở trang Lương");
        }
        return t;
    }

    private void apply(Transaction t, TransactionRequest req) {
        boolean incomeCat = INCOME_CATS.contains(req.getCategory());
        if (incomeCat != "INCOME".equals(req.getType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hạng mục không khớp với loại thu / chi");
        }
        t.setType(req.getType());
        t.setCategory(req.getCategory());
        t.setAmount(req.getAmount());
        t.setDate(req.getDate());
        t.setDescription(req.getDescription().trim());
        t.setMethod(req.getMethod() == null || req.getMethod().isBlank() ? null : req.getMethod());
        t.setFacilityName(req.getFacilityName() == null || req.getFacilityName().isBlank() ? null : req.getFacilityName().trim());
    }

    private static LocalDate[] range(LocalDate from, LocalDate to) {
        YearMonth now = YearMonth.now();
        LocalDate f = from == null ? now.atDay(1) : from;
        LocalDate t = to == null ? now.atEndOfMonth() : to;
        if (t.isBefore(f)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Khoảng thời gian không hợp lệ");
        return new LocalDate[]{f, t};
    }
}
