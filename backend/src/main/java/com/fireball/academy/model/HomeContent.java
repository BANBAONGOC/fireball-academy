package com.fireball.academy.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.List;
import java.util.Map;

/**
 * Nội dung trang chủ do Admin sửa ngay trên trang (một bản ghi duy nhất).
 * Trường nào null = chưa sửa, trang chủ dùng nội dung gốc có sẵn ở frontend.
 * Ảnh là "asset:ten-anh" (ảnh có sẵn trong frontend) hoặc id trong collection home_images.
 */
@Data
@Document(collection = "home_content")
public class HomeContent {

    public static final String MAIN_ID = "main";

    @Id
    @JsonIgnore
    private String id = MAIN_ID;

    /** Các dòng chữ: tiêu đề từng phần, tên mục trên menu... */
    private Map<String, String> texts;

    @Valid
    @Size(max = 12, message = "Tối đa 12 lớp")
    private List<@NotNull ClassCard> classes;

    @Valid
    @Size(max = 12, message = "Tối đa 12 bài hoạt động")
    private List<@NotNull Story> stories;

    @Valid
    @Size(max = 60, message = "Tối đa 60 ảnh")
    private List<@NotNull Picture> moments;

    @Valid
    private Picture poster;

    /** Ảnh của dải lớn cuối trang; nhiều ảnh thì tự chuyển lần lượt */
    @Valid
    @Size(min = 1, max = 10, message = "Cần từ 1 đến 10 ảnh")
    private List<@NotNull Picture> banner;

    /** Các điểm mạnh của trung tâm ở cuối trang */
    @Valid
    @Size(max = 8, message = "Tối đa 8 điểm mạnh")
    private List<@NotNull Feature> features;

    @JsonIgnore
    private String updatedBy;

    @Data
    public static class Picture {
        @NotBlank(message = "Vui lòng chọn ảnh")
        @Pattern(regexp = "^(asset:[a-z0-9-]{1,60}|[a-f0-9]{24})$", message = "Ảnh không hợp lệ")
        private String image;

        @Size(max = 150, message = "Chú thích tối đa 150 ký tự")
        private String caption;
    }

    @Data
    public static class Feature {
        @Pattern(regexp = "^[a-z]{1,20}$", message = "Biểu tượng không hợp lệ")
        private String icon;

        @NotBlank(message = "Vui lòng nhập tiêu đề")
        @Size(max = 60, message = "Tiêu đề tối đa 60 ký tự")
        private String title;

        @Size(max = 160, message = "Mô tả tối đa 160 ký tự")
        private String text;
    }

    @Data
    public static class ClassCard {
        @NotBlank(message = "Vui lòng nhập tên lớp")
        @Size(max = 80, message = "Tên lớp tối đa 80 ký tự")
        private String name;

        @Size(max = 300, message = "Mô tả tối đa 300 ký tự")
        private String text;

        /** Nội dung hiện khi bấm "Tìm hiểu thêm" */
        @Size(max = 1500, message = "Nội dung chi tiết tối đa 1500 ký tự")
        private String detail;

        /** Nhãn trên ảnh, VD "Cấp độ 01" */
        @Size(max = 40, message = "Nhãn tối đa 40 ký tự")
        private String badge;

        /** Viền cam nổi bật */
        private Boolean featured;

        @NotBlank(message = "Vui lòng chọn ảnh")
        @Pattern(regexp = "^(asset:[a-z0-9-]{1,60}|[a-f0-9]{24})$", message = "Ảnh không hợp lệ")
        private String image;
    }

    @Data
    public static class Story {
        /** Dòng nhỏ màu cam phía trên tiêu đề, VD "Hoạt động đào tạo" */
        @Size(max = 40, message = "Nhãn tối đa 40 ký tự")
        private String label;

        @NotBlank(message = "Vui lòng nhập tiêu đề")
        @Size(max = 120, message = "Tiêu đề tối đa 120 ký tự")
        private String title;

        @Size(max = 800, message = "Nội dung tối đa 800 ký tự")
        private String text;

        @Valid
        @NotEmpty(message = "Cần ít nhất một ảnh")
        @Size(max = 20, message = "Mỗi bài tối đa 20 ảnh")
        private List<@NotNull Picture> images;
    }
}
