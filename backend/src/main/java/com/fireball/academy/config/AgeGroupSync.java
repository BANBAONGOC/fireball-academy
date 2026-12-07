package com.fireball.academy.config;

import com.fireball.academy.model.CenterSettings;
import com.fireball.academy.model.Student;
import com.fireball.academy.repository.CenterSettingsRepository;
import com.fireball.academy.repository.StudentRepository;
import com.fireball.academy.service.AgeGroup;
import com.fireball.academy.service.CenterSettingsService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Tự chuyển nhóm U lứa của học viên theo ngày sinh (chạy khi khởi động và mỗi ngày lúc 00:05).
 * Chỉ đổi học viên đang ở một nhóm U của hệ thống này (U7...U22); lớp cũ (U8, U10, "Thành Công"...) giữ nguyên.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AgeGroupSync implements ApplicationRunner {

    private final StudentRepository studentRepository;
    private final CenterSettingsService centerSettingsService;
    private final CenterSettingsRepository centerSettingsRepository;

    @Override
    public void run(ApplicationArguments args) {
        ensureClassOptions();
        syncStudents();
    }

    @Scheduled(cron = "0 5 0 * * *")
    public void daily() {
        syncStudents();
    }

    /** Thêm các nhóm U7...U22 vào danh sách lớp của trung tâm nếu chưa có (không xóa lớp nào). */
    private void ensureClassOptions() {
        CenterSettings s = centerSettingsService.get();
        List<CenterSettings.ClassOption> classes = s.getClasses() == null ? new ArrayList<>() : new ArrayList<>(s.getClasses());
        Set<String> have = new HashSet<>();
        classes.forEach(c -> have.add(c.getName().trim().toLowerCase()));
        boolean changed = false;
        for (int max : AgeGroup.MAX_AGES) {
            String name = "U" + max;
            if (have.add(name.toLowerCase())) {
                classes.add(new CenterSettings.ClassOption(name, 0, AgeGroup.describe(max)));
                changed = true;
            }
        }
        if (changed) {
            s.setClasses(classes);
            centerSettingsRepository.save(s);
        }
    }

    private void syncStudents() {
        LocalDate today = LocalDate.now();
        int changed = 0;
        for (Student st : studentRepository.findAll()) {
            if (st.getDateOfBirth() == null || !AgeGroup.isGroup(st.getClassName())) continue;
            String group = AgeGroup.of(st.getDateOfBirth(), today);
            if (group != null && !group.equals(st.getClassName())) {
                st.setClassName(group);
                studentRepository.save(st);
                changed++;
            }
        }
        if (changed > 0) log.info("Đã chuyển nhóm U lứa cho {} học viên theo ngày sinh", changed);
    }
}
