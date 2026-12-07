import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUp, ImagePlus, Trash2, X } from 'lucide-react';
import homeApi from '../../api/homeApi';
import { imageUrl } from '../../pages/home/homeDefaults';
import { getErrorMessage } from '../../utils/errors';
import { shrinkImage } from '../../utils/imageResize';
import './homeEdit.css';

const ACCEPT = 'image/jpeg,image/png,image/webp';
const messageOf = (err, fallback) => (err.isAxiosError ? getErrorMessage(err, fallback) : err.message);

/** Lớp phủ nằm trên mọi thứ của trang chủ, kể cả khung chi tiết sân đang mở */
export function Layer({ label, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return createPortal(
    <dialog ref={ref} className="he-layer" aria-label={label} onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}>{children}</dialog>,
    document.body,
  );
}

/** Nút chọn ảnh từ máy, tự thu nhỏ rồi tải lên; trả về danh sách id ảnh */
function UploadButton({ label, multiple, onUploaded, onError, onBusy }) {
  const ref = useRef(null);
  const [progress, setProgress] = useState('');
  const pick = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    onError('');
    onBusy(true);
    try {
      for (let i = 0; i < files.length; i += 1) {
        setProgress(files.length > 1 ? `Đang tải ảnh ${i + 1}/${files.length}...` : 'Đang tải ảnh...');
        const { id } = await homeApi.uploadImage(await shrinkImage(files[i], 1920));
        onUploaded(id);
      }
    } catch (err) {
      onError(messageOf(err, 'Tải ảnh thất bại'));
    } finally {
      setProgress('');
      onBusy(false);
    }
  };
  return (
    <>
      <input ref={ref} type="file" accept={ACCEPT} multiple={multiple} hidden onChange={pick} />
      <button type="button" className="he-upload" disabled={!!progress} onClick={() => ref.current?.click()}><ImagePlus aria-hidden="true" />{progress || label}</button>
    </>
  );
}

/** Danh sách ảnh có chú thích: thêm, xóa, đưa lên trước */
function Pictures({ value, onChange, ...upload }) {
  const patch = (i, change) => onChange((list) => list.map((p, j) => (j === i ? { ...p, ...change } : p)));
  const up = (i) => onChange((list) => list.map((p, j) => (j === i - 1 ? list[i] : j === i ? list[i - 1] : p)));
  return (
    <div className="he-pictures">
      {value.map((p, i) => (
        <div key={`${p.image}-${i}`}>
          <img src={imageUrl(p.image)} alt="" />
          <input value={p.caption || ''} maxLength={150} placeholder="Chú thích ảnh" aria-label={`Chú thích ảnh ${i + 1}`} onChange={(e) => patch(i, { caption: e.target.value })} />
          <button type="button" disabled={i === 0} onClick={() => up(i)} aria-label={`Đưa ảnh ${i + 1} lên trước`} title="Đưa lên trước"><ArrowUp /></button>
          <button type="button" onClick={() => onChange((list) => list.filter((_, j) => j !== i))} aria-label={`Bỏ ảnh ${i + 1}`} title="Bỏ ảnh"><Trash2 /></button>
        </div>
      ))}
      <UploadButton label="Thêm ảnh" multiple onUploaded={(id) => onChange((list) => [...list, { image: id, caption: '' }])} {...upload} />
    </div>
  );
}

/**
 * Form sửa chung. fields: [{ key, label, type: text | long | check | select (options: [[giá trị, chữ]]) | image | pictures, max, required }]
 * onSave(values) và onDelete() trả về Promise; lỗi hiện ngay trong form.
 */
export default function EditDialog({ title, note, fields, value, saveText = 'Lưu thay đổi', onSave, onDelete, onClose }) {
  const [form, setForm] = useState(value);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const set = (key) => (next) => setForm((f) => ({ ...f, [key]: typeof next === 'function' ? next(f[key]) : next }));

  const run = async (action, fallback) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(messageOf(err, fallback));
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const missing = fields.find((f) => f.required && !(typeof form[f.key] === 'string' ? form[f.key].trim() : form[f.key]?.length));
    if (missing) {
      setError(missing.type === 'image' || missing.type === 'pictures' ? 'Vui lòng thêm ảnh' : `Vui lòng nhập: ${missing.label}`);
      return;
    }
    run(() => onSave(Object.fromEntries(fields.map((f) => [f.key, typeof form[f.key] === 'string' ? form[f.key].trim() : form[f.key]]))), 'Lưu thất bại');
  };
  const upload = { onError: setError, onBusy: setUploading };

  return (
    <Layer label={title} onClose={onClose}>
      <form className="he-form" onSubmit={submit} noValidate>
        <header>
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Đóng"><X /></button>
        </header>
        <div className="he-fields">
          {note && <p className="he-note">{note}</p>}
          {fields.map((f) => {
            const v = form[f.key] ?? '';
            if (f.type === 'check') return <label key={f.key} className="he-check"><input type="checkbox" name={f.key} checked={!!v} onChange={(e) => set(f.key)(e.target.checked)} />{f.label}</label>;
            if (f.type === 'select') {
              return <label key={f.key}><span>{f.label}</span><select name={f.key} value={v || f.options[0][0]} onChange={(e) => set(f.key)(e.target.value)}>{f.options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>;
            }
            if (f.type === 'image') {
              return (
                <div key={f.key} className="he-image">
                  <span>{f.label}</span>
                  {v && <img src={imageUrl(v)} alt="" />}
                  <UploadButton label={v ? 'Đổi ảnh' : 'Chọn ảnh'} onUploaded={set(f.key)} {...upload} />
                </div>
              );
            }
            if (f.type === 'pictures') return <div key={f.key}><span>{f.label}</span><Pictures value={form[f.key] || []} onChange={set(f.key)} {...upload} /></div>;
            const props = { name: f.key, value: v, maxLength: f.max, onChange: (e) => set(f.key)(e.target.value) };
            return <label key={f.key}><span>{f.label}</span>{f.type === 'long' ? <textarea rows={3} {...props} /> : <input {...props} />}</label>;
          })}
        </div>
        {error && <p className="he-error" role="alert">{error}</p>}
        <footer>
          {onDelete && (confirming ? (
            <div className="he-confirm">
              Xóa mục này?
              <button type="button" className="is-danger" disabled={busy} onClick={() => run(onDelete, 'Xóa thất bại')}>Xóa</button>
              <button type="button" onClick={() => setConfirming(false)}>Không</button>
            </div>
          ) : <button type="button" className="he-delete" onClick={() => setConfirming(true)}><Trash2 aria-hidden="true" />Xóa</button>)}
          <button type="button" className="he-cancel" onClick={onClose}>Hủy</button>
          <button type="submit" className="he-save" disabled={busy || uploading}>{busy ? 'Đang lưu...' : saveText}</button>
        </footer>
      </form>
    </Layer>
  );
}
