package com.fireball.academy.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

/** Bàn giao đồng phục từ kho trung tâm cho một cơ sở. */
@Data
public class UniformHandoverRequest {

    @NotBlank(message = "Chọn đồng phục")
    private String uniformId;

    @NotBlank(message = "Chọn cơ sở nhận")
    private String facilityName;

    /** Mặc định hôm nay */
    private LocalDate handoverDate;

    @NotBlank(message = "Chọn người nhận (quản lý cơ sở)")
    private String receiverId;

    @Size(max = 500)
    private String note;

    @Valid
    @NotEmpty(message = "Nhập số lượng theo size")
    private List<Item> items;

    @Data
    public static class Item {
        @NotBlank
        private String size;

        @Min(value = 1, message = "Số lượng phải lớn hơn 0")
        private int quantity;
    }
}
