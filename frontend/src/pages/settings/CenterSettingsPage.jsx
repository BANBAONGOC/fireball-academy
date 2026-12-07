import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Save } from 'lucide-react';
import HomeEventsPanel from '../../components/home/HomeEventsPanel.jsx';
import HomePhotosPanel from '../../components/home/HomePhotosPanel.jsx';
import settingsApi from '../../api/settingsApi';
import { getErrorMessage } from '../../utils/errors';
import { formatCurrency } from '../../utils/formatters';

const inputCls = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100';

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export default function CenterSettingsPage() {
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    settingsApi.get()
      .then((s) => setForm({
        name: s.name || '', slogan: s.slogan || '', address: s.address || '', hotline: s.hotline || '',
        email: s.email || '', openingHours: s.openingHours || '',
        rules: s.rules?.length ? s.rules : [''],
        classes: (s.classes || []).map((c) => ({ name: c.name, fee: String(c.fee ?? 0), ageRange: c.ageRange || '' })),
      }))
      .catch((e) => setError(getErrorMessage(e, 'Không tải được thông tin trung tâm')));
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  if (error) return <div className="rounded-xl bg-red-50 py-10 text-center text-sm text-red-700">{error}</div>;
  if (!form) return <div className="py-16 text-center text-sm text-slate-500">Đang tải...</div>;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setRule = (i) => (e) => setForm((f) => ({ ...f, rules: f.rules.map((r, j) => (j === i ? e.target.value : r)) }));
  const setClass = (i, k) => (e) => setForm((f) => ({ ...f, classes: f.classes.map((c, j) => (j === i ? { ...c, [k]: e.target.value } : c)) }));

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setToast('Vui lòng nhập tên trung tâm');
    const classes = form.classes.filter((c) => c.name.trim());
    for (const c of classes) {
      const fee = Number(String(c.fee).replace(/[.,\s]/g, ''));
      if (!Number.isFinite(fee) || fee < 0) return setToast(`Học phí lớp "${c.name}" không hợp lệ`);
    }
    setSaving(true);
    try {
      await settingsApi.update({
        name: form.name.trim(), slogan: form.slogan.trim(), address: form.address.trim(), hotline: form.hotline.trim(),
        email: form.email.trim(), openingHours: form.openingHours.trim(),
        rules: form.rules.map((r) => r.trim()).filter(Boolean),
        classes: classes.map((c) => ({ name: c.name.trim(), fee: Number(String(c.fee).replace(/[.,\s]/g, '')), ageRange: c.ageRange.trim() })),
      });
      setToast('Đã lưu thông tin trung tâm');
    } catch (err) {
      setToast(getErrorMessage(err, 'Lưu thất bại'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
    <form onSubmit={save} className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Thông tin trung tâm</h1>
          <p className="mt-1 text-sm text-slate-500">Hiển thị trên trang chủ và trang của phụ huynh. Danh sách lớp và học phí dùng cho Học viên, Học phí, Điểm danh.</p>
        </div>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
          <Save className="h-4 w-4" /> {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
        </button>
      </div>

      <section className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Tên trung tâm *"><input className={inputCls} value={form.name} onChange={set('name')} maxLength={150} /></Field></div>
        <div className="sm:col-span-2"><Field label="Khẩu hiệu"><input className={inputCls} value={form.slogan} onChange={set('slogan')} maxLength={200} /></Field></div>
        <div className="sm:col-span-2"><Field label="Địa chỉ văn phòng"><input className={inputCls} value={form.address} onChange={set('address')} maxLength={255} /></Field></div>
        <Field label="Hotline"><input className={inputCls} value={form.hotline} onChange={set('hotline')} maxLength={50} /></Field>
        <Field label="Email"><input className={inputCls} value={form.email} onChange={set('email')} maxLength={100} /></Field>
        <div className="sm:col-span-2"><Field label="Giờ hoạt động"><input className={inputCls} value={form.openingHours} onChange={set('openingHours')} maxLength={100} placeholder="VD: T2 – CN: 6:00 – 21:00" /></Field></div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-800">Lớp học & học phí / tháng</h2>
        <p className="mt-1 text-xs text-slate-500">Nút "Tạo học phí tháng" ở trang Học phí lấy số tiền theo bảng này.</p>
        <div className="mt-4 space-y-2">
          {form.classes.length === 0 && <p className="text-sm text-slate-500">Chưa có lớp nào.</p>}
          {form.classes.map((c, i) => (
            <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-100 p-2 sm:grid-cols-[2fr_1fr_1fr_auto] sm:border-0 sm:p-0">
              <input className={inputCls} value={c.name} onChange={setClass(i, 'name')} placeholder="Tên lớp, VD: U10 – Thiếu niên" maxLength={100} />
              <input className={inputCls} value={c.ageRange} onChange={setClass(i, 'ageRange')} placeholder="Độ tuổi" maxLength={50} />
              <div>
                <input className={inputCls} value={c.fee} onChange={setClass(i, 'fee')} placeholder="Học phí" inputMode="numeric" />
                {Number(c.fee) > 0 && <span className="text-[11px] text-slate-500">{formatCurrency(Number(c.fee))}</span>}
              </div>
              <button type="button" onClick={() => setForm((f) => ({ ...f, classes: f.classes.filter((_, j) => j !== i) }))} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Xóa lớp">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setForm((f) => ({ ...f, classes: [...f.classes, { name: '', fee: '0', ageRange: '' }] }))} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-fireball-600 hover:text-fireball-700">
          <Plus className="h-4 w-4" /> Thêm lớp
        </button>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-800">Nội quy cho phụ huynh</h2>
        <div className="mt-4 space-y-2">
          {form.rules.map((r, i) => (
            <div key={i} className="flex gap-2">
              <input className={inputCls} value={r} onChange={setRule(i)} maxLength={300} placeholder={`Nội quy ${i + 1}`} />
              <button type="button" onClick={() => setForm((f) => ({ ...f, rules: f.rules.filter((_, j) => j !== i) }))} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Xóa">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setForm((f) => ({ ...f, rules: [...f.rules, ''] }))} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-fireball-600 hover:text-fireball-700">
          <Plus className="h-4 w-4" /> Thêm nội quy
        </button>
      </section>

      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </form>
    <HomeEventsPanel />
    <HomePhotosPanel />
    </div>
  );
}
