import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import paymentApi, { MAX_PROOF_BYTES, MAX_PROOF_IMAGES } from '../../api/paymentApi';
import { getErrorMessage } from '../../utils/errors';
import { formatCurrency } from '../../utils/formatters';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';

/** Kiểm tra nhanh phía trình duyệt (server vẫn kiểm tra lại nội dung ảnh). Trả về { ok: File[], error } */
export function pickImages(fileList, currentCount) {
  const ok = [];
  let error = '';
  Array.from(fileList || []).forEach((f) => {
    if (!f.type.startsWith('image/')) { error = `"${f.name}" không phải ảnh`; return; }
    if (f.size > MAX_PROOF_BYTES) { error = `"${f.name}" lớn hơn 5MB`; return; }
    if (currentCount + ok.length >= MAX_PROOF_IMAGES) { error = `Tối đa ${MAX_PROOF_IMAGES} ảnh`; return; }
    ok.push(f);
  });
  return { ok, error };
}

/** Ảnh đã lưu trên server (tải qua axios để có token). */
function SavedThumb({ paymentId, file, onRemove, disabled }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let alive = true;
    let objectUrl = '';
    setUrl('');
    setFailed(false);
    paymentApi.fetchProof(paymentId, file.id)
      .then((blob) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [paymentId, file.id]);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      <button type="button" onClick={() => url && window.open(url, '_blank', 'noopener')} className="block h-32 w-full bg-slate-50" title="Bấm để xem ảnh lớn">
        {url ? <img src={url} alt={file.name} className="h-full w-full object-cover" /> : (
          <span className="flex h-full items-center justify-center text-xs text-slate-400">{failed ? 'Không tải được ảnh' : 'Đang tải...'}</span>
        )}
      </button>
      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
        <span className="truncate text-xs text-slate-600" title={file.name}>{file.name}</span>
        {confirming ? (
          <span className="flex shrink-0 gap-1 text-xs">
            <button type="button" disabled={disabled} onClick={() => onRemove(file)} className="font-medium text-red-600 hover:underline">Xóa</button>
            <button type="button" onClick={() => setConfirming(false)} className="text-slate-500 hover:underline">Hủy</button>
          </span>
        ) : (
          <button type="button" disabled={disabled} onClick={() => setConfirming(true)} className="shrink-0 text-slate-400 hover:text-red-600" title="Xóa ảnh">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Ảnh vừa chọn, chưa tải lên (dùng khi đang đăng ký khóa). */
function PendingThumb({ file, onRemove }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className="overflow-hidden rounded-lg border border-dashed border-slate-300">
      <div className="h-32 bg-slate-50">{url && <img src={url} alt={file.name} className="h-full w-full object-cover" />}</div>
      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
        <span className="truncate text-xs text-slate-600" title={file.name}>{file.name}</span>
        <button type="button" onClick={onRemove} className="shrink-0 text-slate-400 hover:text-red-600" title="Bỏ ảnh"><Trash2 className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

/** Khung chọn ảnh chuyển khoản trước khi lưu (chưa có khoản học phí trên server). */
export function PendingProofPicker({ files, onChange, label = 'Ảnh chuyển khoản' }) {
  const inputRef = useRef(null);
  const [error, setError] = useState('');

  const handlePick = (e) => {
    const { ok, error: err } = pickImages(e.target.files, files.length);
    e.target.value = '';
    setError(err);
    if (ok.length) onChange([...files, ...ok]);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-700">{label} <span className="font-normal text-slate-400">(không bắt buộc)</span></span>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={files.length >= MAX_PROOF_IMAGES} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          <ImagePlus className="h-4 w-4" /> Thêm ảnh
        </button>
        <input ref={inputRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={handlePick} />
      </div>
      {files.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-3 text-center text-xs text-slate-500">
          Chụp màn hình giao dịch, biên lai hoặc phiếu thu (JPG, PNG, WEBP, GIF; tối đa {MAX_PROOF_IMAGES} ảnh, mỗi ảnh ≤ 5MB). Có thể bỏ trống và bổ sung sau ở bảng học phí.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {files.map((f, i) => <PendingThumb key={`${f.name}-${i}`} file={f} onRemove={() => onChange(files.filter((_, idx) => idx !== i))} />)}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}

/**
 * Xem / thêm / xóa ảnh chuyển khoản và sửa mã giao dịch của một khoản học phí đã có.
 * onChanged(payment) được gọi sau mỗi thay đổi để trang học phí cập nhật lại.
 */
export function ProofModal({ payment, onClose, onChanged }) {
  const [current, setCurrent] = useState(payment);
  const [transferRef, setTransferRef] = useState(payment.transferRef || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const inputRef = useRef(null);
  const files = current.proofFiles || [];

  const apply = (p) => { setCurrent(p); onChanged?.(p); };

  const handlePick = async (e) => {
    const { ok, error: err } = pickImages(e.target.files, files.length);
    e.target.value = '';
    setError(err);
    setInfo('');
    if (!ok.length) return;
    setBusy(true);
    try {
      let latest = current;
      for (const f of ok) {
        // eslint-disable-next-line no-await-in-loop
        latest = await paymentApi.uploadProof(current.id, f);
      }
      apply(latest);
    } catch (ex) {
      setError(getErrorMessage(ex, 'Tải ảnh lên thất bại'));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (file) => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      apply(await paymentApi.removeProof(current.id, file.id));
    } catch (ex) {
      setError(getErrorMessage(ex, 'Xóa ảnh thất bại'));
    } finally {
      setBusy(false);
    }
  };

  const saveRef = async () => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      apply(await paymentApi.updateStatus(current.id, { transferRef }));
      setInfo('Đã lưu mã giao dịch');
    } catch (ex) {
      setError(getErrorMessage(ex, 'Lưu mã giao dịch thất bại'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{payment.method === 'CASH' ? 'Ảnh biên lai / phiếu thu' : 'Thông tin chuyển khoản'}</h2>
            <p className="text-xs text-slate-500">{current.studentName} · {formatCurrency(current.amount)}</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-4 overflow-y-auto px-6 py-5">
          {current.method !== 'CASH' && (
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Mã giao dịch / nội dung chuyển khoản</span>
            <div className="flex gap-2">
              <input
                value={transferRef}
                maxLength={100}
                onChange={(e) => setTransferRef(e.target.value)}
                placeholder="VD: FT26112312345 – NGUYEN VAN A HOC PHI"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100"
              />
              <button type="button" disabled={busy || transferRef.trim() === (current.transferRef || '')} onClick={saveRef} className="shrink-0 rounded-lg bg-fireball-500 px-3 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-50">Lưu</button>
            </div>
          </label>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-700">Ảnh chuyển khoản / biên lai ({files.length}/{MAX_PROOF_IMAGES})</span>
              <button type="button" onClick={() => inputRef.current?.click()} disabled={busy || files.length >= MAX_PROOF_IMAGES} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                <ImagePlus className="h-4 w-4" /> {busy ? 'Đang xử lý...' : 'Thêm ảnh'}
              </button>
              <input ref={inputRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={handlePick} />
            </div>
            {files.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">Chưa có ảnh cho khoản này.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {files.map((f) => <SavedThumb key={f.id} paymentId={current.id} file={f} disabled={busy} onRemove={handleRemove} />)}
              </div>
            )}
          </div>
          {info && <p className="text-xs text-emerald-600">{info}</p>}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>

        <div className="flex justify-end border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Đóng</button>
        </div>
      </div>
    </div>
  );
}
