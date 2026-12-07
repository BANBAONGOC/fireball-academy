package com.fireball.academy.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

/** Đăng ký khóa học cho một học viên (cơ sở tính học phí theo khóa). */
@Data
public class PaymentEnrollRequest {

    /** Học viên đã có trong danh sách. Bỏ trống khi đăng ký cho học viên mới (dùng newStudent + facilityName). */
    private String studentId;

    /** Cơ sở – bắt buộc khi đăng ký học viên mới (học viên đã có thì lấy theo cơ sở của học viên) */
    @Size(max = 100)
    private String facilityName;

    /** Thông tin học viên mới: chỉ được thêm vào danh sách cơ sở sau khi đăng ký khóa thành công */
    @Valid
    private NewStudent newStudent;

    /** Tên gói khóa đăng ký (không gửi = gói đầu tiên của cơ sở) */
    private String packageName;

    /** Số khóa đăng ký (1, 2, 3...) */
    @Min(value = 1, message = "Số khóa tối thiểu là 1")
    @Max(value = 10, message = "Số khóa tối đa là 10")
    private int courses = 1;

    /**
     * Có tính phí đồng phục không. Không gửi = tự quyết: học viên đã từng mua đồng phục thì không tính lại,
     * chưa mua thì tính (trừ khi được miễn theo số khóa).
     */
    private Boolean includeUniform;

    /** Ngày bắt đầu khóa (không gửi = hôm nay) */
    private LocalDate startDate;

    /** Thu tiền ngay khi đăng ký: CASH | TRANSFER. Không gửi = chưa thu (trạng thái "Chưa đóng"). */
    @Pattern(regexp = "CASH|TRANSFER", message = "Hình thức thanh toán không hợp lệ")
    private String payMethod;

    /** Mã giao dịch / nội dung chuyển khoản */
    @Size(max = 100, message = "Mã giao dịch tối đa 100 ký tự")
    private String transferRef;

    /** Ghi chú thêm của người đăng ký */
    @Size(max = 300, message = "Ghi chú tối đa 300 ký tự")
    private String note;

    @Data
    public static class NewStudent {
        @NotBlank(message = "Vui lòng nhập họ tên học viên")
        @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
        private String fullName;

        @NotNull(message = "Vui lòng chọn ngày sinh")
        @Past(message = "Ngày sinh không hợp lệ")
        private LocalDate dateOfBirth;

        @Pattern(regexp = "MALE|FEMALE", message = "Giới tính không hợp lệ")
        private String gender = "MALE";

        /** Bỏ qua nếu gửi lên: lớp (U lứa) luôn được tính từ ngày sinh */
        private String className;

        /** Ngày đăng ký học: SAT | SUN (một hoặc cả hai) */
        private java.util.List<String> studyDays;

        @NotBlank(message = "Vui lòng nhập tên phụ huynh")
        @Size(max = 100, message = "Tên phụ huynh tối đa 100 ký tự")
        private String parentName;

        @Pattern(regexp = "^0\\d{9}$", message = "Số điện thoại gồm 10 số, bắt đầu bằng 0")
        private String parentPhone;

        @Size(max = 300, message = "Ghi chú học viên tối đa 300 ký tự")
        private String note;
    }
}
