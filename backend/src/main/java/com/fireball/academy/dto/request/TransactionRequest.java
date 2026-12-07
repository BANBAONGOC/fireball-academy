package com.fireball.academy.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

@Data
public class TransactionRequest {

    @NotBlank(message = "Vui lòng chọn loại thu / chi")
    @Pattern(regexp = "INCOME|EXPENSE", message = "Loại không hợp lệ")
    private String type;

    @NotBlank(message = "Vui lòng chọn hạng mục")
    @Pattern(regexp = "TUITION|SPONSOR|OTHER_INCOME|SALARY|FIELD_RENT|EQUIPMENT|UTILITIES|MARKETING|OTHER_EXPENSE",
            message = "Hạng mục không hợp lệ")
    private String category;

    @Min(value = 1, message = "Số tiền phải lớn hơn 0")
    @Max(value = 100_000_000_000L, message = "Số tiền quá lớn")
    private long amount;

    @NotNull(message = "Vui lòng chọn ngày")
    private LocalDate date;

    @NotBlank(message = "Vui lòng nhập nội dung")
    @Size(max = 300, message = "Nội dung tối đa 300 ký tự")
    private String description;

    @Pattern(regexp = "^$|CASH|TRANSFER", message = "Hình thức không hợp lệ")
    private String method;

    @Size(max = 100)
    private String facilityName;
}
