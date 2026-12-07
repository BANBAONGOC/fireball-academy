import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { DAYS, COACH_NOTES } from '../../api/scheduleApi';

const inputCls = (err) =>
  `w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100 ${
    err ? 'border-red-400' : 'border-slate-200'
  }`;

function Field({ label, error, children, full }) {
  return (
    <label className={`block ${full ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}

/**
 * Form ca dạy. facilities: danh sách cơ sở; coachNames: gợi ý tên HLV (tài khoản + tên đã có trong lịch).
 */
export default function ShiftFormModal({ open, initial, defaults, facilities, coachNames, saving, onSubmit, onClose }) {
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      initial
        ? {
            facilityName: initial.facilityName,
            dayOfWeek: initial.dayOfWeek,
            startTime: initial.startTime,
            endTime: initial.endTime,
            coaches: initial.coaches.map((c) => ({ name: c.name, note: c.note || '' })),
            note: initial.note || '',
          }
        : {
            facilityName: defaults?.facilityName || facilities[0]?.name || '',
            dayOfWeek: defaults?.dayOfWeek || 'SATURDAY',
            startTime: '17:30',
            endTime: '19:00',
            coaches: [{ name: '', note: '' }],
            note: '',
          }
    );
  }, [open, initial, defaults, facilities]);

  if (!open || !form) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setCoach = (i, k) => (e) =>
    setForm((f) => ({ ...f, coaches: f.coaches.map((c, j) => (j === i ? { ...c, [k]: e.target.value } : c)) }));
  const addCoach = () => setForm((f) => ({ ...f, coaches: [...f.coaches, { name: '', note: '' }] }));
  const removeCoach = (i) => setForm((f) => ({ ...f, coaches: f.coaches.filter((_, j) => j !== i) }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const coaches = form.coaches.map((c) => ({ name: c.name.trim(), note: c.note.trim() })).filter((c) => c.name);
    const errs = {};
    if (!form.facilityName) errs.facilityName = 'Vui lòng chọn sân tập';
    if (!form.startTime) errs.startTime = 'Vui lòng nhập giờ bắt đầu';
    if (!form.endTime) errs.endTime = 'Vui lòng nhập giờ kết thúc';
    else if (form.startTime && form.endTime <= form.startTime) errs.endTime = 'Giờ kết thúc phải sau giờ bắt đầu';
    if (coaches.length === 0) errs.coaches = 'Vui lòng thêm ít nhất 1 HLV';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSubmit({ ...form, coaches, note: form.note.trim() });
  };

  const facilityOptions = facilities.map((f) => f.name);
  if (form.facilityName && !facilityOptions.includes(form.facilityName)) facilityOptions.unshift(form.facilityName);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={handleSubmit} className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{initial ? 'Sửa ca dạy' : 'Thêm ca dạy'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          <Field label="Sân tập *" error={errors.facilityName} full>
            {facilityOptions.length === 0 ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">Chưa có cơ sở nào. Hãy thêm ở mục Cơ sở tập luyện.</p>
            ) : (
              <select className={inputCls(errors.facilityName)} value={form.facilityName} onChange={set('facilityName')}>
                {facilityOptions.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            )}
          </Field>
          <Field label="Thứ *" full>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d) => (
                <button
                  type="button"
                  key={d.key}
                  onClick={() => setForm((f) => ({ ...f, dayOfWeek: d.key }))}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                    form.dayOfWeek === d.key ? 'border-fireball-500 bg-fireball-500 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {d.short}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Bắt đầu *" error={errors.startTime}>
            <input type="time" className={inputCls(errors.startTime)} value={form.startTime} onChange={set('startTime')} />
          </Field>
          <Field label="Kết thúc *" error={errors.endTime}>
            <input type="time" className={inputCls(errors.endTime)} value={form.endTime} onChange={set('endTime')} />
          </Field>

          <div className="sm:col-span-2">
            <span className="mb-1 block text-sm font-medium text-slate-700">Huấn luyện viên *</span>
            <datalist id="coach-name-list">
              {coachNames.map((n) => <option key={n} value={n} />)}
            </datalist>
            <datalist id="coach-note-list">
              {COACH_NOTES.map((n) => <option key={n} value={n} />)}
            </datalist>
            <div className="space-y-2">
              {form.coaches.map((c, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    list="coach-name-list"
                    className={inputCls()}
                    value={c.name}
                    onChange={setCoach(i, 'name')}
                    placeholder={`HLV ${i + 1} – gõ để chọn hoặc nhập tên`}
                  />
                  <input
                    list="coach-note-list"
                    className="w-36 shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500"
                    value={c.note}
                    onChange={setCoach(i, 'note')}
                    placeholder="Học việc..."
                  />
                  <button
                    type="button"
                    onClick={() => removeCoach(i)}
                    disabled={form.coaches.length === 1}
                    className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                    title="Bỏ HLV này"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            {errors.coaches && <span className="mt-1 block text-xs text-red-600">{errors.coaches}</span>}
            <button type="button" onClick={addCoach} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-fireball-600 hover:text-fireball-700">
              <Plus className="h-4 w-4" /> Thêm HLV
            </button>
          </div>

          <Field label="Ghi chú" full>
            <textarea rows={2} maxLength={500} className={inputCls()} value={form.note} onChange={set('note')} />
          </Field>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Hủy
          </button>
          <button type="submit" disabled={saving || facilityOptions.length === 0} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
            {saving ? 'Đang lưu...' : initial ? 'Lưu thay đổi' : 'Thêm ca'}
          </button>
        </div>
      </form>
    </div>
  );
}
