package com.fireball.academy.service;

import com.fireball.academy.model.Attendance;
import com.fireball.academy.model.StaffAttendance;
import com.fireball.academy.repository.AttendanceRepository;
import com.fireball.academy.repository.StaffAttendanceRepository;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Tổng quan điểm danh cho Admin: học viên, HLV, quản lý — theo ngày / tháng / quý, theo từng cơ sở.
 */
@Service
@RequiredArgsConstructor
public class AttendanceOverviewService {

    private final AttendanceRepository attendanceRepository;
    private final StaffAttendanceRepository staffAttendanceRepository;

    /** Số lượt theo trạng thái. */
    @Getter
    public static class Tally {
        private int present;
        private int late;
        private int absent;
        private int excused;

        void add(String status) {
            if ("PRESENT".equals(status)) present++;
            else if ("LATE".equals(status)) late++;
            else if ("ABSENT".equals(status)) absent++;
            else if ("EXCUSED".equals(status)) excused++;
        }

        public int getTotal() { return present + late + absent + excused; }

        /** Có mặt (kể cả đi trễ) */
        public int getAttended() { return present + late; }

        /** Tỉ lệ có mặt, 0–100 (làm tròn 1 chữ số); null nếu chưa có dữ liệu */
        public Double getRate() {
            return getTotal() == 0 ? null : Math.round(getAttended() * 1000.0 / getTotal()) / 10.0;
        }
    }

    private static class Acc {
        final Tally student = new Tally();
        final Tally coach = new Tally();
        final Tally manager = new Tally();
    }

    public record FacilityRow(String facilityName, Tally student, Tally coach, Tally manager) {}

    public record PersonRow(String kind, String name, String facilityName, Tally tally) {}

    public record Point(String label, LocalDate date, Tally student, Tally coach, Tally manager) {}

    public record ClassRow(String facilityName, String className, Tally tally) {}

    public record Overview(String period, LocalDate from, LocalDate to, String facilityName,
                           Tally student, Tally coach, Tally manager,
                           List<FacilityRow> facilities, List<Point> series, List<PersonRow> people,
                           List<ClassRow> classes) {}

    /** Một mốc trên biểu đồ xu hướng (tháng / quý / năm). */
    public record TrendPoint(String label, Tally student, Tally coach, Tally manager) {}

    public record Trend(int year, List<TrendPoint> months, List<TrendPoint> quarters, List<TrendPoint> years) {}

    public Overview overview(String period, LocalDate anchor, String facilityName) {
        LocalDate a = anchor == null ? LocalDate.now() : anchor;
        LocalDate from;
        LocalDate to;
        switch (period == null ? "" : period) {
            case "DAY" -> { from = a; to = a; }
            case "YEAR" -> { from = LocalDate.of(a.getYear(), 1, 1); to = LocalDate.of(a.getYear(), 12, 31); }
            case "MONTH" -> { from = a.withDayOfMonth(1); to = a.withDayOfMonth(a.lengthOfMonth()); }
            case "QUARTER" -> {
                int firstMonth = ((a.getMonthValue() - 1) / 3) * 3 + 1;
                from = LocalDate.of(a.getYear(), firstMonth, 1);
                to = from.plusMonths(3).minusDays(1);
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kỳ tổng hợp phải là DAY, MONTH, QUARTER hoặc YEAR");
        }
        boolean onlyFacility = facilityName != null && !facilityName.isBlank();

        List<Attendance> students = attendanceRepository.findByDateGreaterThanEqualAndDateLessThanEqual(from, to).stream()
                .filter(x -> !onlyFacility || facilityName.equals(x.getFacilityName())).toList();
        List<StaffAttendance> staff = staffAttendanceRepository.findByDateGreaterThanEqualAndDateLessThanEqual(from, to).stream()
                .filter(x -> !onlyFacility || facilityName.equals(x.getFacilityName())).toList();

        Acc total = new Acc();
        Map<String, Acc> byFacility = new LinkedHashMap<>();
        Map<String, Acc> bySeries = new LinkedHashMap<>();
        Map<String, LocalDate> seriesDate = new LinkedHashMap<>();
        Map<String, PersonRow> people = new LinkedHashMap<>();
        Map<String, ClassRow> classes = new LinkedHashMap<>();

        for (Attendance x : students) {
            String f = x.getFacilityName() == null ? "(Chưa xếp cơ sở)" : x.getFacilityName();
            total.student.add(x.getStatus());
            byFacility.computeIfAbsent(f, k -> new Acc()).student.add(x.getStatus());
            bucket(period, x.getDate(), bySeries, seriesDate).student.add(x.getStatus());
            String cn = x.getClassName() == null ? "(Chưa có lớp)" : x.getClassName();
            classes.computeIfAbsent(f + "|" + cn, k -> new ClassRow(f, cn, new Tally())).tally().add(x.getStatus());
        }
        for (StaffAttendance x : staff) {
            boolean coach = "COACH".equals(x.getKind());
            Tally all = coach ? total.coach : total.manager;
            all.add(x.getStatus());
            Acc fac = byFacility.computeIfAbsent(x.getFacilityName(), k -> new Acc());
            (coach ? fac.coach : fac.manager).add(x.getStatus());
            Acc b = bucket(period, x.getDate(), bySeries, seriesDate);
            (coach ? b.coach : b.manager).add(x.getStatus());
            people.computeIfAbsent(x.getKind() + "|" + x.getFacilityName() + "|" + x.getStaffKey(),
                    k -> new PersonRow(x.getKind(), x.getStaffName(), x.getFacilityName(), new Tally())).tally().add(x.getStatus());
        }

        List<FacilityRow> facilities = byFacility.entrySet().stream()
                .map(e -> new FacilityRow(e.getKey(), e.getValue().student, e.getValue().coach, e.getValue().manager))
                .sorted(Comparator.comparing(FacilityRow::facilityName, String.CASE_INSENSITIVE_ORDER)).toList();

        List<Point> series = new ArrayList<>();
        bySeries.entrySet().stream()
                .sorted(Comparator.comparing(e -> seriesDate.get(e.getKey())))
                .forEach(e -> series.add(new Point(e.getKey(), seriesDate.get(e.getKey()),
                        e.getValue().student, e.getValue().coach, e.getValue().manager)));

        List<PersonRow> peopleRows = people.values().stream()
                .sorted(Comparator.<PersonRow>comparingInt(p -> -(p.tally().getAbsent() + p.tally().getExcused() + p.tally().getLate()))
                        .thenComparing(PersonRow::name, String.CASE_INSENSITIVE_ORDER)).toList();

        return new Overview(period, from, to, onlyFacility ? facilityName : null,
                total.student, total.coach, total.manager, facilities, "DAY".equals(period) ? List.of() : series, peopleRows,
                classes.values().stream()
                        .sorted(Comparator.comparing(ClassRow::facilityName, String.CASE_INSENSITIVE_ORDER)
                                .thenComparing(ClassRow::className, String.CASE_INSENSITIVE_ORDER)).toList());
    }

    /** DAY: không chia; MONTH: theo ngày; QUARTER: theo tháng. */
    private Acc bucket(String period, LocalDate d, Map<String, Acc> map, Map<String, LocalDate> dates) {
        String label;
        LocalDate key;
        if ("QUARTER".equals(period) || "YEAR".equals(period)) {
            YearMonth ym = YearMonth.from(d);
            label = "Th" + ym.getMonthValue() + "/" + ym.getYear();
            key = ym.atDay(1);
        } else {
            label = String.format("%02d/%02d", d.getDayOfMonth(), d.getMonthValue());
            key = d;
        }
        dates.putIfAbsent(label, key);
        return map.computeIfAbsent(label, k -> new Acc());
    }

    /**
     * Xu hướng % điểm danh: 12 tháng và 4 quý của năm chứa {@code anchor}, cùng 5 năm gần nhất.
     */
    public Trend trend(LocalDate anchor, String facilityName) {
        LocalDate a = anchor == null ? LocalDate.now() : anchor;
        int year = a.getYear();
        boolean only = facilityName != null && !facilityName.isBlank();
        LocalDate from = LocalDate.of(year - 4, 1, 1);
        LocalDate to = LocalDate.of(year, 12, 31);

        Acc[] months = newAccs(12);
        Acc[] quarters = newAccs(4);
        Acc[] years = newAccs(5);

        for (Attendance x : attendanceRepository.findByDateGreaterThanEqualAndDateLessThanEqual(from, to)) {
            if (only && !facilityName.equals(x.getFacilityName())) continue;
            spread(x.getDate(), year, months, quarters, years, (Acc a1) -> a1.student, x.getStatus());
        }
        for (StaffAttendance x : staffAttendanceRepository.findByDateGreaterThanEqualAndDateLessThanEqual(from, to)) {
            if (only && !facilityName.equals(x.getFacilityName())) continue;
            java.util.function.Function<Acc, Tally> pick = "COACH".equals(x.getKind()) ? (Acc a1) -> a1.coach : (Acc a1) -> a1.manager;
            spread(x.getDate(), year, months, quarters, years, pick, x.getStatus());
        }

        List<TrendPoint> m = new ArrayList<>();
        for (int i = 0; i < 12; i++) m.add(new TrendPoint("Th" + (i + 1), months[i].student, months[i].coach, months[i].manager));
        List<TrendPoint> q = new ArrayList<>();
        for (int i = 0; i < 4; i++) q.add(new TrendPoint("Quý " + (i + 1), quarters[i].student, quarters[i].coach, quarters[i].manager));
        List<TrendPoint> y = new ArrayList<>();
        for (int i = 0; i < 5; i++) y.add(new TrendPoint(String.valueOf(year - 4 + i), years[i].student, years[i].coach, years[i].manager));
        return new Trend(year, m, q, y);
    }

    private static Acc[] newAccs(int n) {
        Acc[] arr = new Acc[n];
        for (int i = 0; i < n; i++) arr[i] = new Acc();
        return arr;
    }

    private static void spread(LocalDate d, int year, Acc[] months, Acc[] quarters, Acc[] years,
                               java.util.function.Function<Acc, Tally> pick, String status) {
        pick.apply(years[d.getYear() - (year - 4)]).add(status);
        if (d.getYear() == year) {
            pick.apply(months[d.getMonthValue() - 1]).add(status);
            pick.apply(quarters[(d.getMonthValue() - 1) / 3]).add(status);
        }
    }
}
