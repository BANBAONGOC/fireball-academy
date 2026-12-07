import React, { useEffect, useState } from 'react';
import { X, ImagePlus, Trash2 } from 'lucide-react';
import { LEAVE_TYPE } from '../../api/leaveApi';
import { toISODate } from '../../utils/dates';

const MAX_IMAGE_CHARS = 850000;
const MAX_IMAGES = 3;

function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Vui lòng chọn file ảnh'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Ảnh không hợp lệ'));
      img.onload = () => {
        let max = 1280;
        let quality = 0.75;
        for (let i = 0; i < 6; i += 1) {
          const ratio = Math.min(1, max / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * ratio));
          canvas.height = Math.max(1, Math.round(img.height * ratio));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const url = canvas.toDataURL('image/jpeg', quality);
          if (url.length <= MAX_IMAGE_CHARS) return resolve(url);
          max = Math.round(max * 0.8);
          quality = Math.max(0.5, quality - 0.05);
        }
        return reject(new Error('Ảnh quá lớn, vui lòng chọn ảnh khác'));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function LeaveFormModal({ open, facilities, saving, onSubmit, onClose }) {
  const today = toISODate(new Date());
  const [facilityName, setFacilityName] = useState('');
  const [leaveType, setLeaveType] = useState('PERSONAL');
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [reason, setReason] = useState('');
  const [images, setImages] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFacilityName(facilities[0] || '');
    setLeaveType('PERSONAL');
    setFromDate(today);
    setToDate(today);
    setReason('');
    setImages([]);
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const days = fromDate && toDate && toDate >= fromDate
    ? Math.round((new Date(toDate) - new Date(fromDate)) / 86400000) + 1 : 0;

  const pick = async (file) => {
    if (!file) return;
    if (images.length >= MAX_IMAGES) return setError(`Tối đa ${MAX_IMAGES} ảnh minh chứng`);
    try {
      const url = await compressImage(file);
      setImages((arr) => [...arr, url]);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!facilityName) return setError('Bạn chưa được gán cơ sở nào – nhờ Admin gán cơ sở');
    if (!fromDate || !toDate) return setError('Chọn ngày nghỉ');
    if (toDate < fromDate) return setError('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu');
    if (!reason.trim()) return setError('Nhập lý do xin nghỉ');
    onSubmit({ facilityName, leaveType, fromDate, toDate, reason: reason.trim(), images });
  };

  const input = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={submit} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Xin nghỉ phép</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-medium text-slate-700">Cơ sở</span>
              <select value={facilityName} onChange={(e) => setFacilityName(e.target.value)} className={input}>
                {facilities.length === 0 && <option value="">Chưa được gán cơ sở</option>}
                {facilities.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-slate-700">Loại nghỉ</span>
              <select value={leaveType} onChange={(e) => setLeaveType(e.target.value)} className={input}>
                {Object.entries(LEAVE_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-medium text-slate-700">Từ ngày</span>
              <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); if (toDate < e.target.value) setToDate(e.target.value); }} className={input} />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-slate-700">Đến ngày</span>
              <input type="date" value={toDate} min={fromDate} onChange={(e) => setToDate(e.target.value)} className={input} />
            </label>
          </div>
          {days > 0 && <p className="-mt-2 text-xs text-slate-500">Tổng cộng <b className="text-slate-800">{days} ngày</b> nghỉ</p>}

          <label className="block">
            <span className="mb-1 block font-medium text-slate-700">Lý do xin nghỉ</span>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} placeholder="Nêu rõ lý do, người thay thế (nếu có)..." className={input} />
          </label>

          <div>
            <span className="mb-1 block font-medium text-slate-700">Hình ảnh minh chứng <span className="font-normal text-slate-400">(tối đa {MAX_IMAGES} ảnh – giấy khám bệnh, giấy tờ...)</span></span>
            <div className="flex flex-wrap items-center gap-2">
              {images.map((src, i) => (
                <div key={i} className="relative">
                  <img src={src} alt={`Minh chứng ${i + 1}`} className="h-20 w-20 rounded-lg border border-slate-200 object-cover" />
                  <button type="button" onClick={() => setImages((arr) => arr.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 rounded-full bg-white p-1 text-slate-500 shadow hover:text-red-600" title="Xóa ảnh">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {images.length < MAX_IMAGES && (
                <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 hover:bg-orange-50">
                  <ImagePlus className="h-5 w-5" /> Thêm ảnh
                  <input type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              )}
            </div>
          </div>

          {error && <p className="text-red-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
            {saving ? 'Đang gửi...' : 'Gửi đơn xin nghỉ'}
          </button>
        </div>
      </form>
    </div>
  );
}
