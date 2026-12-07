import React, { useEffect, useState } from 'react';
import { X, ImagePlus, Trash2, Plus } from 'lucide-react';
import { UNIFORM_TYPE, SIZE_PRESETS } from '../../api/uniformApi';

const MAX_CHARS = 850000;

function compressImage(file, maxSide = 900) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File không phải ảnh hợp lệ'));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(1, maxSide / Math.max(width, height));
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        let q = 0.85;
        let out = canvas.toDataURL('image/jpeg', q);
        while (out.length > MAX_CHARS && q > 0.4) {
          q -= 0.1;
          out = canvas.toDataURL('image/jpeg', q);
        }
        if (out.length > MAX_CHARS) reject(new Error('Ảnh quá lớn, hãy chọn ảnh nhỏ hơn'));
        else resolve(out);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function UniformFormModal({ open, initial, defaultType, saving, onSubmit, onClose }) {
  const [type, setType] = useState('STUDENT');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [sizes, setSizes] = useState([]);
  const [image, setImage] = useState(null); // null: không đổi, '': xóa, dataURL: mới
  const [preview, setPreview] = useState('');
  const [newSize, setNewSize] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setNewSize('');
    setImage(null);
    if (initial) {
      setType(initial.type);
      setName(initial.name);
      setNote(initial.note || '');
      setSizes((initial.sizes || []).map((s) => ({ ...s })));
      setPreview(initial.image || '');
    } else {
      const t = defaultType || 'STUDENT';
      setType(t);
      setName('');
      setNote('');
      setSizes(SIZE_PRESETS[t].map((s) => ({ size: s, quantity: 0 })));
      setPreview('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  if (!open) return null;

  const pickImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await compressImage(file);
      setImage(data);
      setPreview(data);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  const removeImage = () => { setImage(''); setPreview(''); };

  const changeType = (t) => {
    setType(t);
    // Chưa nhập số lượng nào thì đổi luôn bộ size gợi ý theo loại
    if (!initial && sizes.every((s) => !s.quantity)) setSizes(SIZE_PRESETS[t].map((s) => ({ size: s, quantity: 0 })));
  };

  const setQty = (idx, v) => setSizes((arr) => arr.map((s, i) => (i === idx ? { ...s, quantity: Math.max(0, parseInt(v, 10) || 0) } : s)));
  const removeSize = (idx) => setSizes((arr) => arr.filter((_, i) => i !== idx));
  const addSize = () => {
    const v = newSize.trim();
    if (!v) return;
    if (sizes.some((s) => s.size.toLowerCase() === v.toLowerCase())) { setError(`Size ${v} đã có`); return; }
    setSizes((arr) => [...arr, { size: v, quantity: 0 }]);
    setNewSize('');
    setError('');
  };

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Nhập tên đồng phục');
    if (sizes.length === 0) return setError('Thêm ít nhất một size');
    const payload = { type, name: name.trim(), note: note.trim(), sizes };
    if (image !== null) payload.image = image;
    onSubmit(payload);
  };

  const total = sizes.reduce((s, x) => s + x.quantity, 0);
  const input = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={submit} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{initial ? 'Sửa đồng phục trong kho' : 'Nhập đồng phục vào kho trung tâm'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-4 p-5">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Loại</span>
            <select value={type} onChange={(e) => changeType(e.target.value)} className={input}>
              {Object.entries(UNIFORM_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Tên đồng phục</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Bộ thi đấu áo cam" className={input} />
          </label>

          <div className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Hình ảnh minh họa</span>
            <div className="flex items-center gap-3">
              {preview ? (
                <img src={preview} alt="Đồng phục" className="h-24 w-24 rounded-lg border border-slate-200 object-cover" />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-lg border border-dashed border-slate-300 text-slate-400">
                  <ImagePlus className="h-6 w-6" />
                </div>
              )}
              <div className="flex flex-col gap-2">
                <label className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  {preview ? 'Đổi ảnh' : 'Chọn ảnh'}
                  <input type="file" accept="image/*" onChange={pickImage} className="hidden" />
                </label>
                {preview && (
                  <button type="button" onClick={removeImage} className="text-left text-xs text-red-600 hover:underline">Xóa ảnh</button>
                )}
              </div>
            </div>
          </div>

          <div className="text-sm">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-medium text-slate-700">Số lượng trung tâm đang giữ (theo size)</span>
              <span className="text-xs text-slate-500">Tổng: <b className="text-slate-800">{total}</b></span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {sizes.map((s, idx) => (
                <div key={s.size} className="flex items-center gap-1 rounded-lg border border-slate-200 p-2">
                  <span className="w-10 shrink-0 text-center font-semibold text-slate-800">{s.size}</span>
                  <input
                    type="number"
                    min="0"
                    value={s.quantity}
                    onChange={(e) => setQty(idx, e.target.value)}
                    className="w-full min-w-0 rounded border border-slate-200 px-2 py-1 text-right text-sm outline-none focus:border-fireball-500"
                  />
                  <button type="button" onClick={() => removeSize(idx)} className="text-slate-400 hover:text-red-600" title="Xóa size">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={newSize}
                onChange={(e) => setNewSize(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSize(); } }}
                placeholder="Thêm size khác (VD: 16, 4XL)"
                className={input}
              />
              <button type="button" onClick={addSize} className="inline-flex items-center gap-1 rounded-lg border border-fireball-500 px-3 text-sm font-medium text-fireball-600 hover:bg-orange-50">
                <Plus className="h-4 w-4" /> Thêm
              </button>
            </div>
          </div>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Ghi chú</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={input} placeholder="Chất liệu, nhà cung cấp, giá nhập..." />
          </label>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
            {saving ? 'Đang lưu...' : 'Lưu'}
          </button>
        </div>
      </form>
    </div>
  );
}
