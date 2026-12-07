package com.fireball.academy.service;

import com.fireball.academy.model.Role;
import com.fireball.academy.model.Student;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.StudentRepository;
import com.fireball.academy.repository.WorkShiftRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Phạm vi cơ sở người dùng được xem:
 * - ADMIN: tất cả (trả về null).
 * - MANAGER: các cơ sở được giao trong tài khoản.
 * - COACH: các cơ sở có ca dạy của mình trong Lịch làm việc + các cơ sở Admin giao trong tài khoản.
 * - PARENT: không có.
 */
@Service
@RequiredArgsConstructor
public class AccessScopeService {

    private final WorkShiftRepository workShiftRepository;
    private final StudentRepository studentRepository;

    /** null = không giới hạn */
    public Set<String> facilitiesOf(User user) {
        if (user.getRole() == Role.ADMIN) return null;
        if (user.getRole() == Role.MANAGER) {
            return user.getFacilities() == null ? Set.of() : new HashSet<>(user.getFacilities());
        }
        if (user.getRole() == Role.COACH) {
            String me = WorkShiftService.normalizeName(user.getFullName());
            Set<String> set = workShiftRepository.findAll().stream()
                    .filter(s -> s.getDayOfWeek() != null && s.getCoaches().stream().anyMatch(c ->
                            user.getId().equals(c.getUserId()) || WorkShiftService.normalizeName(c.getName()).equals(me)))
                    .map(s -> s.getFacilityName())
                    .collect(Collectors.toCollection(HashSet::new));
            if (user.getFacilities() != null) set.addAll(user.getFacilities());
            return set;
        }
        return Set.of();
    }

    public boolean canAccess(User user, String facilityName) {
        Set<String> scope = facilitiesOf(user);
        return scope == null || (facilityName != null && scope.contains(facilityName));
    }

    public void check(User user, String facilityName) {
        if (!canAccess(user, facilityName)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    facilityName == null ? "Học viên chưa được xếp cơ sở – chỉ Admin thao tác được"
                            : "Bạn không phụ trách cơ sở " + facilityName);
        }
    }

    /** Học viên trong phạm vi của người dùng */
    public List<Student> students(User user) {
        Set<String> scope = facilitiesOf(user);
        List<Student> all = studentRepository.findAllByOrderByCreatedAtDesc();
        return scope == null ? all : all.stream().filter(s -> scope.contains(s.getFacilityName())).toList();
    }

    /** id học viên trong phạm vi; null = không giới hạn */
    public Set<String> studentIds(User user) {
        if (facilitiesOf(user) == null) return null;
        return students(user).stream().map(Student::getId).collect(Collectors.toSet());
    }
}
