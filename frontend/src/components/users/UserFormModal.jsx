import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ROLE_LABEL } from '../../utils/roles';

const inputCls = (err) =>
  `w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100 disabled:bg-slate-50 disabled:text-slate-500 ${
    err ? 'border-red-400' : 'border-slate-200'
  }`;

function Field({ label, error, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-red-600">{error}</span> : hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

/**
 * Form tạo / sửa tài khoản.
 * roleOptions: các vai trò người đang đăng nhập được phép gán.
 */
export default function UserFormModal({ open, initial, roleOptions, isSelf, canAssignFacilities, facilityNames = [], saving, onSubmit, onClose }) {
  const isEdit = !!initial;
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      initial
        ? { username: initial.username, fullName: initial.fullName || '', phone: initial.phone || '', role: initial.role, active: initial.active, password: '', facilities: initial.facilities || [] }
        : { username: '', fullName: '', phone: '', role: roleOptions[roleOptions.length - 1], active: true, password: '', facilities: [] }
    );
  }, [open, initial, roleOptions]);

  if (!open) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const validate = () => {
    const e = {};
    if (!isEdit) {
      if (!/^[a-zA-Z0-9._]{3,30}$/.test(form.username.trim())) e.username = '3–30 ký tự: chữ không dấu, số, dấu chấm, gạch dưới';
      if (form.password.length < 6) e.password = 'Mật khẩu tối thiểu 6 ký tự';
    } else if (form.password && form.password.length < 6) {
      e.password = 'Mật khẩu tối thiểu 6 ký tự';
    }
    if (!form.fullName.trim()) e.fullName = 'Vui lòng nhập họ tên';
    if (form.phone.trim() && !/^0\d{9}$/.test(form.phone.trim())) e.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0';
    return e;
  };

  const handleSubmit = (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    const payload = { fullName: form.fullName.trim(), phone: form.phone.trim(), role: form.role };
    if (canAssignFacilities) payload.facilities = form.role === 'MANAGER' || form.role === 'COACH' ? form.facilities : [];
    if (isEdit) {
      payload.active = form.active;
      if (form.password) payload.password = form.password;
    } else {
      payload.username = form.username.trim().toLowerCase();
      payload.password = form.password;
    }
    onSubmit(payload);
  };

  // Khi sửa, nếu vai trò hiện tại không nằm trong danh sách được gán thì vẫn hiển thị (khóa lại)
  const options = isEdit && !roleOptions.includes(form.role) ? [form.role, ...roleOptions] : roleOptions;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={handleSubmit} className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{isEdit ? 'Sửa tài khoản' : 'Tạo tài khoản mới'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-6 py-5">
          <Field label="Tên đăng nhập *" error={errors.username} hint={isEdit ? 'Không thể đổi tên đăng nhập' : undefined}>
            <input className={inputCls(errors.username)} value={form.username || ''} onChange={set('username')} disabled={isEdit} placeholder="VD: hlv.hung" />
          </Field>
          <Field label="Họ và tên *" error={errors.fullName}>
            <input className={inputCls(errors.fullName)} value={form.fullName || ''} onChange={set('fullName')} />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Số điện thoại" error={errors.phone}>
              <input className={inputCls(errors.phone)} value={form.phone || ''} onChange={set('phone')} placeholder="09xxxxxxxx" inputMode="numeric" />
            </Field>
            <Field label="Vai trò *" hint={isSelf ? 'Không thể tự đổi vai trò' : undefined}>
              <select className={inputCls()} value={form.role || ''} onChange={set('role')} disabled={isSelf || (isEdit && !roleOptions.includes(initial.role))}>
                {options.map((r) => (
                  <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field
            label={isEdit ? 'Mật khẩu mới' : 'Mật khẩu *'}
            error={errors.password}
            hint={isEdit ? 'Để trống nếu không đổi mật khẩu' : 'Tối thiểu 6 ký tự'}
          >
            <input type="password" autoComplete="new-password" className={inputCls(errors.password)} value={form.password || ''} onChange={set('password')} />
          </Field>
          {canAssignFacilities && (form.role === 'MANAGER' || form.role === 'COACH') && (
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-700">Cơ sở phụ trách</span>
              <p className="mb-2 text-xs text-slate-500">
                {form.role === 'MANAGER'
                  ? 'Quản lý chỉ xem và quản lý được học viên, điểm danh, học phí của các cơ sở được chọn.'
                  : 'HLV xem được học viên của các cơ sở được chọn, cùng với các cơ sở có ca dạy của mình trong Lịch làm việc.'}
              </p>
              {facilityNames.length === 0 ? (
                <p className="text-sm text-amber-600">Chưa có cơ sở nào.</p>
              ) : (
                <div className="grid max-h-48 grid-cols-1 gap-1 overflow-y-auto rounded-lg border border-slate-200 p-2 sm:grid-cols-2">
                  {facilityNames.map((f) => (
                    <label key={f} className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-50">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-orange-500"
                        checked={(form.facilities || []).includes(f)}
                        onChange={(e) => setForm((x) => ({
                          ...x,
                          facilities: e.target.checked ? [...(x.facilities || []), f] : (x.facilities || []).filter((y) => y !== f),
                        }))}
                      />
                      {f}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
          {isEdit && !isSelf && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={!!form.active} onChange={set('active')} className="h-4 w-4 accent-orange-500" />
              Tài khoản đang hoạt động (bỏ chọn để khóa)
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Hủy
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
            {saving ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo tài khoản'}
          </button>
        </div>
      </form>
    </div>
  );
}
