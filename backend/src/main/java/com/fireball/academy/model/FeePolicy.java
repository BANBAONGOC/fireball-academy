package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Chính sách học phí của một cơ sở (mỗi cơ sở tối đa một bản ghi).
 * <ul>
 *   <li>MONTHLY (mặc định): học phí / tháng theo lớp.</li>
 *   <li>COURSE: học phí / khóa (mỗi khóa {@code courseSessions} buổi). Mua n khóa = n × học phí khóa;
 *       đồng phục {@code uniformFee}/bộ, miễn phí khi mua từ {@code uniformFreeFromCourses} khóa trở lên.</li>
 * </ul>
 * Lớp nào có mức riêng ở đây thì dùng mức này; lớp không có thì (với MONTHLY) dùng mức chung trong "Thông tin trung tâm".
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "fee_policies")
public class FeePolicy {

    public static final String MONTHLY = "MONTHLY";
    public static final String COURSE = "COURSE";

    @Id
    private String id;

    /** Tên cơ sở (duy nhất) */
    private String facilityName;

    /** MONTHLY | COURSE (null = MONTHLY) */
    private String billingType;

    /** Học phí của từng lớp tại cơ sở: / tháng (MONTHLY) hoặc / khóa (COURSE) */
    @Builder.Default
    private List<ClassFee> classFees = new ArrayList<>();

    /** [COURSE] Số buổi của một khóa (VD: 16). Đồng bộ với gói khóa đầu tiên để tương thích dữ liệu cũ. */
    private Integer courseSessions;

    /**
     * [COURSE] Các gói khóa của cơ sở: mỗi gói có tên, số buổi và học phí riêng theo lớp
     * (VD: "Khóa 16 buổi", "Khóa 24 buổi"). Rỗng = chính sách cũ, dùng {@link #courseSessions} + {@link #classFees}.
     */
    @Builder.Default
    private List<CoursePackage> packages = new ArrayList<>();

    /** [COURSE] Đồng phục: VNĐ / bộ (VD: 200000) */
    private Long uniformFee;

    /** [COURSE] Mua từ số khóa này trở lên thì miễn phí đồng phục (VD: 3) */
    private Integer uniformFreeFromCourses;

    /** [MONTHLY] Hạn đóng học phí: ngày mấy hằng tháng (1–31) */
    private Integer dueDay;

    /** [MONTHLY] Số buổi tập / tháng tại cơ sở */
    private Integer sessionsPerMonth;

    /** Chính sách khác: miễn giảm, anh em ruột... */
    private String note;

    private String updatedBy;

    @LastModifiedDate
    private Instant updatedAt;

    public boolean isCourseBilling() {
        return COURSE.equals(billingType);
    }

    /** Các gói khóa đang áp dụng; chính sách cũ (chưa có gói) được coi là một gói duy nhất. */
    public List<CoursePackage> resolvePackages() {
        if (packages != null && !packages.isEmpty()) return packages;
        List<CoursePackage> legacy = new ArrayList<>();
        if (courseSessions != null) {
            List<ClassFee> cf = classFees == null ? new ArrayList<>() : classFees;
            legacy.add(new CoursePackage("Khóa " + courseSessions + " buổi", courseSessions, cf, null));
        }
        return legacy;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CoursePackage {
        private String name;
        /** Số buổi của một khóa trong gói */
        private Integer sessions;
        /** Học phí của khóa này theo từng lớp (giá chung cho cả khóa {@link #sessions} buổi) */
        private List<ClassFee> classFees = new ArrayList<>();
        /** Học phí của khóa này, chung cho cả cơ sở (không chia theo lớp). Null = dữ liệu cũ, xem {@link #effectiveFee()}. */
        private Long fee;

        /** Học phí áp dụng: mức chung của cơ sở; dữ liệu cũ (theo lớp) lấy mức đầu tiên có giá. */
        public Long effectiveFee() {
            if (fee != null && fee > 0) return fee;
            if (classFees != null) {
                for (ClassFee c : classFees) {
                    if (c.getFee() > 0) return c.getFee();
                }
            }
            return null;
        }
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ClassFee {
        private String className;
        /** VNĐ / tháng hoặc / khóa tùy kiểu tính */
        private long fee;
    }
}
