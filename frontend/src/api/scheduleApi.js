import axiosClient from './axiosClient';

/** Thứ trong tuần theo thứ tự hiển thị */
export const DAYS = [
  { key: 'MONDAY', short: 'T2', label: 'Thứ 2' },
  { key: 'TUESDAY', short: 'T3', label: 'Thứ 3' },
  { key: 'WEDNESDAY', short: 'T4', label: 'Thứ 4' },
  { key: 'THURSDAY', short: 'T5', label: 'Thứ 5' },
  { key: 'FRIDAY', short: 'T6', label: 'Thứ 6' },
  { key: 'SATURDAY', short: 'T7', label: 'Thứ 7' },
  { key: 'SUNDAY', short: 'CN', label: 'Chủ nhật' },
];
export const DAY_INDEX = Object.fromEntries(DAYS.map((d, i) => [d.key, i]));
export const DAY_SHORT = Object.fromEntries(DAYS.map((d) => [d.key, d.short]));

/** Thứ của hôm nay theo mã của backend */
export const todayKey = () => DAYS[(new Date().getDay() + 6) % 7].key;

export const COACH_NOTES = ['Học việc', 'Thử việc'];

const scheduleApi = {
  list: async (params = {}) => (await axiosClient.get('/schedules', { params })).data,
  create: async (payload) => (await axiosClient.post('/schedules', payload)).data,
  update: async (id, payload) => (await axiosClient.put(`/schedules/${id}`, payload)).data,
  remove: async (id) => axiosClient.delete(`/schedules/${id}`),
};

/** So khớp họ tên: bỏ dấu, viết thường */
export const normalizeName = (s = '') =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim().replace(/\s+/g, ' ');

/**
 * Tìm HLV bị trùng giờ: cùng thứ, khung giờ giao nhau.
 * Trả về Map<shiftId, Set<tên chuẩn hóa>> các HLV bị trùng trong ca đó.
 */
export function findConflicts(shifts) {
  const result = new Map();
  for (let i = 0; i < shifts.length; i += 1) {
    for (let j = i + 1; j < shifts.length; j += 1) {
      const a = shifts[i];
      const b = shifts[j];
      if (a.dayOfWeek !== b.dayOfWeek) continue;
      if (!(a.startTime < b.endTime && b.startTime < a.endTime)) continue;
      const namesB = new Set(b.coaches.map((c) => normalizeName(c.name)));
      a.coaches.forEach((c) => {
        const n = normalizeName(c.name);
        if (namesB.has(n)) {
          if (!result.has(a.id)) result.set(a.id, new Map());
          if (!result.has(b.id)) result.set(b.id, new Map());
          result.get(a.id).set(n, b);
          result.get(b.id).set(n, a);
        }
      });
    }
  }
  return result;
}

/**
 * Phát hiện trùng lịch cho cả HLV và quản lý sân.
 * - HLV: cùng thứ, giờ giao nhau, cùng tên HLV (kể cả cùng sân).
 * - Quản lý sân: cùng thứ, giờ giao nhau, cùng một người quản lý nhưng ở 2 sân khác nhau.
 * managerOf(shift) trả về tên quản lý của sân của ca đó.
 * Trả về Map<shiftId, { coaches: Map<tênChuẩnHóa, ca trùng>, manager: ca trùng | null }>
 */
export function findScheduleConflicts(shifts, managerOf = () => '') {
  const result = new Map();
  const entry = (id) => {
    if (!result.has(id)) result.set(id, { coaches: new Map(), manager: null });
    return result.get(id);
  };
  for (let i = 0; i < shifts.length; i += 1) {
    for (let j = i + 1; j < shifts.length; j += 1) {
      const a = shifts[i];
      const b = shifts[j];
      if (a.dayOfWeek !== b.dayOfWeek) continue;
      if (!(a.startTime < b.endTime && b.startTime < a.endTime)) continue;

      const namesB = new Set(b.coaches.map((c) => normalizeName(c.name)));
      a.coaches.forEach((c) => {
        const n = normalizeName(c.name);
        if (namesB.has(n)) {
          entry(a.id).coaches.set(n, b);
          entry(b.id).coaches.set(n, a);
        }
      });

      const ma = normalizeName(managerOf(a));
      const mb = normalizeName(managerOf(b));
      if (ma && ma === mb && a.facilityName !== b.facilityName) {
        entry(a.id).manager = b;
        entry(b.id).manager = a;
      }
    }
  }
  return result;
}

export default scheduleApi;
