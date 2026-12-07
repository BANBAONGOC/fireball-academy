import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import uniformApi, { UNIFORM_TYPE } from '../../api/uniformApi';

const today = () => new Date().toISOString().slice(0, 10);

export default function UniformHandoverModal({ open, uniforms, facilities, defaultUniformId, saving, onSubmit, onClose }) {
  const [uniformId, setUniformId] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [date, setDate] = useState(today());
  const [receiverId, setReceiverId] = useState('');
  const [receivers, setReceivers] = useState([]);
  const [loadingReceivers, setLoadingReceivers] = useState(false);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setUniformId(defaultUniformId || uniforms[0]?.id || '');
    setFacilityName(facilities[0] || '');
    setDate(today());
    setReceiverId('');
    setNote('');
    setQty({});
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Người nhận = quản lý của cơ sở được chọn
  useEffect(() => {
    if (!open || !facilityName) { setReceivers([]); return undefined; }
    let alive = true;
    setLoadingReceivers(true);
    setReceiverId('');
    uniformApi.receivers(facilityName)
      .then((list) => { if (!alive) return; setReceivers(list); setReceiverId(list.length === 1 ? list[0].id : ''); })
      .catch(() => { if (alive) setReceivers([]); })
      .finally(() => { if (alive) setLoadingReceivers(false); });
    return () => { alive = false; };
  }, [open, facilityName]);

  const uniform = useMemo(() => uniforms.find((u) => u.id === uniformId), [uniforms, uniformId]);

  if (!open) return null;

  const setQuantity = (size, max, v) => {
    const n = Math.min(max, Math.max(0, parseInt(v, 10) || 0));
    setQty((q) => ({ ...q, [size]: n }));
  };
  const total = Object.values(qty).reduce((s, n) => s + n, 0);

  const submit = (e) => {
    e.preventDefault();
    if (!uniform) return setError('Chọn đồng phục');
    if (!facilityName) return setError('Chọn cơ sở nhận');
    if (!receiverId) return setError('Chọn quản lý nhận đồng phục');
    const items = Object.entries(qty).filter(([, n]) => n > 0).map(([size, quantity]) => ({ size, quantity }));
    if (items.length === 0) return setError('Nhập số lượng bàn giao ít nhất một size');
    onSubmit({ uniformId, facilityName, handoverDate: date, receiverId, note: note.trim(), items });
  };

  const input = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={submit} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Bàn giao đồng phục cho cơ sở</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          <label className="block">
            <span className="mb-1 block font-medium text-slate-700">Đồng phục</span>
            <select value={uniformId} onChange={(e) => { setUniformId(e.target.value); setQty({}); }} className={input}>
              {uniforms.map((u) => <option key={u.id} value={u.id}>{u.name} ({UNIFORM_TYPE[u.type]})</option>)}
            </select>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-medium text-slate-700">Cơ sở nhận</span>
              <select value={facilityName} onChange={(e) => setFacilityName(e.target.value)} className={input}>
                {facilities.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-slate-700">Ngày bàn giao</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block font-medium text-slate-700">Người nhận (quản lý của cơ sở)</span>
            <select value={receiverId} onChange={(e) => setReceiverId(e.target.value)} disabled={loadingReceivers || receivers.length === 0} className={input}>
              <option value="">{loadingReceivers ? 'Đang tải...' : receivers.length === 0 ? 'Chưa có quản lý' : '-- Chọn quản lý nhận --'}</option>
              {receivers.map((r) => <option key={r.id} value={r.id}>{r.fullName}{r.phone ? ` · ${r.phone}` : ''}</option>)}
            </select>
            {!loadingReceivers && facilityName && receivers.length === 0 && (
              <span className="mt-1 block text-xs text-amber-600">Cơ sở này chưa có quản lý được phân công. Vào mục Tài khoản để gán cơ sở cho quản lý.</span>
            )}
          </label>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="font-medium text-slate-700">Số lượng bàn giao theo size</span>
              <span className="text-xs text-slate-500">Tổng: <b className="text-slate-800">{total}</b></span>
            </div>
            {uniform ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {uniform.sizes.map((s) => (
                  <div key={s.size} className={`rounded-lg border p-2 ${s.quantity === 0 ? 'border-slate-100 bg-slate-50 opacity-60' : 'border-slate-200'}`}>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <b className="text-sm text-slate-800">{s.size}</b>
                      <span>kho: {s.quantity}</span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={s.quantity}
                      disabled={s.quantity === 0}
                      value={qty[s.size] || ''}
                      placeholder="0"
                      onChange={(e) => setQuantity(s.size, s.quantity, e.target.value)}
                      className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-right outline-none focus:border-fireball-500"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-500">Chưa có đồng phục trong kho.</p>
            )}
          </div>

          <label className="block">
            <span className="mb-1 block font-medium text-slate-700">Ghi chú</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={input} />
          </label>

          {error && <p className="text-red-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
            {saving ? 'Đang lưu...' : 'Xác nhận bàn giao'}
          </button>
        </div>
      </form>
    </div>
  );
}
