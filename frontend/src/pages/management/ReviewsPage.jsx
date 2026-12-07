import React, { useEffect, useMemo, useState } from 'react';
import { Star, ShieldCheck, Trash2 } from 'lucide-react';
import reviewApi from '../../api/reviewApi';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import StarRating from '../../components/common/StarRating.jsx';
import { ROLE_BADGE, ROLE_LABEL } from '../../utils/roles';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/formatters';

export default function ReviewsPage() {
  const [summary, setSummary] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [target, setTarget] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = () => {
    Promise.all([reviewApi.summary(), reviewApi.list()])
      .then(([s, r]) => {
        setSummary(s);
        setReviews(r);
      })
      .catch((e) => setError(getErrorMessage(e, 'Không tải được đánh giá')))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const remove = async () => {
    setRemoving(true);
    try {
      await reviewApi.remove(deleting.id);
      load();
    } catch (e) {
      setError(getErrorMessage(e, 'Xóa đánh giá thất bại'));
    } finally {
      setRemoving(false);
      setDeleting(null);
    }
  };

  const shown = useMemo(() => (target ? reviews.filter((r) => r.targetUserId === target) : reviews), [reviews, target]);
  const overall = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : '—';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Đánh giá HLV & Quản lý</h1>
          <p className="mt-1 text-sm text-slate-500">Đánh giá do phụ huynh và khách trên trang chủ gửi</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
          <ShieldCheck className="h-3.5 w-3.5" /> Bảo mật – chỉ Quản trị viên xem được
        </span>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
      ) : error ? (
        <div className="py-16 text-center text-sm text-red-600">{error}</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">Điểm trung bình toàn trung tâm</p>
              <p className="mt-2 flex items-center gap-2 text-3xl font-bold text-slate-900">
                {overall} <Star className="h-6 w-6 fill-amber-400 text-amber-400" />
              </p>
              <p className="mt-1 text-xs text-slate-500">{reviews.length} lượt đánh giá</p>
            </div>
            {summary.map((s) => (
              <button
                key={s.targetUserId}
                onClick={() => setTarget(target === s.targetUserId ? '' : s.targetUserId)}
                className={`rounded-xl border bg-white p-5 text-left transition ${target === s.targetUserId ? 'border-fireball-500 ring-2 ring-orange-100' : 'border-slate-200 hover:border-slate-300'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-slate-800">{s.targetName}</p>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${ROLE_BADGE[s.targetRole]}`}>{ROLE_LABEL[s.targetRole]}</span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-2xl font-bold text-slate-900">{s.average}</span>
                  <StarRating value={s.average} size="sm" />
                </div>
                <p className="mt-1 text-xs text-slate-500">{s.count} lượt đánh giá</p>
              </button>
            ))}
          </div>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-800">
                {target ? `Đánh giá cho ${summary.find((s) => s.targetUserId === target)?.targetName}` : 'Tất cả đánh giá'}
              </h2>
              {target && <button onClick={() => setTarget('')} className="text-sm font-medium text-fireball-600">Xem tất cả</button>}
            </div>
            {shown.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">Chưa có đánh giá nào.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {shown.map((r) => (
                  <li key={r.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <StarRating value={r.rating} size="sm" />
                        <span className="text-sm font-medium text-slate-800">→ {r.targetName}{r.facilityName && <span className="font-normal text-slate-500">, {r.facilityName}</span>}</span>
                      </div>
                      <span className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {r.guest && <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800">Khách, chưa đăng nhập</span>}
                        {r.parentName}{r.phone && `, ${r.phone}`} · {formatDate(r.createdAt)}
                        <button type="button" onClick={() => setDeleting(r)} title="Xóa đánh giá" className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                      </span>
                    </div>
                    {r.comment && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <ConfirmDialog open={!!deleting} title="Xóa đánh giá?" message={deleting ? `Xóa đánh giá của ${deleting.parentName} cho ${deleting.targetName}? Điểm trung bình sẽ được tính lại.` : ''} confirmText="Xóa đánh giá" loading={removing} onConfirm={remove} onCancel={() => setDeleting(null)} />
        </>
      )}
    </div>
  );
}
