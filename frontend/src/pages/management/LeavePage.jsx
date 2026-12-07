import React, { useEffect, useMemo, useState } from 'react';
import { Plus, CalendarX, X, Paperclip, Check, Ban } from 'lucide-react';
import leaveApi, { LEAVE_TYPE, LEAVE_STATUS } from '../../api/leaveApi';
import { useFacilityNames } from '../../api/facilityApi';
import { useScope } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../utils/roles';
import { getErrorMessage } from '../../utils/errors';
import LeaveFormModal from '../../components/leave/LeaveFormModal.jsx';

const fmt = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const fmtTime = (t) => (t ? new Date(t).toLocaleString('vi-VN') : '');
const ROLE_LABEL = { COACH: 'HLV', MANAGER: 'Quản lý' };

function StatusBadge({ status }) {
  const s = LEAVE_STATUS[status] || { label: status, cls: 'bg-slate-100 text-slate-600' };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${s.cls}`}>{s.label}</span>;
}

function LeaveTable({ rows, showPerson, onOpen, empty }) {
  if (rows.length === 0) return <div className="py-16 text-center text-sm text-slate-500">{empty}</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
          <tr>
            {showPerson && <th className="px-4 py-3 font-medium">Người xin nghỉ</th>}
            <th className="px-4 py-3 font-medium">Cơ sở</th>
            <th className="px-4 py-3 font-medium">Loại</th>
            <th className="px-4 py-3 font-medium">Thời gian nghỉ</th>
            <th className="px-4 py-3 font-medium">Lý do</th>
            <th className="px-4 py-3 font-medium">Trạng thái</th>
            <th className="px-4 py-3 font-medium">Gửi lúc</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((l) => (
            <tr key={l.id} onClick={() => onOpen(l)} className="cursor-pointer align-top hover:bg-orange-50">
              {showPerson && (
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{l.userName}</p>
                  <p className="text-xs text-slate-500">{ROLE_LABEL[l.role]}</p>
                </td>
              )}
              <td className="px-4 py-3 text-slate-700">{l.facilityName}</td>
              <td className="px-4 py-3 text-slate-700">{LEAVE_TYPE[l.leaveType]}</td>
              <td className="px-4 py-3 text-slate-800">
                {fmt(l.fromDate)}{l.fromDate !== l.toDate && ` – ${fmt(l.toDate)}`}
                <p className="text-xs text-slate-500">{l.days} ngày</p>
              </td>
              <td className="max-w-[260px] px-4 py-3 text-slate-600">
                <p className="line-clamp-2">{l.reason}</p>
                {l.imageCount > 0 && <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500"><Paperclip className="h-3 w-3" /> {l.imageCount} ảnh minh chứng</p>}
              </td>
              <td className="px-4 py-3"><StatusBadge status={l.status} /></td>
              <td className="px-4 py-3 text-xs text-slate-500">{fmtTime(l.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function LeavePage() {
  const { user } = useAuth();
  const role = user?.role;
  const isAdmin = role === ROLES.ADMIN;
  const canRequest = role === ROLES.COACH || role === ROLES.MANAGER;
  const canReview = role === ROLES.ADMIN || role === ROLES.MANAGER;

  const scope = useScope();
  const allFacilities = useFacilityNames();
  const myFacilities = scope && !scope.all ? scope.facilities : allFacilities;

  const [view, setView] = useState(isAdmin ? 'REVIEW' : 'MINE');
  const [mine, setMine] = useState([]);
  const [review, setReview] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null); // đơn đang xem (đầy đủ, có ảnh)
  const [detailLoading, setDetailLoading] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [m, r] = await Promise.all([
        canRequest ? leaveApi.mine() : Promise.resolve([]),
        canReview ? leaveApi.review() : Promise.resolve([]),
      ]);
      setMine(m);
      setReview(r);
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được danh sách đơn xin nghỉ'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (role) load(); }, [role]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const pendingReview = useMemo(() => review.filter((l) => l.status === 'PENDING').length, [review]);
  const reviewShown = useMemo(
    () => review.filter((l) => (!statusFilter || l.status === statusFilter) && (!facilityFilter || l.facilityName === facilityFilter)),
    [review, statusFilter, facilityFilter]
  );
  const reviewFacilities = useMemo(() => [...new Set(review.map((l) => l.facilityName))], [review]);

  const open = async (l) => {
    setNote('');
    setDetail(l);
    setDetailLoading(true);
    try {
      setDetail(await leaveApi.get(l.id));
    } catch (e) {
      setToast(getErrorMessage(e, 'Không tải được chi tiết đơn'));
    } finally {
      setDetailLoading(false);
    }
  };

  const submit = async (payload) => {
    setSaving(true);
    try {
      await leaveApi.create(payload);
      setToast('Đã gửi đơn xin nghỉ, chờ duyệt');
      setFormOpen(false);
      setView('MINE');
      await load();
    } catch (e) {
      setToast(getErrorMessage(e, 'Gửi đơn thất bại'));
    } finally {
      setSaving(false);
    }
  };

  const act = async (fn, okMsg) => {
    setBusy(true);
    try {
      await fn();
      setToast(okMsg);
      setDetail(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const isMine = detail && detail.userId === user?.id;
  const canDecide = detail && !isMine && detail.status === 'PENDING' && canReview
    && (isAdmin || detail.role === 'COACH');
  const canCancel = detail && (isMine || (!user?.id && mine.some((m) => m.id === detail.id)))
    && (detail.status === 'PENDING' || (detail.status === 'APPROVED' && detail.fromDate > new Date().toISOString().slice(0, 10)));

  const views = [
    ...(canRequest ? [{ key: 'MINE', label: 'Đơn của tôi' }] : []),
    ...(canReview ? [{ key: 'REVIEW', label: isAdmin ? 'Duyệt đơn' : 'Đơn của HLV', badge: pendingReview }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Nghỉ phép</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? 'Duyệt đơn xin nghỉ của quản lý và HLV, xem lịch sử nghỉ phép của tất cả cơ sở'
              : role === ROLES.MANAGER
                ? 'Gửi đơn xin nghỉ của bạn (Admin duyệt) và duyệt đơn xin nghỉ của HLV cơ sở mình'
                : 'Gửi đơn xin nghỉ kèm ảnh minh chứng, quản lý cơ sở sẽ duyệt'}
          </p>
        </div>
        {canRequest && (
          <button onClick={() => setFormOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600">
            <Plus className="h-4 w-4" /> Xin nghỉ phép
          </button>
        )}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          {views.length > 1 && (
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
              {views.map((v) => (
                <button key={v.key} onClick={() => setView(v.key)} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === v.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                  {v.label}
                  {v.badge > 0 && <span className="rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white">{v.badge}</span>}
                </button>
              ))}
            </div>
          )}
          {view === 'REVIEW' && (
            <>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500">
                <option value="">Mọi trạng thái</option>
                {Object.entries(LEAVE_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
              {reviewFacilities.length > 1 && (
                <select value={facilityFilter} onChange={(e) => setFacilityFilter(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500">
                  <option value="">Tất cả cơ sở</option>
                  {reviewFacilities.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              )}
            </>
          )}
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Đang tải...</div>
        ) : error ? (
          <div className="py-16 text-center text-sm text-red-600">{error} <button onClick={load} className="ml-2 font-medium underline">Thử lại</button></div>
        ) : view === 'MINE' ? (
          <LeaveTable rows={mine} onOpen={open} empty={<><CalendarX className="mx-auto mb-2 h-10 w-10 text-slate-300" />Bạn chưa gửi đơn xin nghỉ nào.</>} />
        ) : (
          <LeaveTable rows={reviewShown} showPerson onOpen={open} empty="Không có đơn xin nghỉ nào." />
        )}
      </section>

      <LeaveFormModal open={formOpen} facilities={myFacilities} saving={saving} onSubmit={submit} onClose={() => setFormOpen(false)} />

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-lg font-semibold text-slate-900">Đơn xin nghỉ phép</h2>
              <button onClick={() => setDetail(null)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3 p-5 text-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-slate-900">{detail.userName}</p>
                  <p className="text-xs text-slate-500">{ROLE_LABEL[detail.role]} · {detail.facilityName}</p>
                </div>
                <StatusBadge status={detail.status} />
              </div>
              <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
                <div><dt className="text-xs text-slate-500">Loại nghỉ</dt><dd className="font-medium text-slate-800">{LEAVE_TYPE[detail.leaveType]}</dd></div>
                <div><dt className="text-xs text-slate-500">Thời gian</dt><dd className="font-medium text-slate-800">{fmt(detail.fromDate)}{detail.fromDate !== detail.toDate && ` – ${fmt(detail.toDate)}`} ({detail.days} ngày)</dd></div>
              </dl>
              <div>
                <p className="text-xs text-slate-500">Lý do</p>
                <p className="whitespace-pre-wrap text-slate-800">{detail.reason}</p>
              </div>
              <div>
                <p className="mb-1 text-xs text-slate-500">Hình ảnh minh chứng</p>
                {detailLoading ? (
                  <p className="text-slate-400">Đang tải ảnh...</p>
                ) : detail.images?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {detail.images.map((src, i) => (
                      <button key={i} type="button" onClick={() => setZoom(src)}>
                        <img src={src} alt={`Minh chứng ${i + 1}`} className="h-24 w-24 rounded-lg border border-slate-200 object-cover" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400">Không đính kèm ảnh.</p>
                )}
              </div>
              {detail.reviewedBy && (
                <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  {detail.status === 'APPROVED' ? 'Duyệt' : 'Từ chối'} bởi <b>{detail.reviewedBy}</b> lúc {fmtTime(detail.reviewedAt)}
                  {detail.reviewNote && <p className="mt-1 text-sm text-slate-700">“{detail.reviewNote}”</p>}
                </div>
              )}

              {canDecide && (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Ghi chú (bắt buộc khi từ chối)" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500" />
                  <div className="flex justify-end gap-2">
                    <button disabled={busy} onClick={() => (note.trim() ? act(() => leaveApi.reject(detail.id, note.trim()), 'Đã từ chối đơn') : setToast('Nhập lý do từ chối'))} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">
                      <Ban className="h-4 w-4" /> Từ chối
                    </button>
                    <button disabled={busy} onClick={() => act(() => leaveApi.approve(detail.id, note.trim()), 'Đã duyệt đơn nghỉ phép')} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
                      <Check className="h-4 w-4" /> Duyệt đơn
                    </button>
                  </div>
                </div>
              )}
              {canCancel && (
                <div className="flex justify-end border-t border-slate-100 pt-3">
                  <button disabled={busy} onClick={() => act(() => leaveApi.cancel(detail.id), 'Đã hủy đơn xin nghỉ')} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">Hủy đơn</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {zoom && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 p-4" onClick={() => setZoom('')}>
          <button className="absolute right-4 top-4 text-white"><X className="h-6 w-6" /></button>
          <img src={zoom} alt="Minh chứng" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}

      {toast && <div className="fixed bottom-6 right-6 z-[70] rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
