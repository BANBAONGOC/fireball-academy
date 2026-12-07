import React, { useEffect, useState } from 'react';
import { Send, CheckCircle2 } from 'lucide-react';
import parentApi from '../../api/parentApi';
import { FEEDBACK_CATEGORY, FEEDBACK_STATUS } from '../../api/feedbackApi';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/formatters';

const EMPTY = { category: 'CENTER', subject: '', content: '' };

export default function ParentFeedbackPage() {
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState(null); // { type, text }
  const [mine, setMine] = useState([]);

  const loadMine = () => parentApi.myFeedback().then(setMine).catch(() => {});
  useEffect(() => { loadMine(); }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.content.trim()) {
      setNotice({ type: 'error', text: 'Vui lòng nhập tiêu đề và nội dung' });
      return;
    }
    setSending(true);
    setNotice(null);
    try {
      await parentApi.sendFeedback({ ...form, subject: form.subject.trim(), content: form.content.trim() });
      setForm(EMPTY);
      setNotice({ type: 'success', text: 'Đã gửi phản ánh. Trung tâm sẽ phản hồi sớm nhất.' });
      loadMine();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Gửi thất bại') });
    } finally {
      setSending(false);
    }
  };

  const inputCls = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
        <h1 className="text-xl font-bold text-slate-900">Gửi phản ánh</h1>
        <p className="mt-1 text-sm text-slate-500">Mọi góp ý giúp trung tâm phục vụ các con tốt hơn.</p>

        {notice && (
          <div className={`mt-4 rounded-lg px-3 py-2 text-sm ${notice.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
            {notice.text}
          </div>
        )}

        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Vấn đề liên quan</span>
          <select className={inputCls} value={form.category} onChange={set('category')}>
            {Object.entries(FEEDBACK_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Tiêu đề *</span>
          <input className={inputCls} maxLength={150} value={form.subject} onChange={set('subject')} placeholder="Tóm tắt ngắn gọn" />
        </label>
        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nội dung *</span>
          <textarea rows={6} maxLength={2000} className={inputCls} value={form.content} onChange={set('content')} placeholder="Mô tả chi tiết vấn đề..." />
          <span className="mt-1 block text-right text-xs text-slate-400">{form.content.length}/2000</span>
        </label>
        <button type="submit" disabled={sending} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-fireball-500 py-2.5 text-sm font-semibold text-white hover:bg-fireball-600 disabled:opacity-60">
          <Send className="h-4 w-4" /> {sending ? 'Đang gửi...' : 'Gửi phản ánh'}
        </button>
      </form>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-3">
        <h2 className="font-semibold text-slate-800">Phản ánh đã gửi</h2>
        {mine.length === 0 ? (
          <p className="mt-6 text-center text-sm text-slate-500">Bạn chưa gửi phản ánh nào.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {mine.map((f) => {
              const st = FEEDBACK_STATUS[f.status] || FEEDBACK_STATUS.NEW;
              return (
                <li key={f.id} className="rounded-xl border border-slate-100 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-slate-800">{f.subject}</p>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}>{st.label}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{FEEDBACK_CATEGORY[f.category]} · {formatDate(f.createdAt)}</p>
                  <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{f.content}</p>
                  {f.response && (
                    <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
                      <p className="flex items-center gap-1 text-xs font-medium"><CheckCircle2 className="h-3.5 w-3.5" /> Trung tâm phản hồi</p>
                      <p className="mt-1 whitespace-pre-line">{f.response}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
