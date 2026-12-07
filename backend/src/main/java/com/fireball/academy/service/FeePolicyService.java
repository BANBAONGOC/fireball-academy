package com.fireball.academy.service;

import com.fireball.academy.dto.request.FeePolicyRequest;
import com.fireball.academy.model.Facility;
import com.fireball.academy.model.FeePolicy;
import com.fireball.academy.model.FeePolicyHistory;
import com.fireball.academy.model.Role;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.FacilityRepository;
import com.fireball.academy.repository.FeePolicyHistoryRepository;
import com.fireball.academy.repository.FeePolicyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.text.NumberFormat;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Objects;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Chính sách học phí theo cơ sở.
 * Xem: ADMIN (tất cả), MANAGER (chỉ cơ sở mình phụ trách). Thêm/sửa/xóa: chỉ ADMIN.
 */
@Service
@RequiredArgsConstructor
public class FeePolicyService {

    private final FeePolicyRepository repository;
    private final FacilityRepository facilityRepository;
    private final FeePolicyHistoryRepository historyRepository;
    private final AccessScopeService scope;

    public List<FeePolicy> list(User actor) {
        List<FeePolicy> all = repository.findAll(Sort.by("facilityName").ascending());
        Set<String> allowed = scope.facilitiesOf(actor);
        return allowed == null ? all : all.stream().filter(p -> allowed.contains(p.getFacilityName())).toList();
    }

    public Optional<FeePolicy> find(String facilityName) {
        return facilityName == null ? Optional.empty() : repository.findByFacilityName(facilityName);
    }

    public FeePolicy save(User actor, FeePolicyRequest req) {
        requireAdmin(actor);
        Facility facility = facilityRepository.findByNameIgnoreCase(req.getFacilityName().trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không tìm thấy cơ sở " + req.getFacilityName()));

        boolean course = FeePolicy.COURSE.equals(req.getBillingType());
        boolean hasPackages = course && req.getPackages() != null && !req.getPackages().isEmpty();
        if (course && !hasPackages && req.getCourseSessions() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập số buổi của một khóa");
        }

        // Gói khóa: kiểm tra tên không trùng, lớp trong mỗi gói không trùng
        List<FeePolicy.CoursePackage> packages = new java.util.ArrayList<>();
        if (hasPackages) {
            Set<String> names = new HashSet<>();
            for (FeePolicyRequest.CoursePackage rp : req.getPackages()) {
                String name = rp.getName().trim();
                if (rp.getSessions() == null) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập số buổi cho \"" + name + "\"");
                }
                if (!names.add(name.toLowerCase())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên khóa \"" + name + "\" bị trùng");
                }
                // Học phí khóa là một mức chung cho cả cơ sở (không chia theo lớp)
                packages.add(new FeePolicy.CoursePackage(name, rp.getSessions(), new java.util.ArrayList<>(),
                        rp.getFee() == null || rp.getFee() <= 0 ? null : rp.getFee()));
            }
        }

        List<FeePolicy.ClassFee> fees = req.getClassFees() == null ? List.of() : req.getClassFees().stream()
                .map(c -> new FeePolicy.ClassFee(c.getClassName().trim(), c.getFee()))
                .toList();
        Set<String> seen = new HashSet<>();
        for (FeePolicy.ClassFee c : fees) {
            if (!seen.add(c.getClassName().toLowerCase())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lớp \"" + c.getClassName() + "\" bị trùng");
            }
        }

        FeePolicy existing = repository.findByFacilityName(facility.getName()).orElse(null);
        FeePolicy before = existing == null ? null : copyOf(existing);
        FeePolicy p = existing != null ? existing : new FeePolicy();
        p.setFacilityName(facility.getName());
        p.setBillingType(course ? FeePolicy.COURSE : FeePolicy.MONTHLY);
        p.setClassFees(fees);
        p.setPackages(packages);
        if (hasPackages) {
            // Đồng bộ gói đầu tiên vào trường cũ để các chỗ khác (và dữ liệu cũ) vẫn đọc được
            p.setClassFees(packages.get(0).getClassFees());
        }
        if (course) {
            p.setCourseSessions(hasPackages ? packages.get(0).getSessions() : req.getCourseSessions());
            p.setUniformFee(req.getUniformFee() == null ? 0L : req.getUniformFee());
            p.setUniformFreeFromCourses(req.getUniformFreeFromCourses());
            p.setDueDay(null);
            p.setSessionsPerMonth(null);
        } else {
            p.setCourseSessions(null);
            p.setUniformFee(null);
            p.setUniformFreeFromCourses(null);
            p.setDueDay(req.getDueDay());
            p.setSessionsPerMonth(req.getSessionsPerMonth());
        }
        p.setNote(req.getNote() == null || req.getNote().isBlank() ? null : req.getNote().trim());
        p.setUpdatedBy(actor.getFullName());
        FeePolicy saved = repository.save(p);
        recordHistory(actor, facility.getName(), before, saved);
        return saved;
    }

    /** Xóa chính sách riêng của cơ sở → quay về mức chung của trung tâm (tính theo tháng). */
    public void delete(User actor, String facilityName) {
        requireAdmin(actor);
        repository.findByFacilityName(facilityName).ifPresent(p -> {
            historyRepository.save(FeePolicyHistory.builder()
                    .facilityName(facilityName).action("DELETE").changedBy(actor.getFullName()).changedAt(Instant.now())
                    .changes(List.of("Bỏ chính sách riêng, dùng mức học phí chung của trung tâm"))
                    .build());
            repository.delete(p);
        });
    }

    /** Lịch sử đổi chính sách học phí của một cơ sở (50 lần gần nhất). Quản lý chỉ xem cơ sở của mình. */
    public List<FeePolicyHistory> history(User actor, String facilityName) {
        scope.check(actor, facilityName);
        return historyRepository.findTop50ByFacilityNameOrderByChangedAtDesc(facilityName);
    }

    // ===== Ghi lịch sử thay đổi =====

    private void recordHistory(User actor, String facilityName, FeePolicy before, FeePolicy after) {
        List<String> changes = describeChanges(before, after);
        if (changes.isEmpty()) return; // lưu lại mà không đổi gì thì không ghi
        historyRepository.save(FeePolicyHistory.builder()
                .facilityName(facilityName).action(before == null ? "CREATE" : "UPDATE")
                .changedBy(actor.getFullName()).changedAt(Instant.now()).changes(changes).build());
    }

    private static FeePolicy copyOf(FeePolicy s) {
        List<FeePolicy.ClassFee> fees = new ArrayList<>();
        if (s.getClassFees() != null) s.getClassFees().forEach(c -> fees.add(new FeePolicy.ClassFee(c.getClassName(), c.getFee())));
        List<FeePolicy.CoursePackage> packs = new ArrayList<>();
        if (s.getPackages() != null) {
            s.getPackages().forEach(pk -> {
                List<FeePolicy.ClassFee> pf = new ArrayList<>();
                if (pk.getClassFees() != null) pk.getClassFees().forEach(c -> pf.add(new FeePolicy.ClassFee(c.getClassName(), c.getFee())));
                packs.add(new FeePolicy.CoursePackage(pk.getName(), pk.getSessions(), pf, pk.getFee()));
            });
        }
        return FeePolicy.builder().id(s.getId()).facilityName(s.getFacilityName()).billingType(s.getBillingType())
                .classFees(fees).packages(packs).courseSessions(s.getCourseSessions()).uniformFee(s.getUniformFee())
                .uniformFreeFromCourses(s.getUniformFreeFromCourses()).dueDay(s.getDueDay())
                .sessionsPerMonth(s.getSessionsPerMonth()).note(s.getNote()).build();
    }

    private static String money(Long v) {
        return v == null ? "chưa có" : NumberFormat.getInstance(new Locale("vi", "VN")).format(v) + "đ";
    }

    private static String num(Integer v, String unit) {
        return v == null ? "chưa có" : v + unit;
    }

    private static String billingLabel(FeePolicy p) {
        return p == null ? "mức chung (theo tháng)" : p.isCourseBilling() ? "theo khóa" : "theo tháng";
    }

    private static Map<String, Long> feeMap(List<FeePolicy.ClassFee> fees) {
        Map<String, Long> m = new LinkedHashMap<>();
        if (fees != null) fees.forEach(c -> m.put(c.getClassName(), c.getFee()));
        return m;
    }

    /** So sánh chính sách cũ và mới, trả về từng thay đổi bằng tiếng Việt. */
    private static List<String> describeChanges(FeePolicy b, FeePolicy a) {
        List<String> out = new ArrayList<>();
        if (b == null) out.add("Tạo chính sách học phí riêng (" + billingLabel(a) + ")");
        else if (!Objects.equals(b.isCourseBilling(), a.isCourseBilling())) {
            out.add("Cách tính học phí: " + billingLabel(b) + " → " + billingLabel(a));
        }

        if (a.isCourseBilling()) {
            if (b == null || !Objects.equals(b.getUniformFee(), a.getUniformFee())) {
                out.add("Đồng phục: " + money(b == null ? null : b.getUniformFee()) + " → " + money(a.getUniformFee()) + " / bộ");
            }
            if (b == null || !Objects.equals(b.getUniformFreeFromCourses(), a.getUniformFreeFromCourses())) {
                out.add("Miễn đồng phục từ khóa thứ: " + num(b == null ? null : b.getUniformFreeFromCourses(), "") + " → " + num(a.getUniformFreeFromCourses(), ""));
            }
            Map<String, FeePolicy.CoursePackage> bp = new LinkedHashMap<>();
            Map<String, FeePolicy.CoursePackage> ap = new LinkedHashMap<>();
            if (b != null && b.isCourseBilling()) b.resolvePackages().forEach(x -> bp.put(x.getName().toLowerCase(), x));
            a.resolvePackages().forEach(x -> ap.put(x.getName().toLowerCase(), x));
            for (String key : new LinkedHashSet<>(concat(bp.keySet(), ap.keySet()))) {
                FeePolicy.CoursePackage x = bp.get(key);
                FeePolicy.CoursePackage y = ap.get(key);
                if (x == null) {
                    out.add("Thêm khóa \"" + y.getName() + "\" (" + y.getSessions() + " buổi)");
                } else if (y == null) {
                    out.add("Xóa khóa \"" + x.getName() + "\"");
                    continue;
                } else if (!Objects.equals(x.getSessions(), y.getSessions())) {
                    out.add("Khóa \"" + y.getName() + "\": số buổi " + num(x.getSessions(), "") + " → " + num(y.getSessions(), ""));
                }
                Long xf = x == null ? null : x.effectiveFee();
                Long yf = y.effectiveFee();
                if (!Objects.equals(xf, yf)) {
                    out.add("Khóa \"" + y.getName() + "\" (" + y.getSessions() + " buổi): học phí " + money(xf) + " → " + money(yf));
                }
            }
        } else {
            Map<String, Long> bf = b == null ? new LinkedHashMap<>() : feeMap(b.getClassFees());
            Map<String, Long> af = feeMap(a.getClassFees());
            for (String cls : new LinkedHashSet<>(concat(bf.keySet(), af.keySet()))) {
                if (!Objects.equals(bf.get(cls), af.get(cls))) {
                    out.add("Lớp " + cls + ": " + money(bf.get(cls)) + " → " + money(af.get(cls)) + " / tháng");
                }
            }
            if (b == null || !Objects.equals(b.getDueDay(), a.getDueDay())) {
                out.add("Hạn đóng: ngày " + num(b == null ? null : b.getDueDay(), "") + " → ngày " + num(a.getDueDay(), "") + " hằng tháng");
            }
            if (b == null || !Objects.equals(b.getSessionsPerMonth(), a.getSessionsPerMonth())) {
                out.add("Số buổi / tháng: " + num(b == null ? null : b.getSessionsPerMonth(), "") + " → " + num(a.getSessionsPerMonth(), ""));
            }
        }
        if (!Objects.equals(b == null ? null : b.getNote(), a.getNote())) out.add("Cập nhật mục \"Chính sách khác\"");
        return out;
    }

    private static List<String> concat(java.util.Collection<String> x, java.util.Collection<String> y) {
        List<String> l = new ArrayList<>(x);
        l.addAll(y);
        return l;
    }

    /** cơ sở → (tên lớp viết thường → học phí/tháng), dùng khi tạo học phí tháng. Bỏ qua cơ sở tính theo khóa. */
    public Map<String, Map<String, Long>> feeIndex() {
        Map<String, Map<String, Long>> index = new HashMap<>();
        for (FeePolicy p : repository.findAll()) {
            if (p.isCourseBilling()) continue;
            Map<String, Long> byClass = new HashMap<>();
            if (p.getClassFees() != null) {
                p.getClassFees().forEach(c -> byClass.put(c.getClassName().toLowerCase(), c.getFee()));
            }
            index.put(p.getFacilityName(), byClass);
        }
        return index;
    }

    /** Các cơ sở tính học phí theo khóa (không tạo học phí tháng tự động). */
    public Set<String> courseFacilities() {
        return repository.findAll().stream().filter(FeePolicy::isCourseBilling)
                .map(FeePolicy::getFacilityName).collect(Collectors.toSet());
    }

    private static void requireAdmin(User actor) {
        if (actor.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Admin được thay đổi chính sách học phí");
        }
    }
}
