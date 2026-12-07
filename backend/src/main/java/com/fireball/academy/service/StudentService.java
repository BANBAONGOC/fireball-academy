package com.fireball.academy.service;

import com.fireball.academy.dto.request.StudentRequest;
import com.fireball.academy.model.Student;
import com.fireball.academy.model.StudentPhoto;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.StudentPhotoRepository;
import com.fireball.academy.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.List;

/** Học viên – mỗi người chỉ thấy học viên thuộc cơ sở trong phạm vi của mình (AccessScopeService). */
@Service
@RequiredArgsConstructor
public class StudentService {

    private final StudentRepository studentRepository;
    private final StudentPhotoRepository photoRepository;
    private final AccessScopeService scope;

    public List<Student> findAll(User actor) {
        return scope.students(actor);
    }

    public Student findById(User actor, String id) {
        Student s = studentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy học viên: " + id));
        scope.check(actor, s.getFacilityName());
        return s;
    }

    public Student create(User actor, StudentRequest req) {
        Student student = new Student();
        apply(student, req);
        scope.check(actor, student.getFacilityName());
        return studentRepository.save(student);
    }

    public Student update(User actor, String id, StudentRequest req) {
        Student student = findById(actor, id);
        apply(student, req);
        scope.check(actor, student.getFacilityName());
        return studentRepository.save(student);
    }

    public void delete(User actor, String id) {
        Student s = findById(actor, id);
        if ("ACTIVE".equals(s.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Học viên đang học không thể xóa. Hãy chuyển sang \"Đã nghỉ\" (khi hết khóa) rồi mới xóa");
        }
        studentRepository.delete(s);
        photoRepository.deleteById(id);
    }

    /** Đổi trạng thái học viên: ACTIVE (đang học) | PAUSED (tạm nghỉ) | STOPPED (đã nghỉ). */
    public Student setStatus(User actor, String id, String status) {
        if (!java.util.Set.of("ACTIVE", "PAUSED", "STOPPED").contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái không hợp lệ");
        }
        Student s = findById(actor, id);
        s.setStatus(status);
        return studentRepository.save(s);
    }

    // ===== Ảnh học viên =====

    private static final long MAX_PHOTO_BYTES = 5L * 1024 * 1024;

    public Student setPhoto(User actor, String id, MultipartFile file) {
        Student s = findById(actor, id);
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chưa chọn ảnh");
        }
        if (file.getSize() > MAX_PHOTO_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh tối đa 5MB");
        }
        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không đọc được ảnh");
        }
        String type = sniffImageType(data);
        if (type == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF");
        }
        photoRepository.save(StudentPhoto.builder().id(s.getId()).name(safeName(file.getOriginalFilename()))
                .contentType(type).size(data.length).data(data).build());
        s.setHasPhoto(true);
        return studentRepository.save(s);
    }

    public StudentPhoto getPhoto(User actor, String id) {
        findById(actor, id);
        return photoRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Học viên chưa có ảnh"));
    }

    public Student removePhoto(User actor, String id) {
        Student s = findById(actor, id);
        photoRepository.deleteById(id);
        s.setHasPhoto(false);
        return studentRepository.save(s);
    }

    /** Nhận dạng loại ảnh từ nội dung (không tin vào tên file / content-type do client gửi). */
    private static String sniffImageType(byte[] d) {
        if (d.length >= 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF) return "image/jpeg";
        if (d.length >= 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G') return "image/png";
        if (d.length >= 6 && d[0] == 'G' && d[1] == 'I' && d[2] == 'F' && d[3] == '8') return "image/gif";
        if (d.length >= 12 && d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F'
                && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P') return "image/webp";
        return null;
    }

    private static String safeName(String original) {
        if (original == null || original.isBlank()) return "anh-hoc-vien";
        String n = original.replace('\\', '/');
        n = n.substring(n.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}<>\"]", "").trim();
        if (n.isEmpty()) return "anh-hoc-vien";
        return n.length() > 100 ? n.substring(n.length() - 100) : n;
    }

    private void apply(Student s, StudentRequest r) {
        s.setFullName(r.getFullName().trim());
        s.setDateOfBirth(r.getDateOfBirth());
        s.setGender(r.getGender() == null ? "MALE" : r.getGender());
        s.setClassName(r.getClassName());
        s.setFacilityName(r.getFacilityName() == null || r.getFacilityName().isBlank() ? null : r.getFacilityName().trim());
        s.setParentName(r.getParentName().trim());
        s.setParentPhone(r.getParentPhone() == null ? null : r.getParentPhone().trim());
        s.setJoinDate(r.getJoinDate());
        s.setStatus(r.getStatus() == null ? "ACTIVE" : r.getStatus());
        s.setNote(r.getNote());
        s.setStudyDays(normalizeDays(r.getStudyDays()));
    }

    /** Chỉ nhận MON..SUN, bỏ trùng, giữ thứ tự T2 → CN. Rỗng = chưa chọn. */
    public static java.util.List<String> normalizeDays(java.util.List<String> in) {
        java.util.List<String> out = new java.util.ArrayList<>();
        if (in != null) {
            for (String d : new String[]{"MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"}) {
                if (in.contains(d)) out.add(d);
            }
        }
        return out;
    }
}
