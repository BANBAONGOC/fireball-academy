package com.fireball.academy.service;

import com.fireball.academy.dto.request.UniformHandoverRequest;
import com.fireball.academy.dto.request.UniformRejectRequest;
import com.fireball.academy.dto.request.UniformRequest;
import com.fireball.academy.model.Uniform;
import com.fireball.academy.model.UniformHandover;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.UserRepository;
import com.fireball.academy.repository.UniformHandoverRepository;
import com.fireball.academy.repository.UniformRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Đồng phục: kho trung tâm (chỉ ADMIN quản lý) và bàn giao cho cơ sở.
 * - Kho trung tâm: nhập/sửa/xóa — ADMIN.
 * - Bàn giao / thu hồi: ADMIN. Bàn giao trừ kho trung tâm; thu hồi (xóa phiếu) cộng lại kho.
 * - Tồn tại cơ sở = tổng các phiếu bàn giao đã được quản lý xác nhận nhận. ADMIN xem tất cả, MANAGER chỉ xem cơ sở của mình.
 */
@Service
@RequiredArgsConstructor
public class UniformService {

    private static final Pattern IMAGE = Pattern.compile("^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$");

    private final UniformRepository repository;
    private final UniformHandoverRepository handoverRepository;
    private final UserRepository userRepository;
    private final AccessScopeService scope;

    /** Tồn kho một đồng phục tại một cơ sở (tổng các phiếu bàn giao). */
    public record Holding(String uniformId, String name, String type, String image, String facilityName,
                          List<Uniform.SizeStock> sizes, int total, LocalDate lastHandoverDate) {}

    /** Người có thể nhận đồng phục: quản lý đang hoạt động được phân cho cơ sở. */
    public record Receiver(String id, String fullName, String phone) {}

    // ===== Kho trung tâm =====

    public List<Uniform> listStock(String type) {
        return repository.findAll().stream()
                .filter(u -> type == null || type.isBlank() || type.equals(u.getType()))
                .sorted(Comparator.comparing(Uniform::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    public Uniform create(User actor, UniformRequest req) {
        Uniform u = new Uniform();
        apply(u, req, actor);
        return repository.save(u);
    }

    public Uniform update(User actor, String id, UniformRequest req) {
        Uniform u = find(id);
        apply(u, req, actor);
        return repository.save(u);
    }

    public void delete(String id) {
        find(id);
        if (handoverRepository.existsByUniformId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Đồng phục này đã bàn giao cho cơ sở. Hãy thu hồi các phiếu bàn giao trước khi xóa.");
        }
        repository.deleteById(id);
    }

    // ===== Bàn giao =====

    public List<Receiver> receivers(String facilityName) {
        return userRepository.findByRoleInAndActiveTrue(List.of(Role.MANAGER)).stream()
                .filter(m -> m.getFacilities() != null && m.getFacilities().contains(facilityName))
                .sorted(Comparator.comparing(User::getFullName, String.CASE_INSENSITIVE_ORDER))
                .map(m -> new Receiver(m.getId(), m.getFullName(), m.getPhone()))
                .toList();
    }


    public UniformHandover handover(User actor, UniformHandoverRequest req) {
        Uniform u = find(req.getUniformId());
        String facility = req.getFacilityName().trim();

        User receiver = userRepository.findById(req.getReceiverId())
                .filter(m -> m.getRole() == Role.MANAGER && m.isActive()
                        && m.getFacilities() != null && m.getFacilities().contains(facility))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Người nhận phải là quản lý đang phụ trách " + facility));

        Map<String, Uniform.SizeStock> stockBySize = new LinkedHashMap<>();
        u.getSizes().forEach(s -> stockBySize.put(s.getSize().toLowerCase(), s));

        List<Uniform.SizeStock> items = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (UniformHandoverRequest.Item it : req.getItems()) {
            String size = it.getSize().trim();
            Uniform.SizeStock stock = stockBySize.get(size.toLowerCase());
            if (stock == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kho không có size " + size);
            }
            if (!seen.add(size.toLowerCase())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Size " + size + " bị trùng");
            }
            if (it.getQuantity() > stock.getQuantity()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Size " + stock.getSize() + " trong kho chỉ còn " + stock.getQuantity() + " bộ");
            }
            items.add(new Uniform.SizeStock(stock.getSize(), it.getQuantity()));
        }
        // Đã kiểm tra hết mới trừ kho
        for (Uniform.SizeStock it : items) {
            stockBySize.get(it.getSize().toLowerCase()).setQuantity(
                    stockBySize.get(it.getSize().toLowerCase()).getQuantity() - it.getQuantity());
        }
        u.setUpdatedBy(actor.getFullName());
        repository.save(u);

        UniformHandover h = UniformHandover.builder()
                .uniformId(u.getId())
                .uniformName(u.getName())
                .type(u.getType())
                .facilityName(facility)
                .items(items)
                .handoverDate(req.getHandoverDate() != null ? req.getHandoverDate() : LocalDate.now())
                .receiverId(receiver.getId())
                .receiverName(receiver.getFullName())
                .note(blankToNull(req.getNote()))
                .createdBy(actor.getFullName())
                .status("PENDING")
                .build();
        return handoverRepository.save(h);
    }

    /** Người nhận (hoặc Admin) xác nhận đã nhận đủ đồng phục → mới tính vào tồn của cơ sở. */
    public UniformHandover confirm(User actor, String id) {
        UniformHandover h = handoverRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phiếu bàn giao"));
        scope.check(actor, h.getFacilityName());
        if (actor.getRole() != Role.ADMIN && h.getReceiverId() != null && !h.getReceiverId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Chỉ " + h.getReceiverName() + " (người nhận) mới xác nhận được phiếu này");
        }
        if (!isPending(h)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Phiếu này đã được xác nhận");
        }
        h.setStatus("RECEIVED");
        h.setReceivedAt(java.time.Instant.now());
        return handoverRepository.save(h);
    }

    private static boolean isReceived(UniformHandover h) {
        return h.getStatus() == null || "RECEIVED".equals(h.getStatus());
    }

    private static boolean isPending(UniformHandover h) {
        return "PENDING".equals(h.getStatus());
    }

    /** Quản lý (người nhận) hoặc Admin từ chối phiếu: ghi lý do và hoàn số lượng về kho trung tâm. */
    public UniformHandover reject(User actor, String id, UniformRejectRequest req) {
        UniformHandover h = handoverRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phiếu bàn giao"));
        scope.check(actor, h.getFacilityName());
        if (actor.getRole() != Role.ADMIN && h.getReceiverId() != null && !h.getReceiverId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Chỉ " + h.getReceiverName() + " (người nhận) mới từ chối được phiếu này");
        }
        if (!isPending(h)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Phiếu này đã được xử lý");
        }
        returnToStock(h, actor);
        h.setStatus("REJECTED");
        h.setRejectReason(req.getReason().trim());
        h.setRejectedAt(java.time.Instant.now());
        return handoverRepository.save(h);
    }

    /** Thu hồi: xóa phiếu bàn giao và hoàn lại số lượng vào kho trung tâm (phiếu đã bị từ chối thì đã hoàn rồi). */
    public void revoke(User actor, String id) {
        UniformHandover h = handoverRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phiếu bàn giao"));
        if (!"REJECTED".equals(h.getStatus())) {
            returnToStock(h, actor);
        }
        handoverRepository.deleteById(id);
    }

    private void returnToStock(UniformHandover h, User actor) {
        repository.findById(h.getUniformId()).ifPresent(u -> {
            for (Uniform.SizeStock it : h.getItems()) {
                u.getSizes().stream()
                        .filter(s -> s.getSize().equalsIgnoreCase(it.getSize()))
                        .findFirst()
                        .ifPresentOrElse(
                                s -> s.setQuantity(s.getQuantity() + it.getQuantity()),
                                () -> u.getSizes().add(new Uniform.SizeStock(it.getSize(), it.getQuantity())));
            }
            u.setUpdatedBy(actor.getFullName());
            repository.save(u);
        });
    }

    public List<UniformHandover> handovers(User actor, String facilityName, String type) {
        List<UniformHandover> all = scopedHandovers(actor, facilityName, type);
        return all.stream()
                .sorted(Comparator.comparing(UniformHandover::getHandoverDate, Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(UniformHandover::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    public List<Holding> holdings(User actor, String facilityName, String type) {
        Map<String, Uniform> uniforms = new LinkedHashMap<>();
        repository.findAll().forEach(u -> uniforms.put(u.getId(), u));

        Map<String, Map<String, Integer>> sizesByKey = new LinkedHashMap<>();
        Map<String, UniformHandover> sample = new LinkedHashMap<>();
        Map<String, LocalDate> last = new LinkedHashMap<>();
        for (UniformHandover h : scopedHandovers(actor, facilityName, type)) {
            if (!isReceived(h)) continue; // chờ xác nhận hoặc bị từ chối → không tính vào tồn cơ sở
            String key = h.getFacilityName() + "\u0000" + h.getUniformId();
            sample.putIfAbsent(key, h);
            Map<String, Integer> m = sizesByKey.computeIfAbsent(key, k -> new LinkedHashMap<>());
            h.getItems().forEach(it -> m.merge(it.getSize(), it.getQuantity(), Integer::sum));
            if (h.getHandoverDate() != null && (last.get(key) == null || h.getHandoverDate().isAfter(last.get(key)))) {
                last.put(key, h.getHandoverDate());
            }
        }
        List<Holding> out = new ArrayList<>();
        sizesByKey.forEach((key, m) -> {
            UniformHandover h = sample.get(key);
            Uniform u = uniforms.get(h.getUniformId());
            List<Uniform.SizeStock> sizes = m.entrySet().stream()
                    .map(e -> new Uniform.SizeStock(e.getKey(), e.getValue())).toList();
            out.add(new Holding(h.getUniformId(), u != null ? u.getName() : h.getUniformName(), h.getType(),
                    u != null ? u.getImage() : null, h.getFacilityName(), sizes,
                    sizes.stream().mapToInt(Uniform.SizeStock::getQuantity).sum(), last.get(key)));
        });
        out.sort(Comparator.comparing(Holding::facilityName, String.CASE_INSENSITIVE_ORDER)
                .thenComparing(Holding::name, String.CASE_INSENSITIVE_ORDER));
        return out;
    }

    // ===== nội bộ =====

    private List<UniformHandover> scopedHandovers(User actor, String facilityName, String type) {
        if (facilityName != null && !facilityName.isBlank()) {
            scope.check(actor, facilityName);
        }
        Set<String> allowed = scope.facilitiesOf(actor);
        return handoverRepository.findAll().stream()
                .filter(h -> type == null || type.isBlank() || type.equals(h.getType()))
                .filter(h -> facilityName == null || facilityName.isBlank() || facilityName.equals(h.getFacilityName()))
                .filter(h -> allowed == null || allowed.contains(h.getFacilityName()))
                .toList();
    }

    private Uniform find(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đồng phục"));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private void apply(Uniform u, UniformRequest req, User actor) {
        List<Uniform.SizeStock> sizes = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (UniformRequest.SizeItem it : req.getSizes()) {
            String size = it.getSize().trim();
            if (!seen.add(size.toLowerCase())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Size \"" + size + "\" bị trùng");
            }
            sizes.add(new Uniform.SizeStock(size, it.getQuantity()));
        }
        String image = req.getImage();
        if (image != null) {
            if (image.isBlank()) {
                u.setImage(null);
            } else if (IMAGE.matcher(image).matches()) {
                u.setImage(image);
            } else {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh không hợp lệ (chỉ JPG, PNG, WEBP)");
            }
        }
        u.setType(req.getType());
        u.setName(req.getName().trim());
        u.setSizes(sizes);
        u.setNote(blankToNull(req.getNote()));
        u.setUpdatedBy(actor.getFullName());
    }
}
