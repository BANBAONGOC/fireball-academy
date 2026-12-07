package com.fireball.academy.config;

import com.fireball.academy.model.CenterSettings;
import com.fireball.academy.model.Facility;
import com.fireball.academy.model.Student;
import com.fireball.academy.repository.CenterSettingsRepository;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Thêm 10–15 học viên cho mỗi cơ sở đang hoạt động – CHỈ CHẠY MỘT LẦN
 * (đánh dấu bằng center_settings.studentsSeededAt), nên xóa học viên đi sẽ không bị thêm lại.
 * Học viên được ghi chú "Học viên thêm tự động" để dễ nhận ra và thay bằng thông tin thật.
 */
@Slf4j
@Component
@Order(35)
@RequiredArgsConstructor
public class StudentSeeder implements CommandLineRunner {

    public static final String NOTE = "Học viên thêm tự động – cập nhật thông tin thật";

    private final StudentRepository studentRepository;
    private final FacilityRepository facilityRepository;
    private final CenterSettingsRepository settingsRepository;

    private static final String[] HO = {"Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Đặng", "Bùi", "Đỗ", "Ngô", "Dương", "Lý", "Phan", "Đinh", "Trịnh"};
    private static final String[] DEM_NAM = {"Gia", "Minh", "Đức", "Hoàng", "Quang", "Tuấn", "Bảo", "Anh", "Nhật", "Hải", "Trung", "Khánh"};
    private static final String[] TEN_NAM = {"Bảo", "Khang", "Phúc", "Huy", "Minh", "Nam", "Khôi", "An", "Long", "Kiên", "Đạt", "Phong", "Lâm", "Sơn", "Tùng", "Vinh", "Hiếu", "Duy", "Thành", "Quân"};
    private static final String[] DEM_NU = {"Ngọc", "Thảo", "Bảo", "Khánh", "Minh", "Phương"};
    private static final String[] TEN_NU = {"Vy", "Anh", "Linh", "Châu", "Ngân", "Hà", "My", "Trang"};
    private static final String[] DEM_BO = {"Văn", "Đức", "Quốc", "Minh", "Thanh", "Hữu"};
    private static final String[] TEN_BO = {"Long", "Hùng", "Tâm", "Việt", "Dũng", "Thắng", "Hòa", "Sơn", "Cường", "Tuấn"};
    private static final String[] DEM_ME = {"Thị", "Thu", "Ngọc", "Thanh", "Minh"};
    private static final String[] TEN_ME = {"Hoa", "Lan", "Mai", "Hương", "Hằng", "Trang", "Thủy", "Nga", "Yến", "Loan"};

    private record ClassAge(String name, int min, int max) {
    }

    @Override
    public void run(String... args) {
        CenterSettings settings = settingsRepository.findById(CenterSettings.MAIN_ID).orElse(null);
        if (settings == null || settings.getStudentsSeededAt() != null) return;
        List<Facility> facilities = facilityRepository.findByStatus("ACTIVE", Sort.by("displayOrder"));
        if (facilities.isEmpty()) return;

        // Lớp: dùng lớp trong Thông tin trung tâm; chưa có thì tạo 4 lớp theo độ tuổi (học phí 0 để Admin nhập)
        if (settings.getClasses() == null || settings.getClasses().isEmpty()) {
            settings.setClasses(new ArrayList<>(List.of(
                    new CenterSettings.ClassOption("U8", 0, "6 – 8 tuổi"),
                    new CenterSettings.ClassOption("U10", 0, "8 – 10 tuổi"),
                    new CenterSettings.ClassOption("U12", 0, "10 – 12 tuổi"),
                    new CenterSettings.ClassOption("U15", 0, "12 – 15 tuổi"))));
        }
        List<ClassAge> classes = settings.getClasses().stream().map(StudentSeeder::toClassAge).toList();

        Random r = new Random(2026_11_20L);
        LocalDate today = LocalDate.now();
        List<Student> list = new ArrayList<>();
        int phone = 1;
        for (Facility f : facilities) {
            int n = 10 + r.nextInt(6); // 10 – 15
            for (int i = 0; i < n; i++) {
                ClassAge c = classes.get(r.nextInt(classes.size()));
                boolean girl = r.nextInt(8) == 0;
                String ho = pick(r, HO);
                String name = ho + " " + (girl ? pick(r, DEM_NU) + " " + pick(r, TEN_NU) : pick(r, DEM_NAM) + " " + pick(r, TEN_NAM));
                String parent = r.nextBoolean()
                        ? ho + " " + pick(r, DEM_BO) + " " + pick(r, TEN_BO)
                        : pick(r, HO) + " " + pick(r, DEM_ME) + " " + pick(r, TEN_ME);
                int age = c.min() + r.nextInt(Math.max(1, c.max() - c.min() + 1));
                list.add(Student.builder()
                        .fullName(name)
                        .dateOfBirth(today.minusYears(age).minusDays(r.nextInt(365)))
                        .gender(girl ? "FEMALE" : "MALE")
                        .className(c.name())
                        .facilityName(f.getName())
                        .parentName(parent)
                        .parentPhone(String.format("0900%06d", phone++))
                        .joinDate(today.minusDays(30 + r.nextInt(500)))
                        .status("ACTIVE")
                        .note(NOTE)
                        .build());
            }
        }
        studentRepository.saveAll(list);
        settings.setStudentsSeededAt(Instant.now());
        settingsRepository.save(settings);
        log.info("Đã thêm {} học viên cho {} cơ sở", list.size(), facilities.size());
    }

    private static ClassAge toClassAge(CenterSettings.ClassOption c) {
        Matcher m = Pattern.compile("(\\d+)\\D+(\\d+)").matcher(c.getAgeRange() == null ? "" : c.getAgeRange());
        if (m.find()) return new ClassAge(c.getName(), Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)));
        Matcher u = Pattern.compile("U\\s*(\\d+)", Pattern.CASE_INSENSITIVE).matcher(c.getName());
        if (u.find()) {
            int max = Integer.parseInt(u.group(1));
            return new ClassAge(c.getName(), Math.max(5, max - 2), max);
        }
        return new ClassAge(c.getName(), 6, 15);
    }

    private static String pick(Random r, String[] arr) {
        return arr[r.nextInt(arr.length)];
    }
}
