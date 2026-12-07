package com.fireball.academy.service;

import com.fireball.academy.dto.request.PaymentEnrollRequest;
import com.fireball.academy.model.Attendance;
import com.fireball.academy.model.CenterSettings;
import com.fireball.academy.model.FeePolicy;
import com.fireball.academy.model.Payment;
import com.fireball.academy.model.PaymentProofFile;
import com.fireball.academy.model.Student;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.PaymentProofFileRepository;
import com.fireball.academy.repository.PaymentRepository;
import com.fireball.academy.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.Instant;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Học phí – ADMIN, MANAGER (Quản lý chỉ thấy và thao tác trên cơ sở mình phụ trách). */
@Service
@RequiredArgsConstructor
public class PaymentService {

    private static final Set<String> STATUSES = Set.of("PAID", "PENDING", "OVERDUE");
    private static final Set<String> METHODS = Set.of("CASH", "TRANSFER");

    private final PaymentRepository paymentRepository;
    private final PaymentProofFileRepository proofFileRepository;
    private final MongoTemplate mongoTemplate;
    private final StudentRepository studentRepository;
    private final CenterSettingsService centerSettingsService;
    private final FeePolicyService feePolicyService;
    private final TransactionService transactionService;
    private final AccessScopeService scope;
    private final StudentRepository studentRepo;

    public List<Payment> list(User actor, String month) {
        syncExpired();
        String m = parseMonth(month).toString();
        List<Payment> list = new ArrayList<>(paymentRepository.findByMonthOrderByStudentNameAsc(m));
        // Khoản gia hạn quá hạn từ tháng trước vẫn hiện cho tới khi đóng tiền
        list.addAll(mongoTemplate.find(new Query(Criteria.where("autoRenewal").is(true)
                .and("status").in("OVERDUE", "PENDING").and("month").ne(m)), Payment.class));
        java.util.Set<String> ids = scope.studentIds(actor);
        return ids == null ? list : list.stream().filter(p -> ids.contains(p.getStudentId())).toList();
    }

    /**
     * Tạo khoản học phí tháng cho mọi học viên đang học chưa có khoản của tháng đó.
     * Số tiền: ưu tiên chính sách học phí của cơ sở; lớp không có mức riêng thì lấy học phí chung của lớp
     * trong "Thông tin trung tâm". Cơ sở tính học phí theo khóa được bỏ qua (dùng "Đăng ký khóa").
     */
    public Map<String, Object> generate(User actor, String month) {
        String m = parseMonth(month).toString();
        Map<String, Long> centerFees = centerSettingsService.get().getClasses().stream()
                .collect(Collectors.toMap(c -> c.getName().toLowerCase(), CenterSettings.ClassOption::getFee, (a, b) -> a));
        Map<String, Map<String, Long>> policyFees = feePolicyService.feeIndex();
        Set<String> courseFacilities = feePolicyService.courseFacilities();
        List<Payment> created = new ArrayList<>();
        int noFee = 0;
        int byPolicy = 0;
        int skippedCourse = 0;
        for (Student s : scope.students(actor)) {
            if (!"ACTIVE".equals(s.getStatus())) continue;
            if (s.getFacilityName() != null && courseFacilities.contains(s.getFacilityName())) {
                skippedCourse++;
                continue;
            }
            if (paymentRepository.existsByStudentIdAndMonth(s.getId(), m)) continue;
            String key = s.getClassName() == null ? null : s.getClassName().toLowerCase();
            Map<String, Long> facilityFees = s.getFacilityName() == null ? null : policyFees.get(s.getFacilityName());
            Long fee;
            if (key == null) {
                fee = null;
            } else if (facilityFees != null && facilityFees.containsKey(key)) {
                fee = facilityFees.get(key);
                byPolicy++;
            } else {
                fee = centerFees.get(key);
            }
            if (fee == null || fee == 0) noFee++;
            created.add(Payment.builder()
                    .studentId(s.getId()).studentName(s.getFullName()).className(s.getClassName())
                    .facilityName(s.getFacilityName())
                    .month(m).amount(fee == null ? 0 : fee).status("PENDING")
                    .note("Tạo bởi " + actor.getFullName()).build());
        }
        paymentRepository.saveAll(created);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("month", m);
        out.put("created", created.size());
        out.put("withoutFee", noFee);
        out.put("byFacilityPolicy", byPolicy);
        out.put("skippedCourse", skippedCourse);
        return out;
    }

    /**
     * Đăng ký khóa cho học viên ở cơ sở tính học phí theo khóa.
     * Học phí = số khóa × học phí khóa của lớp; đồng phục = phí/bộ, miễn khi đủ số khóa quy định.
     */
    public Payment enroll(User actor, PaymentEnrollRequest req) {
        // Học viên đã có trong danh sách, hoặc học viên mới (chỉ được lưu sau khi mọi kiểm tra đều đạt)
        boolean isNew = req.getStudentId() == null || req.getStudentId().isBlank();
        final Student s;
        if (isNew) {
            PaymentEnrollRequest.NewStudent ns = req.getNewStudent();
            if (ns == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn học viên hoặc nhập thông tin học viên mới");
            }
            if (req.getFacilityName() == null || req.getFacilityName().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn cơ sở");
            }
            // Lớp (U lứa) tự tính từ ngày sinh: U7, U9, U11, U13, U15, U17, U20, U22
            String group = AgeGroup.of(ns.getDateOfBirth(), LocalDate.now());
            if (group == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Ngày sinh không thuộc nhóm tuổi nào (U7 – U22), vui lòng kiểm tra lại");
            }
            s = Student.builder()
                    .fullName(ns.getFullName().trim()).dateOfBirth(ns.getDateOfBirth())
                    .gender(ns.getGender() == null ? "MALE" : ns.getGender())
                    .studyDays(StudentService.normalizeDays(ns.getStudyDays()))
                    .className(group).facilityName(req.getFacilityName().trim())
                    .parentName(ns.getParentName().trim())
                    .parentPhone(ns.getParentPhone() == null || ns.getParentPhone().isBlank() ? null : ns.getParentPhone().trim())
                    .note(ns.getNote() == null || ns.getNote().isBlank() ? null : ns.getNote().trim())
                    .status("ACTIVE").build();
        } else {
            s = studentRepo.findById(req.getStudentId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy học viên"));
        }
        String facility = s.getFacilityName();
        scope.check(actor, facility);
        FeePolicy policy = feePolicyService.find(facility).filter(FeePolicy::isCourseBilling)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Cơ sở " + facility + " chưa áp dụng học phí theo khóa"));

        // Chọn gói khóa: theo tên nếu có, mặc định gói đầu tiên (chính sách cũ = một gói duy nhất)
        List<FeePolicy.CoursePackage> packages = policy.resolvePackages();
        FeePolicy.CoursePackage pack = req.getPackageName() == null || req.getPackageName().isBlank()
                ? (packages.isEmpty() ? null : packages.get(0))
                : packages.stream().filter(x -> x.getName().equalsIgnoreCase(req.getPackageName().trim())).findFirst().orElse(null);
        if (pack == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cơ sở " + facility + " chưa có gói khóa nào hợp lệ");
        }

        // Học phí theo khóa là mức chung của cơ sở (không chia theo lớp)
        Long fee = pack.effectiveFee();
        int n = req.getCourses();
        if (fee == null || fee <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Chưa có học phí cho \"" + pack.getName() + "\" tại " + facility + " – Admin cần nhập trong Chính sách học phí");
        }
        long tuition = fee * n;
        int freeFrom = policy.getUniformFreeFromCourses() == null ? 0 : policy.getUniformFreeFromCourses();
        long uniformFee = policy.getUniformFee() == null ? 0 : policy.getUniformFee();
        // Miễn đồng phục khi đăng ký khóa từ vị trí freeFrom trở đi (VD: khóa thứ 3), hoặc mua từ freeFrom lần trở lên
        boolean uniformFree = freeFrom > 0 && (packages.indexOf(pack) + 1 >= freeFrom || n >= freeFrom);
        // Đồng phục chỉ mua một lần: nếu học viên đã có khoản đồng phục trước đó thì mặc định không tính lại
        // (người dùng vẫn có thể chủ động chọn tính lại bằng includeUniform = true, vd: mất đồng phục).
        boolean wantUniform = req.getIncludeUniform() != null ? req.getIncludeUniform() : (isNew || !hasBoughtUniform(s.getId()));
        long uniform = wantUniform && !uniformFree ? uniformFee : 0;
        int sessions = (pack.getSessions() == null ? 0 : pack.getSessions()) * n;

        String uniformText = uniformFree ? "miễn phí đồng phục" : (uniform > 0 ? "kèm đồng phục" : "không mua đồng phục");
        boolean relearn = !isNew && !"ACTIVE".equals(s.getStatus()); // học viên nghỉ quay lại học
        LocalDate start = req.getStartDate() == null ? LocalDate.now() : req.getStartDate();
        if (isNew) s.setJoinDate(start);
        String extraNote = req.getNote() == null || req.getNote().isBlank() ? "" : " – " + req.getNote().trim();
        // Học viên mới chỉ được lưu vào danh sách cơ sở khi mọi kiểm tra ở trên đã đạt
        Student savedStudent = isNew ? studentRepo.save(s) : s;
        Payment p = Payment.builder()
                .studentId(savedStudent.getId()).studentName(s.getFullName()).className(s.getClassName())
                .facilityName(facility)
                .month(YearMonth.now().toString())
                .packageName(pack.getName()).courseCount(n).sessions(sessions).tuitionAmount(tuition).uniformAmount(uniform)
                .amount(tuition + uniform).status("PENDING")
                .startDate(start)
                .note((relearn ? "Học lại – " : "") + "Đăng ký " + n + " x " + pack.getName() + " (" + sessions + " buổi), " + uniformText + " – tạo bởi " + actor.getFullName() + extraNote)
                .build();
        // Thu tiền ngay khi đăng ký (tiền mặt / chuyển khoản)
        if (req.getPayMethod() != null && !req.getPayMethod().isBlank()) {
            p.setStatus("PAID");
            p.setPaidAt(LocalDate.now());
            p.setMethod(req.getPayMethod());
            p.setConfirmedBy(actor.getFullName());
        }
        if ("TRANSFER".equals(req.getPayMethod()) && req.getTransferRef() != null && !req.getTransferRef().isBlank()) {
            p.setTransferRef(req.getTransferRef().trim());
        }
        try {
            Payment saved = paymentRepository.save(p);
            syncTransaction(saved, actor.getFullName());
            // Đã đăng ký khóa mới → bỏ khoản gia hạn tự tạo còn treo của học viên này
            paymentRepository.findByStudentIdOrderByCreatedAtDesc(savedStudent.getId()).stream()
                    .filter(x -> Boolean.TRUE.equals(x.getAutoRenewal()) && !"PAID".equals(x.getStatus()) && !x.getId().equals(saved.getId()))
                    .forEach(x -> paymentRepository.deleteById(x.getId()));
            if (relearn) { // đăng ký khóa mới thành công → học viên quay lại trạng thái "Đang học"
                s.setStatus("ACTIVE");
                studentRepo.save(s);
            }
            return saved;
        } catch (RuntimeException ex) {
            // Không để lại học viên "mồ côi" nếu đăng ký khóa không thành công
            if (isNew) studentRepo.deleteById(savedStudent.getId());
            throw ex;
        }
    }

    /**
     * Học viên đã học hết số buổi của các khóa đã đóng tiền mà chưa gia hạn → tự tạo một khoản "Quá hạn"
     * (theo khóa gần nhất). Khi quản lý bấm "Đã đóng" (hoặc đăng ký khóa mới) khoản này chuyển Đã đóng / được thay thế,
     * số buổi được cộng thêm nên học viên không còn quá hạn.
     */
    @Scheduled(cron = "0 10 0 * * *")
    public synchronized void syncExpired() {
        Map<String, Student> students = new HashMap<>();
        for (Student s : studentRepo.findAll()) {
            if ("ACTIVE".equals(s.getStatus())) students.put(s.getId(), s);
        }
        for (Map<String, Object> row : progress(students)) {
            if ((Integer) row.get("remaining") > 0) continue;
            String sid = (String) row.get("studentId");
            List<Payment> all = paymentRepository.findByStudentIdOrderByCreatedAtDesc(sid);
            boolean hasOpen = all.stream().anyMatch(x -> x.getCourseCount() != null && !"PAID".equals(x.getStatus()));
            if (hasOpen) continue;
            Payment last = all.stream().filter(x -> x.getCourseCount() != null && "PAID".equals(x.getStatus())).findFirst().orElse(null);
            if (last == null) continue;
            long tuition = last.getTuitionAmount() != null ? last.getTuitionAmount() : last.getAmount();
            Student st = students.get(sid);
            paymentRepository.save(Payment.builder()
                    .studentId(sid).studentName(st.getFullName()).className(st.getClassName())
                    .facilityName(st.getFacilityName()).month(YearMonth.now().toString())
                    .packageName(last.getPackageName()).courseCount(last.getCourseCount()).sessions(last.getSessions())
                    .tuitionAmount(tuition).uniformAmount(0L).amount(tuition)
                    .status("OVERDUE").autoRenewal(true).startDate(LocalDate.now())
                    .note("Hết khóa – chờ gia hạn (hệ thống tự tạo)")
                    .build());
        }
    }

    /**
     * Học viên đang học đã đóng tiền khóa mà sắp hết (còn tối đa {@code threshold} buổi) hoặc đã hết khóa (≤ 0).
     * Sắp xếp theo số buổi còn lại tăng dần (hết khóa trước).
     */
    public List<Map<String, Object>> expiring(User actor, int threshold) {
        syncExpired();
        Map<String, Student> students = new HashMap<>();
        for (Student s : scope.students(actor)) {
            if ("ACTIVE".equals(s.getStatus())) students.put(s.getId(), s);
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> row : progress(students)) {
            if ((Integer) row.get("remaining") <= threshold) out.add(row);
        }
        out.sort(Comparator.comparingInt(r -> (Integer) r.get("remaining")));
        return out;
    }

    /** Tiến độ khóa học của một học viên (rỗng nếu chưa đóng tiền khóa nào). */
    public Map<String, Object> studentProgress(User actor, String studentId) {
        Student s = studentRepo.findById(studentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy học viên"));
        scope.check(actor, s.getFacilityName());
        List<Map<String, Object>> rows = progress(Map.of(s.getId(), s));
        return rows.isEmpty() ? Map.of() : rows.get(0);
    }

    /**
     * Tiến độ khóa học của các học viên đã đóng tiền khóa. Tổng buổi = tổng số buổi các khóa đã đóng tiền;
     * buổi đã học = số buổi có mặt từ ngày bắt đầu khóa đầu tiên đã đóng. Học viên chưa đóng tiền khóa nào bị bỏ qua.
     */
    private List<Map<String, Object>> progress(Map<String, Student> students) {
        Map<String, List<Payment>> byStudent = new HashMap<>();
        for (Payment p : paymentRepository.findAll()) {
            if (p.getCourseCount() == null || !"PAID".equals(p.getStatus()) || !students.containsKey(p.getStudentId())) continue;
            byStudent.computeIfAbsent(p.getStudentId(), k -> new ArrayList<>()).add(p);
        }
        if (byStudent.isEmpty()) return List.of();

        Map<String, LocalDate> firstStart = new HashMap<>();
        LocalDate globalMin = null;
        for (Map.Entry<String, List<Payment>> e : byStudent.entrySet()) {
            LocalDate min = e.getValue().stream().map(PaymentService::courseStart).min(Comparator.naturalOrder()).orElse(LocalDate.now());
            firstStart.put(e.getKey(), min);
            if (globalMin == null || min.isBefore(globalMin)) globalMin = min;
        }

        // Chỉ lấy các trường cần thiết (bản ghi điểm danh có thể kèm ảnh minh chứng rất nặng)
        Query q = new Query(Criteria.where("date").gte(globalMin).and("status").is("PRESENT").and("studentId").in(byStudent.keySet()));
        q.fields().include("studentId").include("date");
        Map<String, List<LocalDate>> attended = new HashMap<>();
        for (Attendance a : mongoTemplate.find(q, Attendance.class)) {
            if (a.getStudentId() != null && a.getDate() != null) {
                attended.computeIfAbsent(a.getStudentId(), k -> new ArrayList<>()).add(a.getDate());
            }
        }

        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, List<Payment>> e : byStudent.entrySet()) {
            Student st = students.get(e.getKey());
            LocalDate start = firstStart.get(e.getKey());
            int total = e.getValue().stream().mapToInt(p -> p.getSessions() == null ? 0 : p.getSessions()).sum();
            int done = (int) attended.getOrDefault(e.getKey(), List.of()).stream().filter(d -> !d.isBefore(start)).count();
            Payment last = e.getValue().stream().max(Comparator.comparing(PaymentService::courseStart)).orElse(null);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("studentId", st.getId());
            row.put("studentName", st.getFullName());
            row.put("className", st.getClassName());
            row.put("facilityName", st.getFacilityName());
            row.put("parentName", st.getParentName());
            row.put("parentPhone", st.getParentPhone());
            row.put("packageName", last == null ? null : last.getPackageName());
            row.put("totalSessions", total);
            row.put("attended", done);
            row.put("remaining", total - done);
            row.put("startDate", start);
            out.add(row);
        }
        return out;
    }

    private static LocalDate courseStart(Payment p) {
        if (p.getStartDate() != null) return p.getStartDate();
        if (p.getPaidAt() != null) return p.getPaidAt();
        if (p.getCreatedAt() != null) return LocalDate.ofInstant(p.getCreatedAt(), ZoneId.systemDefault());
        return LocalDate.now();
    }

    /** Các khoản học phí của một học viên (trong phạm vi của người dùng). */
    public List<Payment> listByStudent(User actor, String studentId) {
        Student s = studentRepo.findById(studentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy học viên"));
        scope.check(actor, s.getFacilityName());
        return paymentRepository.findByStudentIdOrderByCreatedAtDesc(studentId);
    }

    private boolean hasBoughtUniform(String studentId) {
        return paymentRepository.findByStudentIdOrderByCreatedAtDesc(studentId).stream()
                .anyMatch(p -> p.getUniformAmount() != null && p.getUniformAmount() > 0);
    }

    /** Cập nhật trạng thái đóng tiền / số tiền. */
    public Payment update(User actor, String id, String status, String method, String note, Long amount, String transferRef) {
        Payment p = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy khoản học phí"));
        String facility = studentRepo.findById(p.getStudentId()).map(Student::getFacilityName).orElse(p.getFacilityName());
        scope.check(actor, facility);
        if (amount != null) {
            if (amount < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số tiền không được âm");
            p.setAmount(amount);
        }
        if (status != null) {
            if (!STATUSES.contains(status)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái học phí không hợp lệ");
            }
            if (method != null && !method.isBlank() && !METHODS.contains(method)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hình thức thanh toán không hợp lệ");
            }
            p.setStatus(status);
            if ("PAID".equals(status)) {
                if (p.getPaidAt() == null) p.setPaidAt(LocalDate.now());
                p.setMethod(method == null || method.isBlank() ? "CASH" : method);
                p.setConfirmedBy(actor.getFullName());
            } else {
                p.setPaidAt(null);
                p.setMethod(null);
                p.setConfirmedBy(null);
            }
        }
        if (note != null) p.setNote(note.isBlank() ? null : note.trim());
        if (transferRef != null) {
            if (transferRef.length() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mã giao dịch tối đa 100 ký tự");
            p.setTransferRef(transferRef.isBlank() ? null : transferRef.trim());
        }
        Payment saved = paymentRepository.save(p);
        syncTransaction(saved, actor.getFullName());
        return saved;
    }

    /** Học phí đã thu → có khoản THU trong sổ thu chi; chưa thu → không có. */
    public void syncTransaction(Payment p, String by) {
        if ("PAID".equals(p.getStatus()) && p.getAmount() > 0) {
            YearMonth ym = YearMonth.parse(p.getMonth());
            String what = p.getCourseCount() != null
                    ? "Học phí " + p.getCourseCount() + " khóa (" + String.format("%02d/%d", ym.getMonthValue(), ym.getYear()) + ")"
                    : "Học phí tháng " + String.format("%02d/%d", ym.getMonthValue(), ym.getYear());
            transactionService.upsertForRef("PAYMENT", p.getId(), "INCOME", "TUITION", p.getAmount(), p.getPaidAt(),
                    what + " – " + p.getStudentName()
                            + (p.getClassName() != null ? " (" + p.getClassName() + ")" : ""),
                    p.getMethod(), by);
        } else {
            transactionService.removeForRef("PAYMENT", p.getId());
        }
    }

    public void delete(User actor, String id) {
        Payment p = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy khoản học phí"));
        scope.check(actor, studentRepo.findById(p.getStudentId()).map(Student::getFacilityName).orElse(p.getFacilityName()));
        proofFileRepository.deleteByPaymentId(id);
        paymentRepository.deleteById(id);
        transactionService.removeForRef("PAYMENT", id);
    }

    // ===== Ảnh chuyển khoản / biên lai (Admin + Quản lý trong phạm vi cơ sở) =====

    private static final long MAX_PROOF_BYTES = 5L * 1024 * 1024;
    private static final int MAX_PROOFS = 5;

    public Payment addProof(User actor, String id, MultipartFile file) {
        Payment p = findScoped(actor, id);
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chưa chọn ảnh");
        }
        if (file.getSize() > MAX_PROOF_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mỗi ảnh tối đa 5MB");
        }
        List<Payment.ProofFile> files = p.getProofFiles() == null ? new ArrayList<>() : new ArrayList<>(p.getProofFiles());
        if (files.size() >= MAX_PROOFS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tối đa " + MAX_PROOFS + " ảnh cho mỗi khoản học phí");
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
        PaymentProofFile saved = proofFileRepository.save(PaymentProofFile.builder()
                .paymentId(p.getId()).name(safeName(file.getOriginalFilename())).contentType(type)
                .size(data.length).data(data).build());
        files.add(new Payment.ProofFile(saved.getId(), saved.getName(), type, data.length, Instant.now()));
        p.setProofFiles(files);
        return paymentRepository.save(p);
    }

    public PaymentProofFile getProof(User actor, String id, String fileId) {
        findScoped(actor, id);
        return proofFileRepository.findById(fileId)
                .filter(f -> id.equals(f.getPaymentId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh chuyển khoản"));
    }

    public Payment removeProof(User actor, String id, String fileId) {
        Payment p = findScoped(actor, id);
        List<Payment.ProofFile> files = p.getProofFiles() == null ? new ArrayList<>() : new ArrayList<>(p.getProofFiles());
        if (!files.removeIf(f -> fileId.equals(f.getId()))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh chuyển khoản");
        }
        proofFileRepository.findById(fileId).filter(f -> id.equals(f.getPaymentId())).ifPresent(proofFileRepository::delete);
        p.setProofFiles(files);
        return paymentRepository.save(p);
    }

    private Payment findScoped(User actor, String id) {
        Payment p = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy khoản học phí"));
        scope.check(actor, studentRepo.findById(p.getStudentId()).map(Student::getFacilityName).orElse(p.getFacilityName()));
        return p;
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
        if (original == null || original.isBlank()) return "chuyen-khoan";
        String n = original.replace('\\', '/');
        n = n.substring(n.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}<>\"]", "").trim();
        if (n.isEmpty()) return "chuyen-khoan";
        return n.length() > 100 ? n.substring(n.length() - 100) : n;
    }

    private static YearMonth parseMonth(String month) {
        if (month == null || month.isBlank()) return YearMonth.now();
        try {
            return YearMonth.parse(month);
        } catch (DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tháng không hợp lệ (yyyy-MM)");
        }
    }
}
