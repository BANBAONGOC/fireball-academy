import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, ImagePlus, Trash2 } from 'lucide-react';
import homeApi, { homeThumbUrl } from '../../api/homeApi';
import facilityApi from '../../api/facilityApi';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import { getErrorMessage } from '../../utils/errors';
import { makePhotoFiles } from '../../utils/imageResize';

/** Video quản lý trong thư viện trên trang chủ */
const onlyPhotos = (list) => list.filter((p) => !p.videoUrl && !p.videoFile);
const STEP = 12;

const inputCls = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100';

/**
 * Quản lý ảnh hoạt động hiển thị trên trang chủ – chỉ Admin. facilityName: chỉ quản lý ảnh của một sân.
 * covers: quản lý ảnh bìa, ảnh thêm vào tự lên phần bìa. embedded: đang mở ngay trên trang chủ.
 */
export default function HomePhotosPanel({ facilityName = '', covers = false, embedded = false }) {
  const [photos, setPhotos] = useState(null);
  const [facilities, setFacilities] = useState([]);
  const [uploadTo, setUploadTo] = useState(facilityName);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(STEP);
  const fileRef = useRef(null);

  useEffect(() => {
    homeApi.listPhotos().then((list) => setPhotos(onlyPhotos(list))).catch((e) => {
      setPhotos([]);
      setError(getErrorMessage(e, 'Không tải được ảnh trang chủ'));
    });
    facilityApi.list().then(setFacilities).catch(() => {});
  }, []);

  const upload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setError('');
    try {
      for (let i = 0; i < files.length; i += 1) {
        setProgress(`Đang tải ảnh ${i + 1}/${files.length}...`);
        const saved = await homeApi.uploadPhoto(await makePhotoFiles(files[i]), { facilityName: uploadTo, cover: covers });
        setPhotos((list) => [saved, ...(list || [])]);
      }
    } catch (err) {
      setError(err.isAxiosError ? getErrorMessage(err, 'Tải ảnh thất bại') : err.message);
    } finally {
      setProgress('');
    }
  };

  const save = async (photo, change) => {
    const next = { caption: photo.caption || '', facilityName: photo.facilityName || '', ...change };
    if (next.caption === (photo.caption || '') && next.facilityName === (photo.facilityName || '')) return;
    setError('');
    try {
      const saved = await homeApi.updatePhoto(photo.id, next);
      setPhotos((list) => list.map((p) => (p.id === saved.id ? saved : p)));
    } catch (err) {
      setError(getErrorMessage(err, 'Lưu chú thích thất bại'));
    }
  };

  const setCover = async (id, on) => {
    setError('');
    try {
      setPhotos(onlyPhotos(await homeApi.setCover(id, on)));
    } catch (err) {
      setError(getErrorMessage(err, 'Đổi ảnh bìa thất bại'));
    }
  };

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await homeApi.removePhoto(deleting.id);
      setPhotos((list) => list.filter((p) => p.id !== deleting.id));
    } catch (err) {
      setError(getErrorMessage(err, 'Xóa ảnh thất bại'));
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  };

  const shown = covers ? photos?.filter((p) => p.cover || !p.facilityName) : facilityName ? photos?.filter((p) => p.facilityName === facilityName) : photos;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-800">{covers ? 'Ảnh bìa' : facilityName ? `Ảnh của ${facilityName}` : 'Ảnh trang chủ'}</h2>
          <p className="mt-1 max-w-xl text-xs text-slate-500">
            {covers && 'Ảnh thêm vào đây tự hiện ở phần bìa. Có từ 2 ảnh trở lên thì cứ 5 giây tự chuyển sang ảnh tiếp theo. Ảnh được tự căn để thấy mọi người; nên dùng ảnh ngang, rõ nét. '}
            Ai vào trang chủ cũng xem được. Chỉ đăng ảnh học viên khi phụ huynh đã đồng ý.
          </p>
        </div>
        {!embedded && (
          <a href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-fireball-600 hover:text-fireball-700">
            <ExternalLink className="h-4 w-4" /> Xem trang chủ
          </a>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        {!covers && !facilityName && (
          <label className="block w-full sm:w-64">
            <span className="mb-1 block text-sm font-medium text-slate-700">Ảnh chụp tại</span>
            <select className={inputCls} value={uploadTo} onChange={(e) => setUploadTo(e.target.value)}>
              <option value="">Không gắn cơ sở</option>
              {facilities.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
            </select>
          </label>
        )}
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={upload} />
        <button type="button" disabled={!!progress} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
          <ImagePlus className="h-4 w-4" /> {progress || 'Thêm ảnh'}
        </button>
      </div>

      {error && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {photos === null && <p className="mt-4 text-sm text-slate-500">Đang tải...</p>}
      {shown?.length === 0 && !error && <p className="mt-4 text-sm text-slate-500">{facilityName ? 'Sân này chưa có ảnh riêng, trang chủ đang dùng ảnh hoạt động chung.' : 'Chưa có ảnh nào. Trang chủ đang dùng ảnh đội ngũ HLV làm ảnh bìa. Ảnh gắn cơ sở sẽ thay ảnh hoạt động chung của sân đó.'}</p>}

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shown?.slice(0, limit).map((p) => (
          <div key={p.id} className="overflow-hidden rounded-lg border border-slate-200">
            <img src={homeThumbUrl(p.id)} alt={p.caption || 'Ảnh hoạt động'} loading="lazy" className="aspect-[4/3] w-full object-cover" />
            <div className="space-y-2 p-3">
              <input
                className={inputCls}
                defaultValue={p.caption || ''}
                maxLength={150}
                placeholder="Chú thích ảnh"
                aria-label="Chú thích ảnh"
                onBlur={(e) => save(p, { caption: e.target.value.trim() })}
              />
              <select className={inputCls} aria-label="Cơ sở trong ảnh" value={p.facilityName || ''} onChange={(e) => save(p, { facilityName: e.target.value })}>
                <option value="">Không gắn cơ sở</option>
                {p.facilityName && !facilities.some((f) => f.name === p.facilityName) && <option value={p.facilityName}>{p.facilityName}</option>}
                {facilities.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
              </select>
              <div className="flex items-center justify-between">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                  <input type="checkbox" className="h-4 w-4 accent-fireball-500" checked={!!p.cover} onChange={(e) => setCover(p.id, e.target.checked)} /> Hiện ở ảnh bìa
                </label>
                <button type="button" onClick={() => setDeleting(p)} title="Xóa ảnh" className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {shown?.length > limit && (
        <button type="button" onClick={() => setLimit((n) => n + STEP)} className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Hiện thêm ({shown.length - limit} ảnh)</button>
      )}

      <ConfirmDialog open={!!deleting} title="Xóa ảnh" message="Ảnh sẽ bị xóa khỏi trang chủ và không khôi phục được." confirmText="Xóa ảnh" loading={busy} onConfirm={remove} onCancel={() => setDeleting(null)} />
    </section>
  );
}
