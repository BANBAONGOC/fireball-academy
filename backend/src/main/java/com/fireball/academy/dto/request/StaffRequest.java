package com.fireball.academy.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

@Data
public class StaffRequest {

    @NotBlank(message = "Vui lòng nhập họ tên")
    @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
    private String fullName;

    @NotBlank(message = "Vui lòng chọn vị trí")
    @Pattern(regexp = "MANAGER|COACH", message = "Vị trí không hợp lệ")
    private String position;

    @Pattern(regexp = "OFFICIAL|PROBATION|APPRENTICE|PART_TIME", message = "Hình thức làm việc không hợp lệ")
    private String employmentType = "OFFICIAL";

    @Pattern(regexp = "^$|^0\\d{9}$", message = "Số điện thoại gồm 10 số, bắt đầu bằng 0")
    private String phone;

    @Email(message = "Email không hợp lệ")
    @Size(max = 100)
    private String email;

    @Past(message = "Ngày sinh không hợp lệ")
    private LocalDate dateOfBirth;

    private LocalDate startDate;

    @Pattern(regexp = "WORKING|ON_LEAVE|LEFT", message = "Trạng thái không hợp lệ")
    private String status = "WORKING";

    @Pattern(regexp = "PER_SHIFT|MONTHLY", message = "Cách tính lương không hợp lệ")
    private String payType;

    @jakarta.validation.constraints.Min(value = 0, message = "Mức lương không được âm")
    private Long payRate;

    @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
    private String note;
}
