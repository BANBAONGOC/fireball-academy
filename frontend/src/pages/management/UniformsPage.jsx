import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Shirt, ImageOff, X, Warehouse, Building2, History, Send, Undo2, CheckCircle2, XCircle } from 'lucide-react';
import uniformApi, { UNIFORM_TYPE, totalOf } from '../../api/uniformApi';
import { useFacilityNames } from '../../api/facilityApi';
import { useScope, scopeAllows } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../utils/roles';
import { getErrorMessage } from '../../utils/errors';
import UniformFormModal from '../../components/uniforms/UniformFormModal.jsx';
import UniformHandoverModal from '../../components/uniforms/UniformHandoverModal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';

const LOW_STOCK = 5;

const fmtDate = (d) => (d ? d.split('-').reverse().join('/') : '');

function SizeChips({ sizes, warn = true }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {(sizes || []).map((s) => {
        const cls = !warn ? 'bg-slate-100 text-slate-700'
          : s.quantity === 0 ? 'bg-red-50 text-red-700'
            : s.quantity <= LOW_STOCK ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700';
        return <span key={s.size} className={`rounded-md px-2 py-1 text-xs font-medium ${cls}`}>{s.size}: <b>{s.quantity}</b></span>;
      })}
    </div>
  );
}

function SizeTiles({ sizes, warn = true }) {
  return (
    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 xl:grid-cols-6">
      {(sizes || []).map((s) => {
        const state = !warn ? 'ok' : s.quantity === 0 ? 'out' : s.quantity <= LOW_STOCK ? 'low' : 'ok';
        const cls = !warn ? 'border-slate-200 bg-slate-50 text-slate-800'
          : state === 'out' ? 'border-red-200 bg-red-50 text-red-700'
            : state === 'low' ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700';
        return (
          <div key={s.size} className={`rounded-lg border px-2 py-1.5 text-center ${cls}`}>
            <p className="text-xs font-medium opacity-80">Size {s.size}</p>
            <p className="text-xl font-bold leading-tight">{s.quantity}</p>
            {warn && state !== 'ok' && <p className="text-[10px] font-medium uppercase">{state === 'out' ? 'Hết' : 'Sắp hết'}</p>}
          </div>
        );
      })}
    </div>
  );
}

function Thumb({ image, name, onZoom }) {
  return image ? (
    <button onClick={() => onZoom(image)} className="shrink-0">
      <img src={image} alt={name} className="h-32 w-32 rounded-lg border border-slate-200 object-cover" />
    </button>
  ) : (
    <div className="flex h-32 w-32 shrink-0 flex-col items-center justify-center gap-1 rounded-lg bg-slate-50 text-xs text-slate-400">
      <ImageOff className="h-5 w-5" /> Chưa có ảnh
    </div>
  );
}

export default function UniformsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === ROLES.ADMIN;
  const scope = useScope();
  const allFacilityNames = useFacilityNames();
  const facilityNames = useMemo(() => allFacilityNames.filter((n) => scopeAllows(scope, n)), [allFacilityNames, scope]);

  const [view, setView] = useState(isAdmin ? 'STOCK' : 'HOLDINGS');
  const [type, setType] = useState('STUDENT');
  const [facility, setFacility] = useState('');

  const [stock, setStock] = useState([]);
  const [holdings, setHoldings] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [handoverUniform, setHandoverUniform] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [revoking, setRevoking] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [h, hist, st] = await Promise.all([
        uniformApi.holdings(),
        uniformApi.handovers(),
        isAdmin ? uniformApi.list() : Promise.resolve([]),
      ]);
      setHoldings(h);
      setHistory(hist);
      setStock(st);
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được dữ liệu đồng phục'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const stockShown = useMemo(() => stock.filter((u) => u.type === type), [stock, type]);
  const holdShown = useMemo(
    () => holdings.filter((h) => scopeAllows(scope, h.facilityName) && h.type === type && (!facility || h.facilityName === facility)),
    [holdings, scope, type, facility]
  );
  const historyShown = useMemo(
    () => history.filter((h) => scopeAllows(scope, h.facilityName) && h.type === type && (!facility || h.facilityName === facility)),
    [history, scope, type, facility]
  );

  const pending = useMemo(
    () => history.filter((h) => h.status === 'PENDING' && scopeAllows(scope, h.facilityName)),
    [history, scope]
  );
  const myPending = useMemo(() => pending.filter(canConfirm), [pending]); // eslint-disable-line

  const centerTotal = useMemo(() => stock.filter((u) => u.type === type).reduce((s, u) => s + totalOf(u), 0), [stock, type]);
  const facilityTotal = useMemo(
    () => holdings.filter((h) => scopeAllows(scope, h.facilityName) && h.type === type).reduce((s, h) => s + h.total, 0),
    [holdings, scope, type]
  );

  const handleSave = async (payload) => {
    setSaving(true);
    try {
      if (editing) { await uniformApi.update(editing.id, payload); setToast('Đã cập nhật kho'); }
      else { await uniformApi.create(payload); setToast('Đã nhập đồng phục vào kho'); }
      setFormOpen(false);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e, 'Lưu thất bại'));
    } finally {
      setSaving(false);
    }
  };

  const handleHandover = async (payload) => {
    setSaving(true);
    try {
      await uniformApi.handover(payload);
      setToast(`Đã bàn giao cho ${payload.facilityName}`);
      setHandoverOpen(false);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e, 'Bàn giao thất bại'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await uniformApi.remove(deleting.id);
      setToast(`Đã xóa ${deleting.name}`);
      setDeleting(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await uniformApi.confirm(confirming.id);
      setToast('Đã xác nhận nhận đồng phục, số lượng đã cộng vào tồn của cơ sở');
      setConfirming(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
      setConfirming(null);
    } finally {
      setBusy(false);
    }
  };

  // function declaration (được hoist) nên dùng được ở bất kỳ đâu trong component
  function canConfirm(h) {
    return h.status === 'PENDING' && (isAdmin || !h.receiverId || !user?.id || h.receiverId === user.id);
  }

  const handleReject = async () => {
    if (!rejectReason.trim()) { setToast('Nhập lý do từ chối'); return; }
    setBusy(true);
    try {
      await uniformApi.reject(rejecting.id, rejectReason.trim());
      setToast('Đã từ chối phiếu, số lượng đã hoàn về kho trung tâm');
      setRejecting(null);
      setRejectReason('');
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    try {
      await uniformApi.revoke(revoking.id);
      setToast('Đã thu hồi phiếu bàn giao, số lượng đã hoàn về kho');
      setRevoking(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const views = [
    ...(isAdmin ? [{ key: 'STOCK', label: 'Kho trung tâm', icon: Warehouse }] : []),
    { key: 'HOLDINGS', label: 'Đang ở cơ sở', icon: Building2 },
    { key: 'HISTORY', label: 'Lịch sử bàn giao', icon: History },
  ];

  const handoverUniforms = stock.filter((u) => totalOf(u) > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý đồng phục</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin ? 'Kho trung tâm, bàn giao cho cơ sở và tồn tại từng cơ sở' : 'Đồng phục trung tâm bàn giao cho cơ sở của bạn – xác nhận khi đã nhận đủ'}
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => { setHandoverUniform(''); setHandoverOpen(true); }}
              disabled={handoverUniforms.length === 0 || facilityNames.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-fireball-500 bg-white px-4 py-2 text-sm font-medium text-fireball-600 hover:bg-orange-50 disabled:opacity-50"
            >
              <Send className="h-4 w-4" /> Bàn giao cho cơ sở
            </button>
            <button
              onClick={() => { setEditing(null); setFormOpen(true); }}
              className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600"
            >
              <Plus className="h-4 w-4" /> Nhập kho
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Object.entries(UNIFORM_TYPE).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setType(k)}
            className={`rounded-xl border bg-white p-4 text-left transition ${type === k ? 'border-fireball-500 ring-2 ring-orange-100' : 'border-slate-200 hover:border-slate-300'}`}
          >
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-800">{label}</p>
              <Shirt className="h-5 w-5 text-fireball-500" />
            </div>
            <p className="mt-2 text-sm text-slate-600">
              {isAdmin && <>Trung tâm giữ <b>{stock.filter((u) => u.type === k).reduce((s, u) => s + totalOf(u), 0)}</b> · </>}
              Đang ở cơ sở <b>{holdings.filter((h) => scopeAllows(scope, h.facilityName) && h.type === k).reduce((s, h) => s + h.total, 0)}</b> bộ
            </p>
            {pending.filter((p) => p.type === k).length > 0 && (
              <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
                {pending.filter((p) => p.type === k).length} phiếu chờ xác nhận
              </p>
            )}
          </button>
        ))}
      </div>

      {myPending.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span>Có <b>{myPending.length}</b> phiếu bàn giao đang chờ {isAdmin ? 'quản lý' : 'bạn'} xác nhận đã nhận.</span>
          <button
            onClick={() => { setType(myPending[0].type); setFacility(''); setView('HISTORY'); }}
            className="rounded-lg bg-amber-500 px-3 py-1.5 font-medium text-white hover:bg-amber-600"
          >
            Xem &amp; xác nhận
          </button>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {views.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setView(key)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                <Icon className="h-4 w-4" /> {label}
                {key === 'HISTORY' && pending.length > 0 && (
                  <span className="rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white">{pending.length}</span>
                )}
              </button>
            ))}
          </div>
          {view !== 'STOCK' && facilityNames.length > 1 && (
            <select value={facility} onChange={(e) => setFacility(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500">
              <option value="">Tất cả cơ sở</option>
              {facilityNames.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          )}
          <span className="ml-auto text-xs text-slate-500">
            {view === 'STOCK' ? `Trung tâm đang giữ: ${centerTotal} bộ` : `Tại cơ sở: ${facilityTotal} bộ`}
          </span>
        </div>

        {loading || !scope ? (
          <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
        ) : error ? (
          <div className="py-16 text-center text-sm text-red-600">
            {error} <button onClick={load} className="ml-2 font-medium underline">Thử lại</button>
          </div>
        ) : view === 'STOCK' ? (
          stockShown.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">Kho chưa có {UNIFORM_TYPE[type].toLowerCase()}. Bấm "Nhập kho" để thêm.</div>
          ) : (
            <div className="space-y-4 p-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Còn hàng</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Sắp hết (≤ {LOW_STOCK} bộ)</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Hết hàng</span>
              </div>
              {stockShown.map((u) => (
                <article key={u.id} className="flex flex-col gap-4 rounded-xl border border-slate-200 p-4 sm:flex-row">
                  <Thumb image={u.image} name={u.name} onZoom={setZoom} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-lg font-semibold text-slate-900">{u.name}</h3>
                        <p className="text-sm text-slate-600">Trung tâm đang giữ: <b className="text-slate-900">{totalOf(u)} bộ</b></p>
                        {u.note && <p className="mt-1 text-xs italic text-slate-500">{u.note}</p>}
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <button onClick={() => { setHandoverUniform(u.id); setHandoverOpen(true); }} disabled={totalOf(u) === 0} className="inline-flex items-center gap-1.5 rounded-lg bg-fireball-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-40">
                          <Send className="h-4 w-4" /> Bàn giao
                        </button>
                        <button onClick={() => { setEditing(u); setFormOpen(true); }} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                          <Pencil className="h-4 w-4" /> Sửa kho
                        </button>
                        <button onClick={() => setDeleting(u)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <SizeTiles sizes={u.sizes} />
                  </div>
                </article>
              ))}
            </div>
          )
        ) : view === 'HOLDINGS' ? (
          holdShown.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">Chưa có {UNIFORM_TYPE[type].toLowerCase()} nào được bàn giao cho cơ sở.</div>
          ) : (
            <div className="space-y-4 p-4">
              {holdShown.map((h) => (
                <article key={`${h.facilityName}-${h.uniformId}`} className="flex gap-4 rounded-xl border border-slate-200 p-4">
                  <Thumb image={h.image} name={h.name} onZoom={setZoom} />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-slate-900">{h.name}</h3>
                    <p className="text-xs text-slate-500">
                      {h.facilityName} · Tổng {h.total} bộ{h.lastHandoverDate && ` · nhận gần nhất ${fmtDate(h.lastHandoverDate)}`}
                    </p>
                    <SizeTiles sizes={h.sizes} warn={false} />
                  </div>
                </article>
              ))}
            </div>
          )
        ) : historyShown.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">Chưa có phiếu bàn giao nào.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Ngày</th>
                  <th className="px-4 py-3 font-medium">Đồng phục</th>
                  <th className="px-4 py-3 font-medium">Cơ sở nhận</th>
                  <th className="px-4 py-3 font-medium">Số lượng theo size</th>
                  <th className="px-4 py-3 font-medium">Người nhận (quản lý)</th>
                  <th className="px-4 py-3 font-medium">Trạng thái</th>
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyShown.map((h) => (
                  <tr key={h.id} className="align-top hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-700">{fmtDate(h.handoverDate)}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{h.uniformName}</td>
                    <td className="px-4 py-3 text-slate-700">{h.facilityName}</td>
                    <td className="px-4 py-3">
                      <SizeChips sizes={h.items} warn={false} />
                      <p className="mt-1 text-xs text-slate-500">Tổng {totalOf(h)} bộ</p>
                      {h.note && <p className="mt-0.5 text-xs italic text-slate-500">{h.note}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span className="block text-sm font-medium text-slate-800">{h.receiverName || '—'}</span>
                      {h.status !== 'PENDING' && h.receivedAt && <span className="block text-slate-500">Nhận lúc {new Date(h.receivedAt).toLocaleString('vi-VN')}</span>}
                      <span className="block text-slate-500">Quản lý {h.facilityName}</span>
                      <span className="mt-1 block text-slate-500">Người giao: {h.createdBy}</span>
                    </td>
                    <td className="px-4 py-3">
                      {h.status === 'REJECTED' ? (
                        <>
                          <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">Đã từ chối</span>
                          {h.rejectReason && <p className="mt-1 max-w-[200px] text-xs text-red-600">Lý do: {h.rejectReason}</p>}
                        </>
                      ) : h.status === 'PENDING' ? (
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">Chờ xác nhận</span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Đã nhận</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canConfirm(h) && (
                          <button onClick={() => setConfirming(h)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">
                            <CheckCircle2 className="h-4 w-4" /> Xác nhận đã nhận
                          </button>
                        )}
                        {canConfirm(h) && (
                          <button onClick={() => { setRejectReason(''); setRejecting(h); }} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50">
                            <XCircle className="h-4 w-4" /> Báo thiếu / sai
                          </button>
                        )}
                        {isAdmin && (
                          <button onClick={() => setRevoking(h)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Thu hồi về kho">
                            <Undo2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {isAdmin && (
        <>
          <UniformFormModal
            open={formOpen}
            initial={editing}
            defaultType={type}
            saving={saving}
            onSubmit={handleSave}
            onClose={() => setFormOpen(false)}
          />
          <UniformHandoverModal
            open={handoverOpen}
            uniforms={handoverUniforms}
            facilities={facilityNames}
            defaultUniformId={handoverUniform}
            saving={saving}
            onSubmit={handleHandover}
            onClose={() => setHandoverOpen(false)}
          />
          <ConfirmDialog
            open={!!deleting}
            title="Xóa đồng phục khỏi kho?"
            message={deleting ? `Xóa "${deleting.name}" khỏi kho trung tâm?` : ''}
            confirmText="Xóa"
            loading={busy}
            onConfirm={handleDelete}
            onCancel={() => setDeleting(null)}
          />
          <ConfirmDialog
            open={!!revoking}
            title="Thu hồi phiếu bàn giao?"
            message={revoking ? `Thu hồi ${totalOf(revoking)} bộ "${revoking.uniformName}" từ ${revoking.facilityName} về kho trung tâm?` : ''}
            confirmText="Thu hồi"
            loading={busy}
            onConfirm={handleRevoke}
            onCancel={() => setRevoking(null)}
          />
        </>
      )}

      <ConfirmDialog
        open={!!confirming}
        title="Xác nhận đã nhận đồng phục?"
        message={confirming ? `Xác nhận đã nhận đủ ${totalOf(confirming)} bộ "${confirming.uniformName}" cho ${confirming.facilityName}? Số lượng sẽ được cộng vào tồn của cơ sở.` : ''}
        confirmText="Đã nhận đủ"
        loading={busy}
        onConfirm={handleConfirm}
        onCancel={() => setConfirming(null)}
      />

      {rejecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">Từ chối phiếu bàn giao</h2>
            <p className="mt-1 text-sm text-slate-600">
              {totalOf(rejecting)} bộ "{rejecting.uniformName}" cho {rejecting.facilityName}. Số lượng sẽ hoàn về kho trung tâm để Admin bàn giao lại.
            </p>
            <label className="mt-3 block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Lý do</span>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                placeholder="VD: thiếu 3 bộ size 8, giao nhầm size 10..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500"
              />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setRejecting(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
              <button onClick={handleReject} disabled={busy} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">
                {busy ? 'Đang gửi...' : 'Từ chối phiếu'}
              </button>
            </div>
          </div>
        </div>
      )}

      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4" onClick={() => setZoom('')}>
          <button className="absolute right-4 top-4 text-white"><X className="h-6 w-6" /></button>
          <img src={zoom} alt="Đồng phục" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}

      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
