package com.fireball.academy.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/** Nhập / sửa đồng phục trong kho trung tâm. */
@Data
public class UniformRequest {

    @NotBlank(message = "Chọn loại đồng phục")
    @Pattern(regexp = "STUDENT|COACH", message = "Loại đồng phục không hợp lệ")
    private String type;

    @NotBlank(message = "Nhập tên đồng phục")
    @Size(max = 120)
    private String name;

    /** null = giữ ảnh cũ, "" = xóa ảnh, data URL = ảnh mới */
    @Size(max = 900000, message = "Ảnh quá lớn")
    private String image;

    @Valid
    @NotEmpty(message = "Thêm ít nhất một size")
    private List<SizeItem> sizes;

    @Size(max = 500)
    private String note;

    @Data
    public static class SizeItem {
        @NotBlank(message = "Nhập tên size")
        @Size(max = 20)
        private String size;

        @Min(value = 0, message = "Số lượng không âm")
        private int quantity;
    }
}
