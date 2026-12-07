import React, { useContext, useEffect, useRef, useState } from 'react';
import { ImagePlus, Play } from 'lucide-react';
import homeApi from '../../api/homeApi';
import { getErrorMessage } from '../../utils/errors';
import { makePhotoFiles } from '../../utils/imageResize';
import { isVideoFile, makeVideoThumb, MAX_VIDEO_BYTES } from '../../utils/video';
import { EditBtn, EditContext } from './EditContext.jsx';
import './gallery.css';

const STEP = 24;
const FRONT = 5;

/** Một ô ảnh / video. big: ô lớn nên dùng ảnh gốc */
function Tile({ item, big, more, onOpen }) {
  const { video } = item;
  // Ảnh nhỏ lỗi thì thử ảnh gốc, vẫn lỗi thì hiện ô màu
  const sources = video ? [video.thumb] : big ? [item.src] : [item.thumb, item.src];
  const [failed, setFailed] = useState(0);
  const src = sources[failed];
  const name = item.caption || (video ? 'video hoạt động' : 'hoạt động tại Fireball');
  return (
    <div className="ga-tile">
      <button type="button" onClick={onOpen} aria-label={more ? `Xem thêm ${more} ảnh và video` : `${video ? 'Xem video' : 'Phóng to'}: ${name}`}>
        {src ? <img src={src} alt="" loading="lazy" onError={() => setFailed((n) => n + 1)} /> : <span className="ga-blank">{video?.name}</span>}
        {video && !more && <span className="ga-play"><Play aria-hidden="true" /></span>}
        {item.caption && !more && <span className="ga-caption">{item.caption}</span>}
        {more > 0 && <span className="ga-more">+{more}</span>}
      </button>
      {!more && <EditBtn className="he-corner" compact label={`Sửa: ${name}`} action={item.edit} />}
    </div>
  );
}

/** Cụm ảnh cố định trên trang chủ: luôn tối đa 5 ô, dù thư viện có bao nhiêu ảnh */
export function GalleryFront({ items, onOpen, onAll }) {
  const shown = items.slice(0, FRONT);
  const more = items.length - FRONT;
  return (
    <div className={`ga-front is-${shown.length}`}>
      {shown.map((item, i) => {
        const last = i === FRONT - 1 && more > 0;
        return <Tile key={item.key} item={item} big={i === 0} more={last ? more + 1 : 0} onOpen={() => (last ? onAll() : onOpen(i))} />;
      })}
    </div>
  );
}

/** Admin chọn nhiều ảnh và video trong máy một lúc; file lỗi được bỏ qua và báo lại */
function UploadFiles({ onChanged }) {
  const ref = useRef(null);
  const [status, setStatus] = useState(null); // { done, total, percent } | { text, error }
  const busy = !!status?.total;

  useEffect(() => { // đang tải mà đóng tab thì trình duyệt hỏi lại
    if (!busy) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  const pick = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    let failed = 0;
    let reason = '';
    for (let i = 0; i < files.length; i += 1) {
      setStatus({ done: i, total: files.length });
      try {
        if (isVideoFile(files[i])) {
          if (files[i].size > MAX_VIDEO_BYTES) throw new Error(`Video "${files[i].name}" nặng hơn 200MB.`);
          const thumb = await makeVideoThumb(files[i]);
          await homeApi.uploadVideo(files[i], thumb, (p) => setStatus({ done: i, total: files.length, percent: Math.round(p * 100) }));
        } else {
          await homeApi.uploadPhoto(await makePhotoFiles(files[i]));
        }
      } catch (err) {
        failed += 1;
        reason = err.isAxiosError ? getErrorMessage(err, 'Tải lên thất bại') : err.message;
      }
      if (i % 10 === 9) onChanged();
    }
    onChanged();
    setStatus(failed ? { text: `Đã thêm ${files.length - failed} mục, ${failed} mục lỗi. ${reason}`, error: true } : { text: `Đã thêm ${files.length} ảnh, video` });
  };

  return (
    <>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" multiple hidden onChange={pick} />
      <button type="button" className="he-btn" disabled={busy} onClick={() => ref.current?.click()}><ImagePlus aria-hidden="true" />{busy ? `Đang tải ${status.done + 1}/${status.total}${status.percent === undefined ? '' : ` (${status.percent}%)`}` : 'Thêm ảnh, video từ máy'}</button>
      {status?.text && <p className={status.error ? 'ga-status is-error' : 'ga-status'} role="status">{status.text}</p>}
    </>
  );
}

const FILTERS = [['all', 'Tất cả'], ['photo', 'Ảnh'], ['video', 'Video']];

/** Toàn bộ ảnh và video, cuộn tới đâu hiện tới đó. Viewer: khung xem lớn của trang chủ */
export function Library({ title, items, Panel, Viewer, onChanged, onClose }) {
  const isAdmin = !!useContext(EditContext);
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(STEP);
  const [viewing, setViewing] = useState(null);
  const endRef = useRef(null);
  const scrollRef = useRef(null);
  const count = { all: items.length, video: items.filter((x) => x.video).length };
  count.photo = count.all - count.video;
  const rows = filter === 'all' ? items : items.filter((x) => !!x.video === (filter === 'video'));
  const hasMore = limit < rows.length;

  useEffect(() => {
    if (!hasMore) return undefined;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setLimit((n) => n + STEP); }, { root: scrollRef.current, rootMargin: '400px' });
    io.observe(endRef.current);
    return () => io.disconnect();
  }, [hasMore, limit]);

  return (
    <Panel label={title} onClose={onClose} className="hp-finder ga-library">
      <div className="ga-head">
        <h2>{title}</h2>
        <div className="ga-tools">
          <div className="hp-days" role="group" aria-label="Lọc ảnh và video">
            {FILTERS.map(([key, label]) => <button type="button" key={key} aria-pressed={filter === key} onClick={() => { setFilter(key); setLimit(STEP); scrollRef.current.scrollTo(0, 0); }}>{label} ({count[key]})</button>)}
          </div>
          {isAdmin && <><UploadFiles onChanged={onChanged} /><EditBtn kind="add" label="Dán link video" action={{ type: 'video' }} /></>}
        </div>
      </div>
      <div className="ga-scroll" ref={scrollRef}>
        {rows.length ? (
          <div className="ga-grid">{rows.slice(0, limit).map((item, i) => <Tile key={item.key} item={item} onOpen={() => setViewing(i)} />)}</div>
        ) : <p className="ga-empty">{filter === 'video' ? 'Chưa có video nào.' : 'Chưa có ảnh nào.'}</p>}
        {hasMore && <div ref={endRef} className="ga-end">Đang hiện thêm...</div>}
      </div>
      {viewing !== null && rows[viewing] && <Viewer items={rows} start={viewing} onClose={() => setViewing(null)} />}
    </Panel>
  );
}
