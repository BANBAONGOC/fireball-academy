package com.fireball.academy.service;

import com.fireball.academy.dto.request.HomeEventRequest;
import com.fireball.academy.model.HomeEvent;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.HomeEventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;

/** Thông báo hoạt động: ai cũng xem được trên trang chủ, chỉ ADMIN thêm / sửa / xóa (chặn trong SecurityConfig). */
@Service
@RequiredArgsConstructor
public class HomeEventService {

    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int MAX_PUBLIC = 20;

    private final HomeEventRepository repository;

    /** Tất cả, mới nhất trước (trang quản lý) */
    public List<HomeEvent> list() {
        return repository.findAll().stream().sorted(Comparator.comparing(HomeEvent::getStartDate).reversed()).toList();
    }

    /** Các hoạt động chưa kết thúc, gần nhất trước (trang chủ) */
    public List<HomeEvent> upcoming() {
        LocalDate today = LocalDate.now(VN);
        return repository.findAll().stream()
                .filter(e -> !e.lastDay().isBefore(today))
                .sorted(Comparator.comparing(HomeEvent::getStartDate)
                        .thenComparing(HomeEvent::getStartTime, Comparator.nullsFirst(Comparator.naturalOrder())))
                .limit(MAX_PUBLIC)
                .toList();
    }

    public HomeEvent create(User actor, HomeEventRequest req) {
        return save(actor, new HomeEvent(), req);
    }

    public HomeEvent update(User actor, String id, HomeEventRequest req) {
        return save(actor, find(id), req);
    }

    public void delete(String id) {
        repository.delete(find(id));
    }

    private HomeEvent save(User actor, HomeEvent e, HomeEventRequest req) {
        LocalDate start = req.getStartDate();
        LocalDate end = start.equals(req.getEndDate()) ? null : req.getEndDate();
        if (end != null && end.isBefore(start)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ngày kết thúc phải sau ngày bắt đầu");
        }
        String from = blankToNull(req.getStartTime());
        String to = blankToNull(req.getEndTime());
        if (to != null && from == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập giờ bắt đầu");
        }
        if (to != null && to.compareTo(from) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giờ kết thúc phải sau giờ bắt đầu");
        }
        e.setTitle(req.getTitle().trim());
        e.setStartDate(start);
        e.setEndDate(end);
        e.setStartTime(from);
        e.setEndTime(to);
        e.setLocation(blankToNull(req.getLocation()));
        e.setDescription(blankToNull(req.getDescription()));
        e.setUpdatedBy(actor.getFullName());
        return repository.save(e);
    }

    private HomeEvent find(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo"));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
