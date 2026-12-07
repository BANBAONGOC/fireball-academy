package com.fireball.academy.config;

import com.fireball.academy.model.Facility;
import com.fireball.academy.model.ShiftCoach;
import com.fireball.academy.model.Staff;
import com.fireball.academy.model.WorkShift;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.StaffRepository;
import com.fireball.academy.repository.WorkShiftRepository;
import com.fireball.academy.service.WorkShiftService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Tạo hồ sơ nhân sự ban đầu từ lịch dạy (chỉ khi collection staff còn trống):
 * - HLV: mọi tên có trong lịch dạy. Có ghi chú "Học việc" / "Thử việc" thì lấy làm hình thức làm việc.
 * - Quản lý: các quản lý sân của cơ sở.
 */
@Slf4j
@Component
@Order(25)
@RequiredArgsConstructor
public class StaffSeeder implements CommandLineRunner {

    private final StaffRepository staffRepository;
    private final WorkShiftRepository workShiftRepository;
    private final FacilityRepository facilityRepository;

    @Override
    public void run(String... args) {
        if (staffRepository.count() > 0) return;

        Map<String, Staff> byName = new LinkedHashMap<>();
        for (Facility f : facilityRepository.findAll()) {
            String name = f.getContactName();
            if (name == null || name.isBlank()) continue;
            byName.putIfAbsent(WorkShiftService.normalizeName(name), Staff.builder()
                    .fullName(name.trim()).position("MANAGER").employmentType("OFFICIAL").status("WORKING")
                    .note("Quản lý sân – nhập từ lịch dạy").updatedBy("Nhập tự động").build());
        }
        for (WorkShift s : workShiftRepository.findAll()) {
            if (s.getDayOfWeek() == null) continue;
            for (ShiftCoach c : s.getCoaches()) {
                String key = WorkShiftService.normalizeName(c.getName());
                Staff st = byName.computeIfAbsent(key, k -> Staff.builder()
                        .fullName(c.getName()).position("COACH").employmentType("OFFICIAL").status("WORKING")
                        .note("Nhập từ lịch dạy").updatedBy("Nhập tự động").build());
                String note = c.getNote() == null ? "" : c.getNote().toLowerCase();
                if (note.contains("học việc")) st.setEmploymentType("APPRENTICE");
                else if (note.contains("thử việc") && !"APPRENTICE".equals(st.getEmploymentType())) st.setEmploymentType("PROBATION");
            }
        }
        List<Staff> list = new ArrayList<>(byName.values());
        if (list.isEmpty()) return;
        staffRepository.saveAll(list);
        log.info("Đã tạo {} hồ sơ nhân sự từ lịch dạy", list.size());
    }
}
