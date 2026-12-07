package com.fireball.academy.config;

import com.fireball.academy.model.Facility;
import com.fireball.academy.model.FeePolicy;
import com.fireball.academy.model.Student;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.FeePolicyRepository;
import com.fireball.academy.repository.StudentRepository;
import com.fireball.academy.service.CenterSettingsService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.TreeSet;
import java.util.stream.Collectors;

/**
 * Nhập sẵn chính sách học phí hiện tại của Sân Thành Công (chỉ chạy khi sân chưa có chính sách nào):
 * 1 khóa = 16 buổi = 1.690.000đ; 2 khóa gấp đôi, 3 khóa gấp ba; đồng phục 200.000đ/bộ, miễn phí từ 3 khóa.
 * Admin có thể sửa lại ở trang Học phí → Chính sách học phí theo cơ sở.
 */
@Slf4j
@Component
@Order(100)
@RequiredArgsConstructor
public class FeePolicySeeder implements ApplicationRunner {

    private static final String FACILITY = "Sân Thành Công";
    private static final long COURSE_FEE = 1_690_000L;
    private static final long UNIFORM_FEE = 200_000L;

    private final FacilityRepository facilityRepository;
    private final FeePolicyRepository feePolicyRepository;
    private final StudentRepository studentRepository;
    private final CenterSettingsService centerSettingsService;

    @Override
    public void run(ApplicationArguments args) {
        Optional<Facility> facility = facilityRepository.findByNameIgnoreCase(FACILITY);
        if (facility.isEmpty()) return;
        String name = facility.get().getName();
        if (feePolicyRepository.findByFacilityName(name).isPresent()) return;

        // Các lớp đang có học viên ở sân; nếu chưa có học viên thì lấy mọi lớp của trung tâm
        List<String> classes = new ArrayList<>(studentRepository.findAll().stream()
                .filter(s -> name.equals(s.getFacilityName()))
                .map(Student::getClassName).filter(Objects::nonNull)
                .collect(Collectors.toCollection(TreeSet::new)));
        if (classes.isEmpty()) {
            centerSettingsService.get().getClasses().forEach(c -> classes.add(c.getName()));
        }

        FeePolicy policy = FeePolicy.builder()
                .facilityName(name)
                .billingType(FeePolicy.COURSE)
                .classFees(classes.stream().map(c -> new FeePolicy.ClassFee(c, COURSE_FEE)).toList())
                .courseSessions(16)
                .uniformFee(UNIFORM_FEE)
                .uniformFreeFromCourses(3)
                .note("1 khóa = 16 buổi. 2 khóa: học phí gấp đôi, 3 khóa: gấp ba. "
                        + "Đồng phục 200.000đ/bộ (bắt buộc với 1 và 2 khóa), miễn phí khi đăng ký 3 khóa.")
                .updatedBy("Hệ thống")
                .build();
        feePolicyRepository.save(policy);
        log.info("Đã nhập chính sách học phí theo khóa cho {} ({} lớp)", name, classes.size());
    }
}
