/**
 * Nhóm tuổi (U lứa) theo ngày sinh – khớp với backend (AgeGroup.java):
 * U7 (đến 7 tuổi), U9 (8–9), U11 (10–11), U13 (12–13), U15 (14–15), U17 (16–17), U20 (18–20), U22 (21–22).
 * Học viên quá nhóm nào sẽ tự chuyển sang nhóm kế tiếp khi tuổi tròn thay đổi.
 */
export const U_MAX_AGES = [7, 9, 11, 13, 15, 17, 20, 22];

/** Tuổi tròn tại ngày `today` của người sinh `birth` (chuỗi yyyy-MM-dd); null nếu ngày không hợp lệ. */
export function ageOf(birth, today = new Date()) {
  if (!birth) return null;
  const [y, m, d] = birth.split('-').map(Number);
  if (!y || !m || !d) return null;
  const born = new Date(y, m - 1, d);
  if (Number.isNaN(born.getTime()) || born > today) return null;
  let age = today.getFullYear() - y;
  if (today.getMonth() < m - 1 || (today.getMonth() === m - 1 && today.getDate() < d)) age -= 1;
  return age;
}

/** { name: 'U9', age: 8 } hoặc { name: null, age } nếu quá 22 tuổi; null nếu chưa có ngày sinh hợp lệ. */
export function uGroupOf(birth, today = new Date()) {
  const age = ageOf(birth, today);
  if (age === null) return null;
  const max = U_MAX_AGES.find((x) => age <= x);
  return { name: max ? `U${max}` : null, age };
}
