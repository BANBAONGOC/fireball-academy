import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { STUDENT_STATUS } from '../../api/studentApi';
import { useClassOptions } from '../../api/settingsApi';
import { useFacilityNames } from '../../api/facilityApi';
import { useScope } from '../../api/authApi';
import { StudyDaysPicker } from './StudyDays.jsx';
import StudentPhotoField from './StudentPhotoField.jsx';

const EMPTY = {
  fullName: '',
  dateOfBirth: '',
  gender: 'MALE',
  className: '',
  facilityName: '',
  parentName: '',
  parentPhone: '',
  joinDate: new Date().toISOString().slice(0, 10),
  status: 'ACTIVE',
  note: '',
  studyDays: [],
};

function validate(f) {
  const e = {};
  if (!f.fullName.trim()) e.fullName = 'Vui lòng nhập họ tên';
  if (!f.dateOfBirth) e.dateOfBirth = 'Vui lòng chọn ngày sinh';
  else if (new Date(f.dateOfBirth) > new Date()) e.dateOfBirth = 'Ngày sinh không hợp lệ';
  if (!f.className) e.className = 'Vui lòng chọn lớp';
  if (!f.parentName.trim()) e.parentName = 'Vui lòng nhập tên phụ huynh';
  if (!/^0\d{9}$/.test(f.parentPhone.trim())) e.parentPhone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0';
  if (!f.joinDate) e.joinDate = 'Vui lòng chọn ngày nhập học';
  return e;
}

function Field({ label, error, children, full }) {
  return (
    <label className={`block ${full ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}

const inputCls = (err) =>
  `w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100 ${
    err ? 'border-red-400' : 'border-slate-200'
  }`;

export default function StudentFormModal({ open, initial, saving, onSubmit, onRelearn, onClose }) {
  const classes = useClassOptions();
  const allFacilities = useFacilityNames();
  const scope = useScope();
  const facilityNames = scope && !scope.all ? scope.facilities : allFacilities;
  const mustPickFacility = scope && !scope.all;
  const classNames = classes.map((c) => c.name);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [photo, setPhoto] = useState(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(initial ? { ...EMPTY, ...initial } : { ...EMPTY, className: classNames[0] || '', facilityName: facilityNames.length === 1 ? facilityNames[0] : '' });
      setErrors({});
      setPhoto(null);
      setPhotoRemoved(false);
    }
  }, [open, initial]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = validate(form);
    if (mustPickFacility && !form.facilityName) errs.facilityName = 'Vui lòng chọn cơ sở';
    setErrors(errs);
    if (Object.keys(errs).length === 0) {
      const { id, ...payload } = form;
      onSubmit({ ...payload, fullName: payload.fullName.trim(), parentPhone: payload.parentPhone.trim() }, { photo, photoRemoved });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={handleSubmit} className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{initial ? 'Sửa thông tin học viên' : 'Thêm học viên mới'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          {initial && initial.status !== 'ACTIVE' && onRelearn && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-orange-50 px-4 py-3 sm:col-span-2">
              <p className="text-sm text-fireball-700">Học viên đang nghỉ. Muốn cho học lại, hãy đăng ký khóa mới và thông tin thanh toán.</p>
              <button type="button" onClick={() => onRelearn(initial)} className="rounded-lg bg-fireball-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-fireball-600">Đăng ký đi học lại</button>
            </div>
          )}
          <Field label="Họ và tên *" error={errors.fullName} full>
            <input className={inputCls(errors.fullName)} value={form.fullName} onChange={set('fullName')} placeholder="VD: Nguyễn Văn An" />
          </Field>
          <Field label="Ngày sinh *" error={errors.dateOfBirth}>
            <input type="date" className={inputCls(errors.dateOfBirth)} value={form.dateOfBirth} onChange={set('dateOfBirth')} />
          </Field>
          <Field label="Giới tính">
            <select className={inputCls()} value={form.gender} onChange={set('gender')}>
              <option value="MALE">Nam</option>
              <option value="FEMALE">Nữ</option>
            </select>
          </Field>
          <Field label="Lớp *" error={errors.className}>
            <select className={inputCls(errors.className)} value={form.className} onChange={set('className')}>
              <option value="">— Chọn lớp —</option>
              {(form.className && !classNames.includes(form.className) ? [form.className, ...classNames] : classNames).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            {classNames.length === 0 && <span className="mt-1 block text-xs text-amber-600">Chưa có lớp nào – Admin thêm lớp ở mục Thông tin trung tâm.</span>}
          </Field>
          <Field label={mustPickFacility ? 'Cơ sở tập luyện *' : 'Cơ sở tập luyện'} error={errors.facilityName}>
            <select className={inputCls(errors.facilityName)} value={form.facilityName || ''} onChange={set('facilityName')}>
              <option value="">{mustPickFacility ? '— Chọn cơ sở —' : '— Chưa xếp cơ sở —'}</option>
              {(form.facilityName && !facilityNames.includes(form.facilityName) ? [form.facilityName, ...facilityNames] : facilityNames).map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </Field>
          <Field label="Trạng thái">
            <select className={inputCls()} value={form.status} onChange={set('status')}>
              {Object.entries(STUDENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field label="Tên phụ huynh *" error={errors.parentName}>
            <input className={inputCls(errors.parentName)} value={form.parentName} onChange={set('parentName')} />
          </Field>
          <Field label="SĐT phụ huynh *" error={errors.parentPhone}>
            <input className={inputCls(errors.parentPhone)} value={form.parentPhone} onChange={set('parentPhone')} placeholder="09xxxxxxxx" inputMode="numeric" />
          </Field>
          <Field label="Ngày nhập học *" error={errors.joinDate}>
            <input type="date" className={inputCls(errors.joinDate)} value={form.joinDate} onChange={set('joinDate')} />
          </Field>
          <StudentPhotoField student={initial} file={photo} onFile={setPhoto} removed={photoRemoved} onRemoved={setPhotoRemoved} />
          <Field label="Ngày đăng ký học" full>
            <StudyDaysPicker value={form.studyDays || []} onChange={(v) => setForm((cur) => ({ ...cur, studyDays: v }))} />
            <span className="mt-1 block text-xs text-slate-500">Chọn một hoặc nhiều ngày trong tuần.</span>
          </Field>
          <Field label="Ghi chú" full>
            <textarea rows={2} className={inputCls()} value={form.note} onChange={set('note')} placeholder="Sức khỏe, vị trí sở trường..." />
          </Field>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Hủy
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
            {saving ? 'Đang lưu...' : initial ? 'Lưu thay đổi' : 'Thêm học viên'}
          </button>
        </div>
      </form>
    </div>
  );
}
