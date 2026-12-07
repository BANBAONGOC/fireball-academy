package com.fireball.academy.service;

import java.time.LocalDate;
import java.time.Period;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Nhóm tuổi (U lứa) của học viên, tính theo ngày sinh: U7, U9, U11, U13, U15, U17, U20, U22.
 * Học viên từ 0 đến 7 tuổi là U7; quá 7 tuổi chuyển sang U9; quá 9 tuổi chuyển sang U11; ... (tính theo tuổi tròn tại ngày xét).
 * Trên 22 tuổi không thuộc nhóm nào.
 */
public final class AgeGroup {

    /** Tuổi tối đa của từng nhóm, từ nhỏ đến lớn */
    public static final List<Integer> MAX_AGES = List.of(7, 9, 11, 13, 15, 17, 20, 22);

    private static final Pattern NAME = Pattern.compile("U(\\d+)");

    private AgeGroup() {
    }

    /** Tên nhóm (VD "U9") của người sinh ngày {@code birth} vào ngày {@code today}; null nếu ngoài các nhóm. */
    public static String of(LocalDate birth, LocalDate today) {
        if (birth == null || birth.isAfter(today)) return null;
        int age = Period.between(birth, today).getYears();
        for (int max : MAX_AGES) {
            if (age <= max) return "U" + max;
        }
        return null;
    }

    /** Có phải tên một nhóm U của hệ thống này (U7, U9, ..., U22) không. */
    public static boolean isGroup(String name) {
        if (name == null) return false;
        var m = NAME.matcher(name.trim());
        return m.matches() && MAX_AGES.contains(Integer.parseInt(m.group(1)));
    }

    /** Mô tả độ tuổi của nhóm, VD "8 – 9 tuổi" */
    public static String describe(int max) {
        int idx = MAX_AGES.indexOf(max);
        if (idx < 0) return null;
        if (idx == 0) return "Đến " + max + " tuổi";
        return (MAX_AGES.get(idx - 1) + 1) + " – " + max + " tuổi";
    }
}
