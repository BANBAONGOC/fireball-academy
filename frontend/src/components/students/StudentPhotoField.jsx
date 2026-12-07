import React, { useEffect, useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import studentApi from '../../api/studentApi';

/**
 * Thêm / đổi / bỏ ảnh học viên trong form. Không tự lưu: trang cha lưu sau khi bấm "Lưu".
 * student: học viên đang sửa (có thể có ảnh sẵn). file: ảnh mới chọn. removed: đánh dấu bỏ ảnh hiện có.
 */
export default function StudentPhotoField({ student, file, onFile, removed, onRemoved }) {
  const inputRef = useRef(null);
  const [url, setUrl] = useState('');
  const [oldUrl, setOldUrl] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!file) { setUrl(''); return undefined; }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useEffect(() => {
    if (!student?.id || !student.hasPhoto) { setOldUrl(''); return undefined; }
    let alive = true;
    let u = '';
    studentApi.fetchPhoto(student.id)
      .then((blob) => { if (alive) { u = URL.createObjectURL(blob); setOldUrl(u); } })
      .catch(() => {});
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [student?.id, student?.hasPhoto]);

  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { setErr('Vui lòng chọn file ảnh'); return; }
    if (f.size > 5 * 1024 * 1024) { setErr('Ảnh tối đa 5MB'); return; }
    setErr('');
    onRemoved(false);
    onFile(f);
  };

  const shown = url || (removed ? '' : oldUrl);
  const hasAny = !!file || (!!student?.hasPhoto && !removed);

  return (
    <div className="flex items-center gap-3 sm:col-span-2">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-400">
        {shown ? <img src={shown} alt="Ảnh học viên" className="h-full w-full object-cover" /> : <Camera className="h-6 w-6" />}
      </div>
      <div className="min-w-0">
        <span className="block text-sm font-medium text-slate-700">Ảnh học viên <span className="text-xs font-normal text-slate-400">(không bắt buộc)</span></span>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => inputRef.current?.click()} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
            {hasAny ? 'Đổi ảnh' : 'Chọn ảnh'}
          </button>
          {hasAny && (
            <button type="button" onClick={() => { onFile(null); if (student?.hasPhoto) onRemoved(true); }} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600">
              <Trash2 className="h-3.5 w-3.5" /> Bỏ ảnh
            </button>
          )}
        </div>
        <p className="mt-1 truncate text-[11px] text-slate-500">{file ? file.name : 'JPG, PNG, WEBP hoặc GIF, tối đa 5MB.'}</p>
        {err && <p className="text-[11px] text-red-600">{err}</p>}
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={pick} />
      </div>
    </div>
  );
}
