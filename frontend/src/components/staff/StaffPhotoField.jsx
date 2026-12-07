import React, { useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import staffApi from '../../api/staffApi';
import { getErrorMessage } from '../../utils/errors';
import { shrinkImage } from '../../utils/imageResize';
import StaffAvatar from './StaffAvatar.jsx';

/** Thêm / đổi / xóa ảnh đại diện (lưu ngay, không cần bấm Lưu thay đổi). */
export default function StaffPhotoField({ staff, onChanged }) {
  const [photoId, setPhotoId] = useState(staff.photoId || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const run = async (action, fallback) => {
    setBusy(true);
    setError('');
    try {
      const saved = await action();
      setPhotoId(saved.photoId || null);
      onChanged(staff.id, saved.photoId || null);
    } catch (err) {
      setError(err.isAxiosError ? getErrorMessage(err, fallback) : err.message);
    } finally {
      setBusy(false);
    }
  };

  const pick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) run(async () => staffApi.uploadPhoto(staff.id, await shrinkImage(file, 640)), 'Tải ảnh thất bại');
  };

  return (
    <div className="flex items-center gap-4 sm:col-span-2">
      <StaffAvatar name={staff.fullName} photoId={photoId} size="h-20 w-20 text-xl" />
      <div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            <Camera className="h-4 w-4" /> {busy ? 'Đang xử lý...' : photoId ? 'Đổi ảnh' : 'Thêm ảnh đại diện'}
          </button>
          {photoId && (
            <button type="button" disabled={busy} onClick={() => run(() => staffApi.removePhoto(staff.id), 'Xóa ảnh thất bại')} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">
              <Trash2 className="h-4 w-4" /> Xóa ảnh
            </button>
          )}
        </div>
        <p className={`mt-1.5 text-xs ${error ? 'text-red-600' : 'text-slate-500'}`}>{error || 'Ảnh hiện công khai trên trang chủ. Nên dùng ảnh chân dung.'}</p>
      </div>
    </div>
  );
}
