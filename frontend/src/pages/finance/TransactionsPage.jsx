import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, X, TrendingUp, TrendingDown, Scale, Lock } from 'lucide-react';
import financeApi, { METHOD_LABEL, TX_CATEGORY, TX_TYPE, currentMonth, parseMoney } from '../../api/financeApi';
import { useFacilityNames } from '../../api/facilityApi';
import { getErrorMessage } from '../../utils/errors';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { toISODate } from '../../utils/dates';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';

const inputCls = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100';

function monthRange(m) {
  const [y, mo] = m.split('-').map(Number);
  return { from: `${m}-01`, to: toISODate(new Date(y, mo, 0)) };
}

function TxFormModal({ open, initial, facilities, saving, onSubmit, onClose }) {
  const [form, setForm] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setErr('');
    setForm(initial
      ? { ...initial, amount: String(initial.amount), method: initial.method || '', facilityName: initial.facilityName || '' }
      : { type: 'EXPENSE', category: 'FIELD_RENT', amount: '', date: toISODate(new Date()), description: '', method: 'CASH', facilityName: '' });
  }, [open, initial]);
  if (!open || !form) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const cats = Object.entries(TX_CATEGORY).filter(([, v]) => v.type === form.type);
  const submit = (e) => {
    e.preventDefault();
    const amount = parseMoney(form.amount);
    if (!amount || amount <= 0) return setErr('Số tiền phải lớn hơn 0');
    if (!form.description.trim()) return setErr('Vui lòng nhập nội dung');
    onSubmit({ type: form.type, category: form.category, amount, date: form.date, description: form.description.trim(), method: form.method, facilityName: form.facilityName });
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={submit} className="w-full max-w-lg rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{initial ? 'Sửa khoản thu chi' : 'Thêm khoản thu chi'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        <div className="grid grid-cols-1 gap-4 px-6 py-5 sm:grid-cols-2">
          {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{err}</p>}
          <div className="flex gap-2 sm:col-span-2">
            {Object.entries(TX_TYPE).map(([k, v]) => (
              <button type="button" key={k}
                onClick={() => setForm((f) => ({ ...f, type: k, category: k === 'INCOME' ? 'OTHER_INCOME' : 'FIELD_RENT' }))}
                className={`flex-1 rounded-lg border py-2 text-sm font-semibold ${form.type === k ? (k === 'INCOME' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-red-600 bg-red-600 text-white') : 'border-slate-200 text-slate-600'}`}>
                Khoản {v.label.toLowerCase()}
              </button>
            ))}
          </div>
          <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Hạng mục</span>
            <select className={inputCls} value={form.category} onChange={set('category')}>
              {cats.map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Số tiền (VNĐ) *</span>
            <input className={inputCls} value={form.amount} onChange={set('amount')} inputMode="numeric" placeholder="VD: 2000000" />
            {parseMoney(form.amount) > 0 && <span className="text-xs text-slate-500">{formatCurrency(parseMoney(form.amount))}</span>}
          </label>
          <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Ngày *</span>
            <input type="date" className={inputCls} value={form.date} onChange={set('date')} />
          </label>
          <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Hình thức</span>
            <select className={inputCls} value={form.method} onChange={set('method')}>
              <option value="">—</option>
              {Object.entries(METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="block sm:col-span-2"><span className="mb-1 block text-sm font-medium text-slate-700">Nội dung *</span>
            <input className={inputCls} value={form.description} onChange={set('description')} maxLength={300} placeholder="VD: Thuê sân Phenikaa tháng 11" />
          </label>
          <label className="block sm:col-span-2"><span className="mb-1 block text-sm font-medium text-slate-700">Cơ sở liên quan</span>
            <select className={inputCls} value={form.facilityName} onChange={set('facilityName')}>
              <option value="">Không</option>
              {facilities.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">{saving ? 'Đang lưu...' : 'Lưu'}</button>
        </div>
      </form>
    </div>
  );
}

export default function TransactionsPage() {
  const facilities = useFacilityNames();
  const [month, setMonth] = useState(currentMonth());
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [typeFilter, setTypeFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const range = monthRange(month);
      const [list, sum] = await Promise.all([financeApi.list(range), financeApi.summary(range)]);
      setItems(list);
      setSummary(sum);
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được sổ thu chi'));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [month]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const shown = useMemo(() => items.filter((t) => (!typeFilter || t.type === typeFilter) && (!catFilter || t.category === catFilter)), [items, typeFilter, catFilter]);

  const breakdown = useMemo(() => {
    if (!summary) return [];
    const max = Math.max(1, ...Object.values(summary.byCategory));
    return Object.entries(summary.byCategory)
      .map(([k, v]) => ({ key: k, label: TX_CATEGORY[k]?.label || k, type: TX_CATEGORY[k]?.type, value: v, pct: (v * 100) / max }))
      .sort((a, b) => (a.type === b.type ? b.value - a.value : a.type === 'INCOME' ? -1 : 1));
  }, [summary]);

  const handleSubmit = async (payload) => {
    setSaving(true);
    try {
      if (editing) await financeApi.update(editing.id, payload);
      else await financeApi.create(payload);
      setToast(editing ? 'Đã cập nhật' : 'Đã thêm khoản thu chi');
      setFormOpen(false);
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
      await financeApi.remove(deleting.id);
      setToast('Đã xóa khoản thu chi');
      setDeleting(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setRemoving(false);
    }
  };

  const sourceLabel = (t) => (t.refType === 'PAYMENT' ? 'Từ Học phí' : t.refType === 'PAYROLL' ? 'Từ Lương' : null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sổ thu chi</h1>
          <p className="mt-1 text-sm text-slate-500">Học phí đã thu và lương đã trả được ghi tự động. Các khoản khác (thuê sân, mua đồ...) nhập tay.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500" />
          <button onClick={() => { setEditing(null); setFormOpen(true); }} className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600">
            <Plus className="h-4 w-4" /> Thêm khoản
          </button>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="flex items-center gap-2 text-sm text-slate-500"><TrendingUp className="h-4 w-4 text-emerald-600" /> Tổng thu</p>
            <p className="mt-2 text-2xl font-bold text-emerald-700">{formatCurrency(summary.income)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="flex items-center gap-2 text-sm text-slate-500"><TrendingDown className="h-4 w-4 text-red-600" /> Tổng chi</p>
            <p className="mt-2 text-2xl font-bold text-red-700">{formatCurrency(summary.expense)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="flex items-center gap-2 text-sm text-slate-500"><Scale className="h-4 w-4 text-slate-600" /> Chênh lệch</p>
            <p className={`mt-2 text-2xl font-bold ${summary.balance >= 0 ? 'text-slate-900' : 'text-red-700'}`}>{formatCurrency(summary.balance)}</p>
          </div>
        </div>
      )}

      {breakdown.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 font-semibold text-slate-800">Theo hạng mục</h2>
          <ul className="space-y-2">
            {breakdown.map((b) => (
              <li key={b.key} className="grid grid-cols-[140px_1fr_120px] items-center gap-3 text-sm">
                <span className="text-slate-700">{b.label}</span>
                <div className="h-2.5 rounded-full bg-slate-100">
                  <div className={`h-2.5 rounded-full ${b.type === 'INCOME' ? 'bg-emerald-500' : 'bg-red-400'}`} style={{ width: `${b.pct}%` }} />
                </div>
                <span className={`text-right font-medium ${b.type === 'INCOME' ? 'text-emerald-700' : 'text-red-700'}`}>{formatCurrency(b.value)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setCatFilter(''); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none">
            <option value="">Thu và chi</option>
            <option value="INCOME">Chỉ khoản thu</option>
            <option value="EXPENSE">Chỉ khoản chi</option>
          </select>
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none">
            <option value="">Mọi hạng mục</option>
            {Object.entries(TX_CATEGORY).filter(([, v]) => !typeFilter || v.type === typeFilter).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
        ) : error ? (
          <div className="py-16 text-center text-sm text-red-600">{error} <button onClick={load} className="ml-2 underline">Thử lại</button></div>
        ) : shown.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">Chưa có khoản thu chi nào trong tháng này.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Ngày</th>
                  <th className="px-4 py-3 font-medium">Loại</th>
                  <th className="px-4 py-3 font-medium">Hạng mục</th>
                  <th className="px-4 py-3 font-medium">Nội dung</th>
                  <th className="px-4 py-3 text-right font-medium">Số tiền</th>
                  <th className="px-4 py-3 font-medium">Hình thức</th>
                  <th className="px-4 py-3 text-right font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((t) => {
                  const src = sourceLabel(t);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(t.date)}</td>
                      <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${TX_TYPE[t.type]?.cls}`}>{TX_TYPE[t.type]?.label}</span></td>
                      <td className="px-4 py-3 text-slate-700">{TX_CATEGORY[t.category]?.label || t.category}</td>
                      <td className="px-4 py-3 text-slate-800">
                        {t.description}
                        <span className="block text-xs text-slate-400">{[t.facilityName, src, t.createdBy].filter(Boolean).join(' · ')}</span>
                      </td>
                      <td className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${t.type === 'INCOME' ? 'text-emerald-700' : 'text-red-700'}`}>
                        {t.type === 'INCOME' ? '+' : '−'}{formatCurrency(t.amount)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{METHOD_LABEL[t.method] || '—'}</td>
                      <td className="px-4 py-3">
                        {src ? (
                          <span className="flex justify-end text-slate-300" title={`Ghi tự động – sửa ở trang ${t.refType === 'PAYMENT' ? 'Học phí' : 'Lương'}`}><Lock className="h-4 w-4" /></span>
                        ) : (
                          <div className="flex justify-end gap-1">
                            <button onClick={() => { setEditing(t); setFormOpen(true); }} className="rounded-lg p-2 text-slate-500 hover:bg-orange-50 hover:text-fireball-600" title="Sửa"><Pencil className="h-4 w-4" /></button>
                            <button onClick={() => setDeleting(t)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa"><Trash2 className="h-4 w-4" /></button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <TxFormModal open={formOpen} initial={editing} facilities={facilities} saving={saving} onSubmit={handleSubmit} onClose={() => setFormOpen(false)} />
      <ConfirmDialog open={!!deleting} title="Xóa khoản thu chi?" message={deleting ? `Xóa "${deleting.description}" (${formatCurrency(deleting.amount)})?` : ''} confirmText="Xóa" loading={removing} onConfirm={handleDelete} onCancel={() => setDeleting(null)} />
      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
