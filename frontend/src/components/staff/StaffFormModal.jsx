import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import StaffPhotoField from './StaffPhotoField.jsx';
import { EMPLOYMENT_TYPE, STAFF_POSITION, STAFF_STATUS } from '../../api/staffApi';

const inputCls = (err) =>
  `w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100 disabled:bg-slate-50 ${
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

const EMPTY = {
  fullName: '', position: 'COACH', employmentType: 'OFFICIAL', phone: '', email: '',
  dateOfBirth: '', startDate: '', status: 'WORKING', note: '', payType: 'PER_SHIFT', payRate: '',
};

/** positions: các vị trí người đang đăng nhập được phép gán; defaults: điền sẵn khi thêm mới */
export default function StaffFormModal({ open, initial, defaults, positions, canSeePay, saving, onSubmit, onClose, onPhotoChanged }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      initial
        ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, initial[k] ?? '']))
        : { ...EMPTY, position: positions[positions.length - 1], ...defaults }
    );
  }, [open, initial, defaults, positions]);

  if (!open) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.fullName.trim()) errs.fullName = 'Vui lòng nhập họ tên';
    if (form.phone.trim() && !/^0\d{9}$/.test(form.phone.trim())) errs.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0';
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) errs.email = 'Email không hợp lệ';
    if (form.dateOfBirth && new Date(form.dateOfBirth) >= new Date()) errs.dateOfBirth = 'Ngày sinh không hợp lệ';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const t = (v) => (typeof v === 'string' ? v.trim() : v);
    const payload = {
      ...Object.fromEntries(Object.entries(form).map(([k, v]) => [k, t(v)])),
      dateOfBirth: form.dateOfBirth || null,
      startDate: form.startDate || null,
    };
    if (canSeePay) {
      const rate = Number(String(form.payRate).replace(/[.,\s]/g, ''));
      payload.payRate = form.payRate === '' || !Number.isFinite(rate) ? null : rate;
    } else {
      delete payload.payType;
      delete payload.payRate;
    }
    onSubmit(payload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={handleSubmit} className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{initial ? 'Sửa hồ sơ nhân sự' : 'Thêm nhân sự'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>

        <div className="grid grid-cols-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          {initial ? (
            <StaffPhotoField key={initial.id} staff={initial} onChanged={onPhotoChanged} />
          ) : (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 sm:col-span-2">Lưu hồ sơ trước, sau đó mở lại để thêm ảnh đại diện.</p>
          )}
          <Field label="Họ và tên *" error={errors.fullName} full>
            <input className={inputCls(errors.fullName)} value={form.fullName} onChange={set('fullName')} maxLength={100} placeholder="Ghi đúng như trên lịch dạy" />
          </Field>
          <Field label="Vị trí *">
            <select className={inputCls()} value={form.position} onChange={set('position')} disabled={positions.length === 1}>
              {Object.entries(STAFF_POSITION).filter(([k]) => positions.includes(k) || k === form.position).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field label="Hình thức">
            <select className={inputCls()} value={form.employmentType} onChange={set('employmentType')}>
              {Object.entries(EMPLOYMENT_TYPE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field label="Số điện thoại" error={errors.phone}>
            <input className={inputCls(errors.phone)} value={form.phone} onChange={set('phone')} placeholder="09xxxxxxxx" inputMode="numeric" />
          </Field>
          <Field label="Email" error={errors.email}>
            <input className={inputCls(errors.email)} value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Ngày sinh" error={errors.dateOfBirth}>
            <input type="date" className={inputCls(errors.dateOfBirth)} value={form.dateOfBirth} onChange={set('dateOfBirth')} />
          </Field>
          <Field label="Ngày bắt đầu làm việc">
            <input type="date" className={inputCls()} value={form.startDate} onChange={set('startDate')} />
          </Field>
          <Field label="Trạng thái">
            <select className={inputCls()} value={form.status} onChange={set('status')}>
              {Object.entries(STAFF_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          {canSeePay && (
            <>
              <Field label="Cách tính lương">
                <select className={inputCls()} value={form.payType} onChange={set('payType')}>
                  <option value="PER_SHIFT">Theo ca dạy</option>
                  <option value="MONTHLY">Cố định theo tháng</option>
                </select>
              </Field>
              <Field label={form.payType === 'MONTHLY' ? 'Lương tháng (VNĐ)' : 'Tiền / ca (VNĐ)'}>
                <input className={inputCls()} value={form.payRate} onChange={set('payRate')} inputMode="numeric" placeholder="VD: 200000" />
              </Field>
            </>
          )}
          <Field label="Ghi chú" full>
            <textarea rows={2} maxLength={500} className={inputCls()} value={form.note} onChange={set('note')} placeholder="Bằng cấp, chuyên môn, ghi chú khác..." />
          </Field>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
            {saving ? 'Đang lưu...' : initial ? 'Lưu thay đổi' : 'Thêm nhân sự'}
          </button>
        </div>
      </form>
    </div>
  );
}
