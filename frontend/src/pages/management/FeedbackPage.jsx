import React, { useEffect, useMemo, useState } from 'react';
import { MessageSquareWarning, Phone, CheckCircle2 } from 'lucide-react';
import feedbackApi, { FEEDBACK_CATEGORY, FEEDBACK_STATUS } from '../../api/feedbackApi';
import { getErrorMessage } from '../../utils/errors';

const formatDateTime = (v) =>
  v ? new Date(v).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '';

function FeedbackCard({ item, onSaved }) {
  const [status, setStatus] = useState(item.status);
  const [response, setResponse] = useState(item.response || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const st = FEEDBACK_STATUS[item.status] || FEEDBACK_STATUS.NEW;
  const changed = status !== item.status || response.trim() !== (item.response || '');

  const save = async () => {
    setSaving(true);
    setMsg('');
    try {
      await feedbackApi.update(item.id, { status, response: response.trim() || undefined });
      setMsg('Đã lưu');
      onSaved();
    } catch (e) {
      setMsg(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}>{st.label}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{FEEDBACK_CATEGORY[item.category] || 'Khác'}</span>
          </div>
          <h3 className="mt-2 font-semibold text-slate-900">{item.subject}</h3>
          <p className="mt-1 text-xs text-slate-500">
            {item.parentName}
            {item.parentPhone && (
              <a href={`tel:${item.parentPhone}`} className="ml-2 inline-flex items-center gap-1 hover:text-fireball-600">
                <Phone className="h-3 w-3" />{item.parentPhone}
              </a>
            )}
            <span className="ml-2">· {formatDateTime(item.createdAt)}</span>
          </p>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{item.content}</p>

      {item.response && (
        <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          <p className="flex items-center gap-1 text-xs font-medium"><CheckCircle2 className="h-3.5 w-3.5" /> Đã phản hồi bởi {item.respondedBy} · {formatDateTime(item.respondedAt)}</p>
          <p className="mt-1 whitespace-pre-line">{item.response}</p>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[180px_1fr_auto] sm:items-start">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500">
          {Object.entries(FEEDBACK_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <textarea
          rows={2}
          value={response}
          onChange={(e) => setResponse(e.target.value)}
          placeholder="Nhập phản hồi gửi tới phụ huynh..."
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500"
        />
        <div className="flex flex-col items-end gap-1">
          <button onClick={save} disabled={!changed || saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-50">
            {saving ? 'Đang lưu...' : 'Lưu'}
          </button>
          {msg && <span className="text-xs text-slate-500">{msg}</span>}
        </div>
      </div>
    </article>
  );
}

export default function FeedbackPage() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      setItems(await feedbackApi.list());
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được phản ánh'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const counts = useMemo(() => {
    const c = { '': items.length };
    items.forEach((i) => { c[i.status] = (c[i.status] || 0) + 1; });
    return c;
  }, [items]);

  const shown = filter ? items.filter((i) => i.status === filter) : items;
  const tabs = [{ key: '', label: 'Tất cả' }, ...Object.entries(FEEDBACK_STATUS).map(([k, v]) => ({ key: k, label: v.label }))];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Phản ánh từ phụ huynh</h1>
        <p className="mt-1 text-sm text-slate-500">Tiếp nhận, cập nhật trạng thái và phản hồi cho phụ huynh</p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 sm:inline-flex">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setFilter(t.key)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${filter === t.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {t.label} <span className="text-xs text-slate-400">({counts[t.key] || 0})</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
      ) : error ? (
        <div className="py-16 text-center text-sm text-red-600">{error}</div>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <MessageSquareWarning className="h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm text-slate-500">Chưa có phản ánh nào.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {shown.map((item) => <FeedbackCard key={`${item.id}-${item.updatedAt}`} item={item} onSaved={load} />)}
        </div>
      )}
    </div>
  );
}
