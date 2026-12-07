import React, { useEffect, useState } from 'react';
import { CalendarPlus, Pencil, Trash2 } from 'lucide-react';
import homeApi from '../../api/homeApi';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import { getErrorMessage } from '../../utils/errors';
import { parseISODate, toISODate } from '../../utils/dates';

const inputCls = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100';
const EMPTY = { title: '', startDate: '', endDate: '', startTime: '', endTime: '', location: '', description: '' };
const showDate = (iso) => parseISODate(iso).toLocaleDateString('vi-VN');
const byNewest = (a, b) => b.startDate.localeCompare(a.startDate);

function Field({ label, wide, children }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

/** Thông báo hoạt động sắp tới trên trang chủ – chỉ Admin. editId: mở sẵn form sửa; startNew: mở sẵn form thêm. */
export default function HomeEventsPanel({ editId, startNew }) {
  const [events, setEvents] = useState(null);
  const [form, setForm] = useState(null); // null = đang đóng; có id = đang sửa
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    homeApi.listEvents().then((list) => {
      setEvents(list);
      const picked = list.find((x) => x.id === editId);
      if (picked || startNew) open(picked);
    }).catch((e) => {
      setEvents([]);
      setError(getErrorMessage(e, 'Không tải được thông báo hoạt động'));
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const today = toISODate(new Date());
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const open = (ev) => {
    setError('');
    setForm(ev ? Object.fromEntries(['id', ...Object.keys(EMPTY)].map((k) => [k, ev[k] || ''])) : EMPTY);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Vui lòng nhập tên hoạt động');
    if (!form.startDate) return setError('Vui lòng chọn ngày diễn ra');
    if (form.endDate && form.endDate < form.startDate) return setError('Ngày kết thúc phải sau ngày bắt đầu');
    const { id, ...body } = form;
    setBusy(true);
    setError('');
    try {
      const saved = await homeApi.saveEvent(id, { ...body, endDate: body.endDate || null });
      setEvents((list) => [saved, ...list.filter((x) => x.id !== saved.id)].sort(byNewest));
      setForm(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Lưu thông báo thất bại'));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await homeApi.removeEvent(deleting.id);
      setEvents((list) => list.filter((x) => x.id !== deleting.id));
      setForm((f) => (f?.id === deleting.id ? null : f));
    } catch (err) {
      setError(getErrorMessage(err, 'Xóa thông báo thất bại'));
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-800">Hoạt động sắp tới</h2>
          <p className="mt-1 max-w-xl text-xs text-slate-500">Hiện trên trang chủ cho mọi người xem. Hết ngày diễn ra, thông báo tự ẩn khỏi trang chủ.</p>
        </div>
        {!form && (
          <button type="button" onClick={() => open(null)} className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600">
            <CalendarPlus className="h-4 w-4" /> Thêm hoạt động
          </button>
        )}
      </div>

      {form && (
        <form onSubmit={save} noValidate className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
          <Field label="Tên hoạt động *" wide><input className={inputCls} name="title" value={form.title} onChange={set('title')} maxLength={150} autoFocus /></Field>
          <Field label="Ngày diễn ra *"><input type="date" className={inputCls} name="startDate" value={form.startDate} onChange={set('startDate')} /></Field>
          <Field label="Đến ngày (nếu nhiều ngày)"><input type="date" className={inputCls} name="endDate" min={form.startDate || undefined} value={form.endDate} onChange={set('endDate')} /></Field>
          <Field label="Giờ bắt đầu"><input type="time" className={inputCls} name="startTime" value={form.startTime} onChange={set('startTime')} /></Field>
          <Field label="Giờ kết thúc"><input type="time" className={inputCls} name="endTime" value={form.endTime} onChange={set('endTime')} /></Field>
          <Field label="Địa điểm" wide><input className={inputCls} name="location" value={form.location} onChange={set('location')} maxLength={200} /></Field>
          <Field label="Nội dung" wide><textarea rows={3} className={inputCls} name="description" value={form.description} onChange={set('description')} maxLength={1000} placeholder="Đối tượng tham gia, cách đăng ký, cần mang theo gì..." /></Field>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => { setForm(null); setError(''); }} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
            <button type="submit" disabled={busy} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">{busy ? 'Đang lưu...' : form.id ? 'Lưu thay đổi' : 'Đăng thông báo'}</button>
          </div>
        </form>
      )}

      {error && <div role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {events === null && <p className="mt-4 text-sm text-slate-500">Đang tải...</p>}
      {events?.length === 0 && !error && !form && <p className="mt-4 text-sm text-slate-500">Chưa có hoạt động nào. Bấm Thêm hoạt động để đăng lên trang chủ.</p>}

      <ul className="mt-4 divide-y divide-slate-100">
        {events?.map((ev) => {
          const past = (ev.endDate || ev.startDate) < today;
          return (
            <li key={ev.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className={`font-medium ${past ? 'text-slate-500' : 'text-slate-800'}`}>{ev.title}</p>
                <p className="text-sm text-slate-500">
                  {showDate(ev.startDate)}{ev.endDate && ` đến ${showDate(ev.endDate)}`}{ev.startTime && `, ${ev.startTime}`}{ev.endTime && ` – ${ev.endTime}`}{ev.location && `, ${ev.location}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <span className={`mr-1 rounded-full px-2 py-0.5 text-xs font-medium ${past ? 'bg-slate-100 text-slate-600' : 'bg-green-50 text-green-700'}`}>{past ? 'Đã qua' : 'Đang hiện'}</span>
                <button type="button" onClick={() => open(ev)} title="Sửa" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil className="h-4 w-4" /></button>
                <button type="button" onClick={() => setDeleting(ev)} title="Xóa" className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog open={!!deleting} title="Xóa hoạt động" message={`Xóa "${deleting?.title}" khỏi trang chủ?`} confirmText="Xóa hoạt động" loading={busy} onConfirm={remove} onCancel={() => setDeleting(null)} />
    </section>
  );
}
