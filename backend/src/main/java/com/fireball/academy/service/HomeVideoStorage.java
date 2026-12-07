package com.fireball.academy.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

/**
 * Lưu video của trang chủ trên ổ đĩa máy chủ (video quá nặng để cho vào MongoDB).
 * Thư mục đặt bằng fireball.upload-dir; tên file do máy chủ tự sinh.
 */
@Slf4j
@Component
public class HomeVideoStorage {

    public static final long MAX_BYTES = 200L * 1024 * 1024;
    /** Luôn chừa lại chỗ trống trên ổ đĩa */
    private static final long MIN_FREE = 1024L * 1024 * 1024;

    private final Path dir;

    public HomeVideoStorage(@Value("${fireball.upload-dir:uploads}") String uploadDir) {
        this.dir = Path.of(uploadDir).toAbsolutePath().normalize().resolve("videos");
    }

    /** Ghi thẳng dữ liệu nhận được xuống đĩa; trả về tên file */
    public String save(InputStream in) {
        Path part = null;
        try {
            Files.createDirectories(dir);
            if (Files.getFileStore(dir).getUsableSpace() < MIN_FREE + MAX_BYTES) {
                throw new ResponseStatusException(HttpStatus.INSUFFICIENT_STORAGE, "Ổ đĩa máy chủ sắp đầy, hãy xóa bớt video cũ");
            }
            byte[] head = in.readNBytes(16);
            String ext = sniff(head);
            if (ext == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ nhận video MP4, MOV hoặc WEBM");
            }
            String name = UUID.randomUUID() + ext;
            part = dir.resolve(name + ".part");
            try (OutputStream out = Files.newOutputStream(part)) {
                out.write(head);
                byte[] buffer = new byte[64 * 1024];
                long total = head.length;
                for (int n; (n = in.read(buffer)) > 0; ) {
                    total += n;
                    if (total > MAX_BYTES) {
                        throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Mỗi video tối đa 200MB");
                    }
                    out.write(buffer, 0, n);
                }
            }
            Files.move(part, dir.resolve(name));
            part = null;
            return name;
        } catch (IOException e) {
            log.warn("Không lưu được video", e);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không lưu được video, vui lòng thử lại");
        } finally {
            if (part != null) deleteQuietly(part);
        }
    }

    public Resource load(String name) {
        Path file = dir.resolve(name);
        if (!Files.isRegularFile(file)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy video");
        }
        return new FileSystemResource(file);
    }

    public void delete(String name) {
        deleteQuietly(dir.resolve(name));
    }

    private static void deleteQuietly(Path file) {
        try {
            Files.deleteIfExists(file);
        } catch (IOException e) {
            log.warn("Không xóa được file {}", file, e);
        }
    }

    /** MP4 / MOV có chữ "ftyp" ở byte thứ 4; WEBM bắt đầu bằng 1A 45 DF A3 */
    private static String sniff(byte[] d) {
        if (d.length >= 12 && d[4] == 'f' && d[5] == 't' && d[6] == 'y' && d[7] == 'p') return ".mp4";
        if (d.length >= 4 && (d[0] & 0xFF) == 0x1A && d[1] == 0x45 && (d[2] & 0xFF) == 0xDF && (d[3] & 0xFF) == 0xA3) return ".webm";
        return null;
    }
}
