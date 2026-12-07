package com.fireball.academy.config;

import com.fireball.academy.model.Facility;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.UserRepository;
import com.fireball.academy.service.WorkShiftService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;

/**
 * Khi khởi động: tài khoản Quản lý CHƯA được giao cơ sở nào sẽ tự được giao các cơ sở
 * có "Quản lý sân" trùng họ tên với tài khoản. Admin vẫn sửa được ở trang Tài khoản.
 */
@Slf4j
@Component
@Order(45)
@RequiredArgsConstructor
public class ManagerFacilityLinker implements CommandLineRunner {

    private final UserRepository userRepository;
    private final FacilityRepository facilityRepository;

    @Override
    public void run(String... args) {
        List<Facility> facilities = facilityRepository.findAll();
        for (User u : userRepository.findByRoleIn(EnumSet.of(Role.MANAGER))) {
            if (u.getFacilities() != null && !u.getFacilities().isEmpty()) continue;
            String me = WorkShiftService.normalizeName(u.getFullName());
            List<String> mine = facilities.stream()
                    .filter(f -> !me.isBlank() && WorkShiftService.normalizeName(f.getContactName()).equals(me))
                    .map(Facility::getName).toList();
            if (mine.isEmpty()) continue;
            u.setFacilities(new ArrayList<>(mine));
            userRepository.save(u);
            log.info("Đã giao {} cơ sở cho quản lý {}", mine.size(), u.getUsername());
        }
    }
}
