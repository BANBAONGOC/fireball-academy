package com.fireball.academy.controller;

import com.fireball.academy.model.CenterSettings;
import com.fireball.academy.model.Facility;
import com.fireball.academy.model.HomeImage;
import com.fireball.academy.model.HomePhotoFile;
import com.fireball.academy.model.ShiftCoach;
import com.fireball.academy.model.StaffPhoto;
import com.fireball.academy.model.WorkShift;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.WorkShiftRepository;
import com.fireball.academy.service.AgeGroup;
import com.fireball.academy.service.CenterSettingsService;
import com.fireball.academy.service.HomeContentService;
import com.fireball.academy.service.HomeEventService;
import com.fireball.academy.service.HomePhotoService;
import com.fireball.academy.service.StaffService;
import com.fireball.academy.service.WorkShiftService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Sort;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Trang chủ – KHÔNG cần đăng nhập. Ai cũng đọc được nên chỉ trả các trường liệt kê dưới đây:
 * có tên, ảnh của HLV và tên, ảnh, số điện thoại của quản lý sân, nhưng không có số điện thoại HLV, học viên, học phí hay hợp đồng thuê sân.
 */
@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicHomeController {

    /** Một buổi tập trong tuần và các HLV đứng lớp */
    public record Session(String day, String start, String end, List<Person> coaches) {
    }

    /** HLV hoặc quản lý sân; photoId = null nếu chưa có ảnh đại diện */
    public record Person(String name, String photoId) {
    }

    private final CenterSettingsService centerSettingsService;
    private final FacilityRepository facilityRepository;
    private final WorkShiftRepository workShiftRepository;
    private final HomePhotoService homePhotoService;
    private final StaffService staffService;
    private final HomeEventService homeEventService;
    private final HomeContentService homeContentService;

    @GetMapping("/home")
    public Map<String, Object> home() {
        CenterSettings cs = centerSettingsService.get();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("name", cs.getName());
        out.put("slogan", cs.getSlogan());
        out.put("address", cs.getAddress());
        out.put("hotline", cs.getHotline());
        out.put("email", cs.getEmail());
        out.put("openingHours", cs.getOpeningHours());
        out.put("ageGroups", AgeGroup.MAX_AGES.stream()
                .map(max -> Map.of("name", "U" + max, "ages", AgeGroup.describe(max))).toList());

        List<WorkShift> shifts = workShiftRepository.findAll().stream()
                .filter(s -> s.getDayOfWeek() != null && s.getStartTime() != null && s.getEndTime() != null)
                .sorted(Comparator.comparing(WorkShift::getDayOfWeek).thenComparing(WorkShift::getStartTime))
                .toList();
        Map<String, String> avatars = staffService.photoIdsByName();
        Map<String, String> managerPhones = staffService.managerPhonesByName();
        out.put("facilities", facilityRepository
                .findByStatus("ACTIVE", Sort.by("displayOrder").ascending().and(Sort.by("name"))).stream()
                .map(f -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("name", f.getName());
                    m.put("address", f.getAddress());
                    m.put("mapUrl", f.getMapUrl());
                    m.put("pitchType", f.getPitchType());
                    m.put("openingHours", f.getOpeningHours());
                    m.put("manager", person(f.getContactName(), avatars));
                    m.put("managerPhone", managerPhone(f, managerPhones));
                    m.put("sessions", sessionsOf(f.getName(), shifts, avatars));
                    return m;
                }).toList());

        out.put("content", homeContentService.get());
        out.put("events", homeEventService.upcoming().stream()
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", e.getId());
                    m.put("title", e.getTitle());
                    m.put("startDate", e.getStartDate());
                    m.put("endDate", e.getEndDate());
                    m.put("startTime", e.getStartTime());
                    m.put("endTime", e.getEndTime());
                    m.put("location", e.getLocation());
                    m.put("description", e.getDescription());
                    return m;
                }).toList());

        out.put("photos", homePhotoService.list().stream()
                .map(p -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", p.getId());
                    m.put("caption", p.getCaption());
                    m.put("facilityName", p.getFacilityName());
                    m.put("cover", p.isCover());
                    m.put("videoUrl", p.getVideoUrl());
                    m.put("videoFile", p.getVideoFile() != null);
                    return m;
                }).toList());
        return out;
    }

    /** Các buổi tập của một sân; các ca trùng ngày giờ được gộp thành một buổi, HLV không lặp tên. */
    private static List<Session> sessionsOf(String facilityName, List<WorkShift> shifts, Map<String, String> avatars) {
        Map<String, Session> out = new LinkedHashMap<>();
        for (WorkShift s : shifts) {
            if (!facilityName.equals(s.getFacilityName())) continue;
            String day = s.getDayOfWeek().name();
            Session session = out.computeIfAbsent(day + s.getStartTime() + s.getEndTime(),
                    k -> new Session(day, s.getStartTime(), s.getEndTime(), new ArrayList<>()));
            if (s.getCoaches() == null) continue;
            s.getCoaches().stream().map(ShiftCoach::getName).map(n -> person(n, avatars))
                    .filter(p -> p != null && !session.coaches().contains(p))
                    .forEach(session.coaches()::add);
        }
        return new ArrayList<>(out.values());
    }

    /** "SĐT quản lý" nhập ở trang Cơ sở; bỏ trống thì lấy số trong hồ sơ Nhân sự của quản lý đó. */
    private static String managerPhone(Facility f, Map<String, String> managerPhones) {
        if (f.getContactPhone() != null && !f.getContactPhone().isBlank()) return f.getContactPhone().trim();
        return f.getContactName() == null ? null : managerPhones.get(WorkShiftService.normalizeName(f.getContactName()));
    }

    private static Person person(String name, Map<String, String> avatars) {
        if (name == null || name.isBlank()) return null;
        return new Person(name.trim(), avatars.get(WorkShiftService.normalizeName(name)));
    }

    /** Ảnh đại diện HLV / quản lý. */
    @GetMapping("/staff-photos/{id}")
    public ResponseEntity<byte[]> staffPhoto(@PathVariable("id") String id) {
        StaffPhoto p = staffService.getPhoto(id);
        return image(p.getContentType(), p.getData());
    }

    /** Ảnh trong nội dung Admin tự sửa. */
    @GetMapping("/images/{id}")
    public ResponseEntity<byte[]> contentImage(@PathVariable("id") String id) {
        HomeImage p = homeContentService.getImage(id);
        return image(p.getContentType(), p.getData());
    }

    private static ResponseEntity<byte[]> image(String contentType, byte[] data) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(contentType))
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.maxAge(Duration.ofDays(7)).cachePublic())
                .body(data);
    }

    /** Nội dung ảnh trang chủ. Ảnh của một id không bao giờ đổi nên cho trình duyệt lưu lại. */
    @GetMapping("/photos/{id}")
    public ResponseEntity<byte[]> photo(@PathVariable("id") String id) {
        HomePhotoFile p = homePhotoService.getFile(id);
        return image(p.getContentType(), p.getData());
    }

    /** Video tải lên từ máy. Spring tự trả từng đoạn (Range) nên tua được và chạy được trên iPhone. */
    @GetMapping("/videos/{id}")
    public ResponseEntity<Resource> video(@PathVariable("id") String id) {
        Resource file = homePhotoService.getVideo(id);
        String name = String.valueOf(file.getFilename());
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(name.endsWith(".webm") ? "video/webm" : "video/mp4"))
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.maxAge(Duration.ofDays(7)).cachePublic())
                .body(file);
    }

    /** Ảnh nhỏ dùng trong thư viện. */
    @GetMapping("/photos/{id}/thumb")
    public ResponseEntity<byte[]> photoThumb(@PathVariable("id") String id) {
        HomePhotoFile p = homePhotoService.getThumb(id);
        return image(p.getContentType(), p.getData());
    }
}
