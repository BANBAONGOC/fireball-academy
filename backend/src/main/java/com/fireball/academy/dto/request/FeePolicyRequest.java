package com.fireball.academy.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/** Lưu chính sách học phí của một cơ sở. */
@Data
public class FeePolicyRequest {

    @NotBlank(message = "Vui lòng chọn cơ sở")
    private String facilityName;

    /** MONTHLY (theo tháng) | COURSE (theo khóa). Mặc định MONTHLY. */
    @Pattern(regexp = "MONTHLY|COURSE", message = "Kiểu tính học phí không hợp lệ")
    private String billingType;

    /** Chỉ gửi các lớp có mức riêng; lớp không gửi sẽ dùng mức chung (MONTHLY) */
    @Size(max = 50)
    private List<@Valid ClassFee> classFees;

    /** [COURSE] Các gói khóa (tên, số buổi, học phí theo lớp). Nếu có thì dùng thay cho classFees + courseSessions. */
    @Size(max = 20, message = "Tối đa 20 gói khóa")
    private List<@Valid CoursePackage> packages;

    @Min(value = 1, message = "Số buổi / khóa phải từ 1 đến 200")
    @Max(value = 200, message = "Số buổi / khóa phải từ 1 đến 200")
    private Integer courseSessions;

    @Min(value = 0, message = "Phí đồng phục không được âm")
    private Long uniformFee;

    @Min(value = 1, message = "Miễn đồng phục từ khóa thứ 1 đến 10")
    @Max(value = 10, message = "Miễn đồng phục từ khóa thứ 1 đến 10")
    private Integer uniformFreeFromCourses;

    @Min(value = 1, message = "Hạn đóng phải từ ngày 1 đến 31")
    @Max(value = 31, message = "Hạn đóng phải từ ngày 1 đến 31")
    private Integer dueDay;

    @Min(value = 0, message = "Số buổi không hợp lệ")
    @Max(value = 100, message = "Số buổi không hợp lệ")
    private Integer sessionsPerMonth;

    @Size(max = 1000, message = "Ghi chú tối đa 1000 ký tự")
    private String note;

    @Data
    public static class CoursePackage {
        @NotBlank(message = "Vui lòng nhập tên khóa")
        @Size(max = 100, message = "Tên khóa tối đa 100 ký tự")
        private String name;

        @Min(value = 1, message = "Số buổi / khóa phải từ 1 đến 200")
        @Max(value = 200, message = "Số buổi / khóa phải từ 1 đến 200")
        private Integer sessions;

        @Size(max = 50)
        private List<@Valid ClassFee> classFees;

        /** Học phí của khóa (chung cho cả cơ sở, không chia theo lớp) */
        @Min(value = 0, message = "Học phí không được âm")
        private Long fee;
    }

    @Data
    public static class ClassFee {
        @NotBlank(message = "Thiếu tên lớp")
        private String className;

        @Min(value = 0, message = "Học phí không được âm")
        private long fee;
    }
}
