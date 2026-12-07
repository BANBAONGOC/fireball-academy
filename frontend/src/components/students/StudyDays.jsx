import React from 'react';

export const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
export const DAY_LABEL = { MON: 'Thứ 2', TUE: 'Thứ 3', WED: 'Thứ 4', THU: 'Thứ 5', FRI: 'Thứ 6', SAT: 'Thứ 7', SUN: 'Chủ nhật' };
const DAY_SHORT = { MON: 'T2', TUE: 'T3', WED: 'T4', THU: 'T5', FRI: 'T6', SAT: 'T7', SUN: 'CN' };

/** "Thứ 7", "Chủ nhật", "Thứ 7 + Chủ nhật" hoặc '' nếu chưa chọn. */
export function studyDaysText(days) {
  return (days || []).map((d) => DAY_LABEL[d]).filter(Boolean).join(' + ');
}

/** Chọn ngày học: Thứ 7 / Chủ nhật / cả hai (tick một hoặc cả hai ô). */
export function StudyDaysPicker({ value = [], onChange }) {
  const toggle = (d) => {
    const next = value.includes(d) ? value.filter((x) => x !== d) : [...value, d];
    onChange(DAYS.filter((x) => next.includes(x)));
  };
  return (
    <div className="flex flex-wrap gap-2">
      {DAYS.map((d) => (
        <button
          key={d}
          type="button"
          onClick={() => toggle(d)}
          className={`rounded-lg border px-3 py-2 text-sm font-medium ${value.includes(d) ? 'border-fireball-500 bg-orange-50 text-fireball-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
        >
          {DAY_LABEL[d]}
        </button>
      ))}
    </div>
  );
}

/** Nhãn ngày học nhỏ gọn để hiển thị trong danh sách. */
export function StudyDaysBadges({ days }) {
  if (!days || days.length === 0) return <span className="text-xs text-slate-400">Chưa chọn</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {days.map((d) => (
        <span key={d} className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700">{DAY_SHORT[d]}</span>
      ))}
    </div>
  );
}
