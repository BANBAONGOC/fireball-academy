package com.fireball.academy.service;

import com.fireball.academy.model.HomeContent;
import com.fireball.academy.model.HomeImage;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.HomeContentRepository;
import com.fireball.academy.repository.HomeImageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/** Nội dung trang chủ: ai cũng xem được, chỉ ADMIN sửa (chặn trong SecurityConfig). */
@Service
@RequiredArgsConstructor
public class HomeContentService {

    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final int MAX_IMAGES = 300;
    private static final int MAX_TEXTS = 60;
    private static final int MAX_TEXT_LENGTH = 400;

    private final HomeContentRepository repository;
    private final HomeImageRepository imageRepository;
    private final MongoTemplate mongoTemplate;

    public HomeContent get() {
        return repository.findById(HomeContent.MAIN_ID).orElseGet(HomeContent::new);
    }

    /** Chỉ thay những phần có trong patch; phần null giữ nguyên. */
    public HomeContent update(User actor, HomeContent patch) {
        HomeContent c = get();
        if (patch.getTexts() != null) c.setTexts(mergeTexts(c.getTexts(), patch.getTexts()));
        if (patch.getClasses() != null) c.setClasses(patch.getClasses());
        if (patch.getStories() != null) c.setStories(patch.getStories());
        if (patch.getMoments() != null) c.setMoments(patch.getMoments());
        if (patch.getPoster() != null) c.setPoster(patch.getPoster());
        if (patch.getBanner() != null) c.setBanner(patch.getBanner());
        if (patch.getFeatures() != null) c.setFeatures(patch.getFeatures());
        c.setUpdatedBy(actor.getFullName());
        HomeContent saved = repository.save(c);
        removeUnusedImages(saved);
        return saved;
    }

    public String addImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chưa chọn ảnh");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mỗi ảnh tối đa 5MB");
        }
        if (imageRepository.count() >= MAX_IMAGES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trang chủ đã có quá nhiều ảnh, hãy xóa bớt ảnh cũ");
        }
        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không đọc được ảnh");
        }
        String type = HomePhotoService.sniffImageType(data);
        if (type == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ nhận ảnh JPG, PNG hoặc WEBP");
        }
        return imageRepository.save(HomeImage.builder().contentType(type).data(data).build()).getId();
    }

    public HomeImage getImage(String id) {
        return imageRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh"));
    }

    /** Để trống một dòng = quay về nội dung gốc. */
    private static Map<String, String> mergeTexts(Map<String, String> current, Map<String, String> changes) {
        Map<String, String> out = new LinkedHashMap<>(current == null ? Map.of() : current);
        changes.forEach((key, value) -> {
            if (!key.matches("[A-Za-z]{1,40}")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nội dung không hợp lệ");
            }
            if (value == null || value.isBlank()) {
                out.remove(key);
                return;
            }
            if (value.trim().length() > MAX_TEXT_LENGTH) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mỗi dòng tối đa " + MAX_TEXT_LENGTH + " ký tự");
            }
            out.put(key, value.trim());
        });
        if (out.size() > MAX_TEXTS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nội dung không hợp lệ");
        }
        return out;
    }

    /** Xóa ảnh không còn dùng. Chừa ảnh mới tải trong một ngày, vì có thể Admin đang soạn dở. */
    private void removeUnusedImages(HomeContent c) {
        Set<String> used = new HashSet<>();
        if (c.getClasses() != null) c.getClasses().forEach(x -> used.add(x.getImage()));
        if (c.getStories() != null) c.getStories().forEach(s -> s.getImages().forEach(p -> used.add(p.getImage())));
        if (c.getMoments() != null) c.getMoments().forEach(p -> used.add(p.getImage()));
        if (c.getBanner() != null) c.getBanner().forEach(p -> used.add(p.getImage()));
        if (c.getPoster() != null) used.add(c.getPoster().getImage());
        if (c.getTexts() != null) used.add(c.getTexts().getOrDefault("footerImage", "asset:")); // ảnh riêng ở chân trang
        used.removeIf(x -> x.startsWith("asset:"));
        mongoTemplate.remove(Query.query(Criteria.where("id").nin(used)
                .and("createdAt").lt(Instant.now().minus(Duration.ofDays(1)))), HomeImage.class);
    }
}
