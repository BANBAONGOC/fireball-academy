import React, { useEffect, useMemo, useState } from 'react';
import { CircleCheck, Lock, MapPin, Send, Star } from 'lucide-react';
import homeApi from '../../api/homeApi';
import parentApi from '../../api/parentApi';
import { normalizeName } from '../../api/scheduleApi';
import { getErrorMessage } from '../../utils/errors';
import { ROLES } from '../../utils/roles';
import { EditBtn } from './EditContext.jsx';
import './coachReview.css';

const RATING_TEXT = ['', 'Rất không hài lòng', 'Chưa hài lòng', 'Bình thường', 'Hài lòng', 'Rất hài lòng'];
const EMPTY = { facility: '', coach: '', rating: 0, comment: '', fullName: '', phone: '' };

const coachesOf = (f) => [...new Map(f.sessions.flatMap((s) => s.coaches).map((c) => [c.name, c])).values()];

/** Đánh giá HLV ngay trên trang chủ; con tập sân nào chỉ đánh giá được HLV sân đó (backend đối chiếu hồ sơ học viên). Chỉ gửi đi, không hiện đánh giá của ai; Admin xem ở trang Đánh giá. */
export default function CoachReview({ facilities, texts, user, Avatar }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState('');
  const isParent = user?.role === ROLES.PARENT;
  const [mine, setMine] = useState(null); // phụ huynh đã đăng nhập: các sân con đang tập
  const all = useMemo(() => facilities.map((f) => ({ name: f.name, coaches: coachesOf(f) })).filter((f) => f.coaches.length), [facilities]);
  const options = useMemo(() => (isParent ? all.filter((f) => mine?.some((m) => normalizeName(m) === normalizeName(f.name))) : all), [all, isParent, mine]);

  useEffect(() => {
    if (!isParent) return undefined;
    let alive = true;
    parentApi.reviewFacilities().then((list) => { if (alive) setMine(list); }).catch(() => { if (alive) setMine([]); });
    return () => { alive = false; };
  }, [isParent]);
  useEffect(() => { // chỉ có một sân thì chọn sẵn
    if (isParent && options.length === 1) setForm((f) => (f.facility ? f : { ...f, facility: options[0].name }));
  }, [isParent, options]);

  const coaches = options.find((f) => f.name === form.facility)?.coaches || [];

  const set = (key, value) => {
    setError('');
    setForm((f) => ({ ...f, [key]: value, ...(key === 'facility' ? { coach: '' } : {}) }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = (!form.facility && 'Vui lòng chọn sân con đang tập')
      || (!form.coach && 'Vui lòng chọn huấn luyện viên')
      || (!form.rating && 'Vui lòng chọn số sao')
      || (!isParent && !form.fullName.trim() && 'Vui lòng nhập họ tên')
      || (!isParent && !/^0\d{9}$/.test(form.phone) && 'Số điện thoại gồm 10 số, bắt đầu bằng 0');
    if (problem) {
      setError(problem);
      return;
    }
    setSending(true);
    setError('');
    try {
      await homeApi.sendReview({ facilityName: form.facility, coachName: form.coach, rating: form.rating, comment: form.comment.trim(), ...(isParent ? {} : { fullName: form.fullName.trim(), phone: form.phone }) });
      setDone(form.coach);
      setForm((f) => ({ ...EMPTY, facility: f.facility, fullName: f.fullName, phone: f.phone }));
    } catch (err) {
      setError(getErrorMessage(err, 'Gửi đánh giá thất bại'));
    } finally {
      setSending(false);
    }
  };

  if (!all.length) return null;
  return (
    <section id="danh-gia" className="cr">
      <div className="cr-intro">
        <h2>{texts.reviewTitle}</h2>
        <p>{texts.reviewText}</p>
        <p className="cr-private"><MapPin aria-hidden="true" />Con tập ở sân nào thì đánh giá huấn luyện viên của sân đó.</p>
        <p className="cr-private"><Lock aria-hidden="true" />Đánh giá được gửi kín, chỉ ban quản trị trung tâm xem được.</p>
        <EditBtn label="Sửa chữ" action={{ type: 'texts', title: 'Sửa phần đánh giá HLV', keys: ['reviewTitle', 'reviewText'] }} />
      </div>

      {isParent && mine && !options.length ? (
        <div className="cr-form cr-done">
          <h3>Chưa tìm thấy sân con đang tập</h3>
          <p>Hồ sơ học viên chưa khớp với số điện thoại của bạn. Hãy gọi trung tâm để cập nhật, sau đó bạn sẽ đánh giá được huấn luyện viên của con.</p>
        </div>
      ) : done ? (
        <div className="cr-form cr-done" role="status">
          <CircleCheck aria-hidden="true" />
          <h3>Cảm ơn bạn đã gửi đánh giá</h3>
          <p>Trung tâm đã nhận được ý kiến của bạn về huấn luyện viên {done}.</p>
          <button type="button" className="hp-btn hp-btn-dark" onClick={() => setDone('')}><span>Đánh giá HLV khác</span></button>
        </div>
      ) : (
        <form className="cr-form" onSubmit={submit} noValidate>
          <label className="cr-field">
            <span>Sân con đang tập</span>
            <select name="facility" value={form.facility} onChange={(e) => set('facility', e.target.value)}>
              <option value="">Chọn sân</option>
              {options.map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}
            </select>
          </label>

          {coaches.length > 0 && (
            <fieldset>
              <legend>Huấn luyện viên</legend>
              <div className="cr-coaches">
                {coaches.map((c) => (
                  <label key={c.name}>
                    <input type="radio" name="coach" checked={form.coach === c.name} onChange={() => set('coach', c.name)} />
                    <Avatar person={c} /><span>{c.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset>
            <legend>Mức độ hài lòng</legend>
            <div className="cr-stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className={n <= form.rating ? 'is-on' : undefined}>
                  <input type="radio" name="rating" checked={form.rating === n} onChange={() => set('rating', n)} aria-label={`${n} sao, ${RATING_TEXT[n]}`} />
                  <Star aria-hidden="true" />
                </label>
              ))}
              <b>{RATING_TEXT[form.rating]}</b>
            </div>
          </fieldset>

          <label className="cr-field">
            <span>Nhận xét (không bắt buộc)</span>
            <textarea name="comment" rows={3} maxLength={1000} value={form.comment} onChange={(e) => set('comment', e.target.value)} />
          </label>

          {!isParent && (
            <div className="cr-pair">
              <label className="cr-field"><span>Họ tên của bạn</span><input name="fullName" autoComplete="name" maxLength={100} value={form.fullName} onChange={(e) => set('fullName', e.target.value)} /></label>
              <label className="cr-field"><span>SĐT đã đăng ký với trung tâm</span><input name="phone" type="tel" inputMode="numeric" autoComplete="tel" value={form.phone} onChange={(e) => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} /></label>
            </div>
          )}

          {error && <p className="cr-error" role="alert">{error}</p>}
          <button type="submit" className="hp-btn" disabled={sending}><span><Send aria-hidden="true" />{sending ? 'Đang gửi...' : 'Gửi đánh giá'}</span></button>
        </form>
      )}
    </section>
  );
}
