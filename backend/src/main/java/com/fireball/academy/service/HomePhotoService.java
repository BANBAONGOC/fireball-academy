package com.fireball.academy.service;

import com.fireball.academy.model.HomePhoto;
import com.fireball.academy.model.HomePhotoFile;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.HomePhotoFileRepository;
import com.fireball.academy.repository.HomePhotoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Pattern;

/** Ảnh trang chủ: ai cũng xem được, chỉ ADMIN thêm / sửa / xóa (chặn trong SecurityConfig). */
@Service
@RequiredArgsConstructor
public class HomePhotoService {

    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final int MAX_PHOTOS = 1000;
    private static final String THUMB = "-thumb";
    private static final Pattern VIDEO_URL = Pattern.compile(
            "^https://((www|m|web)\\.)?(youtube\\.com|youtu\\.be|facebook\\.com|fb\\.watch|tiktok\\.com)/\\S{1,400}$");
    private static final int MAX_COVERS = 10;
    private static final int MAX_CAPTION = 150;

    private final HomePhotoRepository repository;
    private final HomePhotoFileRepository fileRepository;
    private final HomeVideoStorage videoStorage;
    private final FacilityRepository facilityRepository;
    private final MongoTemplate mongoTemplate;

    public List<HomePhoto> list() {
        return repository.findAllLight().stream()
                .sorted(Comparator.comparing((HomePhoto p) -> p.getCreatedAt() == null ? Instant.EPOCH : p.getCreatedAt()).reversed())
                .toList();
    }

    /** Nội dung ảnh gốc */
    public HomePhotoFile getFile(String id) {
        return fileRepository.findById(id).orElseGet(() -> repository.findById(id)
                .filter(p -> p.getData() != null)
                .map(p -> new HomePhotoFile(id, p.getContentType(), p.getData())) // ảnh tải lên từ bản cũ
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh")));
    }

    /** Ảnh nhỏ cho lưới ảnh; chưa có thì trả ảnh gốc */
    public HomePhotoFile getThumb(String id) {
        return fileRepository.findById(id + THUMB).orElseGet(() -> getFile(id));
    }

    public HomePhoto add(User actor, MultipartFile file, MultipartFile thumb, String caption, String facilityName, boolean cover) {
        byte[] data = readImage(file);
        byte[] small = thumb == null || thumb.isEmpty() ? null : readImage(thumb);
        checkRoom();
        if (cover) checkCoverRoom();
        HomePhoto saved = repository.save(HomePhoto.builder()
                .caption(cleanCaption(caption))
                .facilityName(cleanFacility(facilityName))
                .cover(cover)
                .contentType(sniffImageType(data)).size(data.length)
                .uploadedBy(actor.getFullName())
                .build());
        try {
            fileRepository.save(new HomePhotoFile(saved.getId(), sniffImageType(data), data));
            if (small != null) fileRepository.save(new HomePhotoFile(saved.getId() + THUMB, sniffImageType(small), small));
        } catch (RuntimeException e) { // hết dung lượng...: không để lại ảnh trống
            repository.deleteById(saved.getId());
            throw e;
        }
        return saved;
    }

    /** Thêm video bằng link; nội dung video vẫn nằm ở YouTube, Facebook, TikTok */
    public HomePhoto addVideo(User actor, String videoUrl, String caption) {
        String url = videoUrl == null ? "" : videoUrl.trim();
        if (!VIDEO_URL.matcher(url).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hãy dán link video YouTube, Facebook hoặc TikTok");
        }
        checkRoom();
        return repository.save(HomePhoto.builder()
                .videoUrl(url).caption(cleanCaption(caption)).uploadedBy(actor.getFullName()).build());
    }

    /** Thêm video tải lên từ máy; ảnh đại diện gửi sau bằng {@link #setThumb} */
    public HomePhoto addVideoFile(User actor, InputStream in) {
        checkRoom();
        String name = videoStorage.save(in);
        try {
            return repository.save(HomePhoto.builder().videoFile(name).uploadedBy(actor.getFullName()).build());
        } catch (RuntimeException e) {
            videoStorage.delete(name);
            throw e;
        }
    }

    public void setThumb(String id, MultipartFile thumb) {
        if (!repository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy video");
        }
        byte[] data = readImage(thumb);
        fileRepository.save(new HomePhotoFile(id + THUMB, sniffImageType(data), data));
    }

    public Resource getVideo(String id) {
        return repository.findById(id).map(HomePhoto::getVideoFile).map(videoStorage::load)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy video"));
    }

    private void checkRoom() {
        if (repository.count() >= MAX_PHOTOS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Thư viện tối đa " + MAX_PHOTOS + " ảnh và video, hãy xóa bớt ảnh cũ");
        }
    }

    private static byte[] readImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chưa chọn ảnh");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mỗi ảnh tối đa 5MB");
        }
        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không đọc được ảnh");
        }
        if (sniffImageType(data) == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ nhận ảnh JPG, PNG hoặc WEBP");
        }
        return data;
    }

    public HomePhoto update(String id, String caption, String facilityName) {
        HomePhoto p = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh"));
        p.setCaption(cleanCaption(caption));
        p.setFacilityName(cleanFacility(facilityName));
        return repository.save(p);
    }

    /** Đưa ảnh lên phần bìa hoặc gỡ xuống */
    public List<HomePhoto> setCover(String id, boolean on) {
        if (!repository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh");
        }
        if (on) checkCoverRoom();
        mongoTemplate.updateFirst(Query.query(Criteria.where("id").is(id)), Update.update("cover", on), HomePhoto.class);
        return list();
    }

    private void checkCoverRoom() {
        if (mongoTemplate.count(Query.query(Criteria.where("cover").is(true)), HomePhoto.class) >= MAX_COVERS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phần bìa tối đa " + MAX_COVERS + " ảnh, hãy bỏ bớt ảnh cũ");
        }
    }

    public void delete(String id) {
        HomePhoto p = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh"));
        repository.deleteById(id);
        if (p.getVideoFile() != null) videoStorage.delete(p.getVideoFile());
        fileRepository.deleteAllById(List.of(id, id + THUMB));
    }

    private static String cleanCaption(String v) {
        if (v == null || v.isBlank()) return null;
        String s = v.trim();
        if (s.length() > MAX_CAPTION) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chú thích tối đa " + MAX_CAPTION + " ký tự");
        }
        return s;
    }

    private String cleanFacility(String v) {
        if (v == null || v.isBlank()) return null;
        return facilityRepository.findByNameIgnoreCase(v.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không tìm thấy cơ sở " + v.trim()))
                .getName();
    }

    /** Nhận dạng loại ảnh từ nội dung (không tin vào tên file / content-type do client gửi). */
    static String sniffImageType(byte[] d) {
        if (d.length >= 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF) return "image/jpeg";
        if (d.length >= 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G') return "image/png";
        if (d.length >= 12 && d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F'
                && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P') return "image/webp";
        return null;
    }
}
