import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Lock, Send } from 'lucide-react';
import parentApi from '../../api/parentApi';
import StarRating from '../../components/common/StarRating.jsx';
import { getErrorMessage } from '../../utils/errors';
import { ROLE_BADGE } from '../../utils/roles';
import { initialsOf } from '../../layouts/Header.jsx';

const RATING_TEXT = { 1: 'Rất không hài lòng', 2: 'Chưa hài lòng', 3: 'Bình thường', 4: 'Hài lòng', 5: 'Rất hài lòng' };

export default function ParentReviewPage() {
  const [params] = useSearchParams();
  const [staff, setStaff] = useState([]);
  const [targetId, setTargetId] = useState(params.get('target') || '');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    parentApi.staff().then((list) => setStaff(list.filter((s) => s.canReview))).catch((e) => setNotice({ type: 'error', text: getErrorMessage(e) }));
  }, []);

  const target = staff.find((s) => s.id === targetId);

  const submit = async (e) => {
    e.preventDefault();
    if (!targetId) return setNotice({ type: 'error', text: 'Vui lòng chọn HLV hoặc Quản lý muốn đánh giá' });
    if (!rating) return setNotice({ type: 'error', text: 'Vui lòng chọn số sao' });
    setSending(true);
    setNotice(null);
    try {
      const res = await parentApi.sendReview({ targetUserId: targetId, rating, comment: comment.trim() });
      setNotice({ type: 'success', text: res?.message || 'Cảm ơn bạn đã gửi đánh giá!' });
      setRating(0);
      setComment('');
      setTargetId('');
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Gửi đánh giá thất bại') });
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Đánh giá HLV & Quản lý</h1>
        <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
          <Lock className="h-3.5 w-3.5" /> Đánh giá được gửi kín – chỉ Ban quản trị trung tâm xem được.
        </p>
      </div>

      {notice && (
        <div className={`rounded-lg px-4 py-3 text-sm ${notice.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{notice.text}</div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-700">1. Chọn HLV hoặc quản lý ở sân con đang tập</h2>
        {staff.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">Bạn chỉ đánh giá được HLV và quản lý ở sân con đang tập. Hiện chưa tìm thấy hồ sơ học viên theo số điện thoại của bạn, hãy gọi trung tâm để cập nhật.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {staff.map((s) => (
              <button
                type="button"
                key={s.id}
                onClick={() => setTargetId(s.id)}
                className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                  targetId === s.id ? 'border-fireball-500 bg-orange-50 ring-2 ring-orange-100' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-sm font-semibold text-fireball-600 ring-1 ring-orange-100">{initialsOf(s.fullName)}</div>
                <div>
                  <p className="text-sm font-medium text-slate-800">{s.fullName}</p>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${ROLE_BADGE[s.role]}`}>{s.roleLabel}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-700">2. Mức độ hài lòng {target && <span className="font-normal text-slate-500">với {target.fullName}</span>}</h2>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <StarRating value={rating} onChange={setRating} size="lg" />
          {rating > 0 && <span className="text-sm font-medium text-amber-600">{RATING_TEXT[rating]}</span>}
        </div>

        <h2 className="mt-6 text-sm font-semibold text-slate-700">3. Nhận xét (không bắt buộc)</h2>
        <textarea
          rows={4}
          maxLength={1000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Chia sẻ cảm nhận của bạn..."
          className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100"
        />
        <button type="submit" disabled={sending} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-fireball-600 disabled:opacity-60">
          <Send className="h-4 w-4" /> {sending ? 'Đang gửi...' : 'Gửi đánh giá'}
        </button>
      </section>
    </form>
  );
}
