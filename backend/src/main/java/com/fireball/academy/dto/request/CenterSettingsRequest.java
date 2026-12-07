package com.fireball.academy.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class CenterSettingsRequest {

    @NotBlank(message = "Vui lòng nhập tên trung tâm")
    @Size(max = 150)
    private String name;

    @Size(max = 200)
    private String slogan;

    @Size(max = 255)
    private String address;

    @Size(max = 50)
    private String hotline;

    @Email(message = "Email không hợp lệ")
    @Size(max = 100)
    private String email;

    @Size(max = 100)
    private String openingHours;

    @Size(max = 30, message = "Tối đa 30 nội quy")
    private List<@Size(max = 300, message = "Mỗi nội quy tối đa 300 ký tự") String> rules = new ArrayList<>();

    @Size(max = 50, message = "Tối đa 50 lớp")
    private List<@Valid ClassItem> classes = new ArrayList<>();

    @Data
    public static class ClassItem {
        @NotBlank(message = "Tên lớp không được để trống")
        @Size(max = 100)
        private String name;

        @Min(value = 0, message = "Học phí không được âm")
        @Max(value = 1_000_000_000L, message = "Học phí quá lớn")
        private long fee;

        @Size(max = 50)
        private String ageRange;
    }
}
