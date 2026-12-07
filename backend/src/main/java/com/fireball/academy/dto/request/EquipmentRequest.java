package com.fireball.academy.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class EquipmentRequest {

    @NotBlank(message = "Vui lòng chọn sân")
    private String field;

    @NotBlank(message = "Vui lòng nhập tên đồ tập")
    @Size(max = 100, message = "Tên tối đa 100 ký tự")
    private String name;

    @Pattern(regexp = "BALL|CONE|BIB|GOAL|TRAINING|MEDICAL|OTHER", message = "Loại đồ tập không hợp lệ")
    private String category = "OTHER";

    @Min(value = 0, message = "Số lượng không được âm")
    @Max(value = 100000, message = "Số lượng quá lớn")
    private int quantity;

    @Min(value = 0, message = "Số lượng hỏng không được âm")
    private int damagedQuantity;

    @Size(max = 20, message = "Đơn vị tối đa 20 ký tự")
    private String unit;

    @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
    private String note;
}
