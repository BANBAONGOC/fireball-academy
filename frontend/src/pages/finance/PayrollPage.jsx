import React, { useEffect, useMemo, useState } from 'react';
import { FilePlus2, Pencil, Trash2, X, Banknote, CheckCircle2, Clock } from 'lucide-react';
import { payrollApi, currentMonth, parseMoney, METHOD_LABEL } from '../../api/financeApi';
import { STAFF_POSITION } from '../../api/staffApi';
import { getErrorMessage } from '../../utils/errors';
import { formatCurrency, formatDate } from '../../utils/formatters';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';

const inputCls = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100';

function EditModal({ item, saving, onSubmit, onClose }) {
  const [f, setF] = useState(null);
  useEffect(() => {
    if (item) setF({ shiftCount: String(item.shiftCount), rate: String(item.rate), bonus: String(item.bonus), deduction: String(item.deduction), note: item.note || '' });
  }, [item]);
  if (!item || !f) return null;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const perShift = item.payType !== 'MONTHLY';
  const base = perShift ? parseMoney(f.rate) * Number(f.shiftCount || 0) : parseMoney(f.rate);
  const total = Math.max(0, base + parseMoney(f.bonus) - parseMoney(f.deduction));
  const submit = (e) => {
    e.preventDefault();
    onSubmit({ shiftCount: Number(f.shiftCount || 0), rate: parseMoney(f.rate), bonus: parseMoney(f.bonus), deduction: parseMoney(f.deduction), note: f.note });
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Lương {item.staffName}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        <div className="grid grid-cols-2 gap-4 px-6 py-5">
          <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">{perShift ? 'Tiền / ca' : 'Lương tháng'}</span>
            <input className={inputCls} value={f.rate} onChange={set('rate')} inputMode="numeric" />
          </label>
          <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Số ca</span>
            <input type="number" min="0" className={inputCls} value={f.shiftCount} onChange={set('shiftCount')} disabled={!perShift} />
          </label>
          <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Thưởng</span>
            <input className={inputCls} value={f.bonus} onChange={set('bonus')} inputMode="numeric" />
          </label>
          <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Khấu trừ</span>
            <input className={inputCls} value={f.deduction} onChange={set('deduction')} inputMode="numeric" />
          </label>
          <label className="col-span-2 block"><span className="mb-1 block text-sm font-medium text-slate-700">Ghi chú</span>
            <input className={inputCls} value={f.note} onChange={set('note')} maxLength={300} placeholder="VD: nghỉ 1 buổi, thưởng giải đấu..." />
          </label>
          <p className="col-span-2 rounded-lg bg-orange-50 px-3 py-2 text-sm text-slate-700">Thực nhận: <b className="text-fireball-700">{formatCurrency(total)}</b></p>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">{saving ? 'Đang lưu...' : 'Lưu'}</button>
        </div>
      </form>
    </div>
  );
}

export default function PayrollPage() {
  const [month, setMonth] = useState(currentMonth());
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await payrollApi.list(month));
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được bảng lương'));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [month]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const totals = useMemo(() => items.reduce((s, p) => {
    s.all += p.total;
    if (p.status === 'PAID') s.paid += p.total; else s.pending += p.total;
    return s;
  }, { all: 0, paid: 0, pending: 0 }), [items]);

  const generate = async () => {
    setGenerating(true);
    try {
      const r = await payrollApi.generate(month);
      setToast(r.created === 0 ? 'Mọi nhân sự đang làm việc đã có bảng lương tháng này'
        : `Đã tạo ${r.created} bảng lương${r.withoutRate ? ` (${r.withoutRate} người chưa có mức lương – nhập ở trang Nhân sự hoặc sửa trực tiếp)` : ''}`);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e, 'Tạo bảng lương thất bại'));
    } finally {
      setGenerating(false);
    }
  };

  const act = async (p, fn, msg) => {
    setBusyId(p.id);
    try {
      await fn();
      setToast(msg);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const save = async (payload) => {
    setSaving(true);
    try {
      await payrollApi.update(editing.id, payload);
      setToast('Đã cập nhật bảng lương');
      setEditing(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e, 'Lưu thất bại'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setRemoving(true);
    try {
      await payrollApi.remove(deleting.id);
      setToast('Đã xóa bảng lương');
      setDeleting(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lương nhân viên</h1>
          <p className="mt-1 text-sm text-slate-500">Số ca tính từ Lịch làm việc, mức lương lấy từ hồ sơ Nhân sự. Trả lương sẽ tự ghi vào Sổ thu chi.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500" />
          <button onClick={generate} disabled={generating} className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
            <FilePlus2 className="h-4 w-4" /> {generating ? 'Đang tạo...' : 'Tạo bảng lương tháng'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="flex items-center gap-2 text-sm text-slate-500"><Banknote className="h-4 w-4" /> Tổng quỹ lương</p><p className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(totals.all)}</p><p className="text-xs text-slate-500">{items.length} người</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="flex items-center gap-2 text-sm text-slate-500"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Đã trả</p><p className="mt-2 text-2xl font-bold text-emerald-700">{formatCurrency(totals.paid)}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="flex items-center gap-2 text-sm text-slate-500"><Clock className="h-4 w-4 text-amber-600" /> Chưa trả</p><p className="mt-2 text-2xl font-bold text-amber-700">{formatCurrency(totals.pending)}</p></div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
        ) : error ? (
          <div className="py-16 text-center text-sm text-red-600">{error}</div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">Chưa có bảng lương tháng này. Bấm "Tạo bảng lương tháng".</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Nhân sự</th>
                  <th className="px-4 py-3 text-right font-medium">Số ca</th>
                  <th className="px-4 py-3 text-right font-medium">Đơn giá</th>
                  <th className="px-4 py-3 text-right font-medium">Thưởng / Trừ</th>
                  <th className="px-4 py-3 text-right font-medium">Thực nhận</th>
                  <th className="px-4 py-3 font-medium">Trạng thái</th>
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((p) => {
                  const pos = STAFF_POSITION[p.position] || STAFF_POSITION.COACH;
                  const paid = p.status === 'PAID';
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{p.staffName}</p>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] ${pos.cls}`}>{pos.label}</span>
                        {p.note && <span className="ml-1 text-xs text-slate-500">{p.note}</span>}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">{p.payType === 'MONTHLY' ? <span className="text-xs text-slate-400">Cố định</span> : p.shiftCount}</td>
                      <td className="px-4 py-3 text-right text-slate-700">{p.rate ? formatCurrency(p.rate) : <span className="text-xs text-amber-600">Chưa có</span>}<span className="block text-[11px] text-slate-400">{p.payType === 'MONTHLY' ? '/ tháng' : '/ ca'}</span></td>
                      <td className="px-4 py-3 text-right text-xs">
                        {p.bonus > 0 && <span className="block text-emerald-700">+{formatCurrency(p.bonus)}</span>}
                        {p.deduction > 0 && <span className="block text-red-600">−{formatCurrency(p.deduction)}</span>}
                        {!p.bonus && !p.deduction && <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatCurrency(p.total)}</td>
                      <td className="px-4 py-3 text-xs">
                        {paid ? (
                          <span className="text-emerald-700">Đã trả {formatDate(p.paidAt)}<span className="block text-slate-400">{METHOD_LABEL[p.method]}</span></span>
                        ) : <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">Chưa trả</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {paid ? (
                            <button disabled={busyId === p.id} onClick={() => act(p, () => payrollApi.unpay(p.id), 'Đã hủy trả lương')} className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100">Hủy trả</button>
                          ) : (
                            <>
                              <button disabled={busyId === p.id} onClick={() => act(p, () => payrollApi.pay(p.id, 'CASH'), `Đã trả lương ${p.staffName}`)} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50">Tiền mặt</button>
                              <button disabled={busyId === p.id} onClick={() => act(p, () => payrollApi.pay(p.id, 'TRANSFER'), `Đã trả lương ${p.staffName}`)} className="rounded-lg border border-emerald-600 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50">Chuyển khoản</button>
                              <button onClick={() => setEditing(p)} className="rounded-lg p-1.5 text-slate-500 hover:bg-orange-50 hover:text-fireball-600" title="Sửa"><Pencil className="h-4 w-4" /></button>
                              <button onClick={() => setDeleting(p)} className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa"><Trash2 className="h-4 w-4" /></button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <EditModal item={editing} saving={saving} onSubmit={save} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!deleting} title="Xóa bảng lương?" message={deleting ? `Xóa bảng lương tháng của ${deleting.staffName}? Có thể tạo lại bằng nút "Tạo bảng lương tháng".` : ''} confirmText="Xóa" loading={removing} onConfirm={handleDelete} onCancel={() => setDeleting(null)} />
      {toast && <div className="fixed bottom-6 right-6 z-50 max-w-md rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
