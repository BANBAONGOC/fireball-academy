import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, CircleCheck, Clock, Facebook, FileText, HeartHandshake, Image as ImageIcon, LandPlot, LogIn, Mail, MapPin, Menu, Music2, Phone, Search, ShieldCheck, Trophy, UserRound, UserRoundCheck, Users, X, Youtube } from 'lucide-react';
import homeApi, { DEFAULT_HOTLINE, homePhotoUrl, homeThumbUrl, homeVideoUrl, telHref } from '../../api/homeApi';
import { staffPhotoUrl } from '../../api/staffApi';
import { parseISODate, shortDate, WEEKDAY_LABEL } from '../../utils/dates';
import { DAYS, normalizeName } from '../../api/scheduleApi';
import { useAuth } from '../../context/AuthContext.jsx';
import { parseVideo } from '../../utils/video';
import { U_MAX_AGES } from '../../utils/ageGroup';
import { homePathFor, ROLES } from '../../utils/roles';
import logo from '../../assets/home/logo-fireball.png';
import logoLight from '../../assets/home/logo-fireball-sang.png';
import ball from '../../assets/home/bong.png';
import coachesPhoto from '../../assets/home/doi-ngu-hlv.jpg';
import { GalleryFront, Library } from '../../components/home/Gallery.jsx';
import CoachReview from '../../components/home/CoachReview.jsx';
import FooterScene, { isWinter } from '../../components/home/FooterScene.jsx';
import SmartPhoto from '../../components/home/SmartPhoto.jsx';
import { EditBtn, EditContext } from '../../components/home/EditContext.jsx';
import { DEFAULT_SLOGAN, imageUrl, KHU_D_IMAGES, toSlides, TRAINING, withDefaults } from './homeDefaults';
import './HomePage.css';

/** Chỉ tải phần sửa khi Admin dùng, khách không phải tải */
const HomeEditor = lazy(() => import('../../components/home/HomeEditor.jsx'));

const DAY_LABEL = Object.fromEntries(DAYS.map((d) => [d.key, d.label]));
/** Link Admin dán trong "Cơ sở tập luyện"; chưa có thì tìm theo địa chỉ (hoặc tên sân) tại Hà Nội */
const mapHref = (f) => {
  if (f.mapUrl) return f.mapUrl;
  const place = f.address || f.name;
  const full = normalizeName(place).includes('ha noi') ? place : `${place}, Hà Nội`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(full)}`;
};
/** Backend bản cũ trả tên dạng chuỗi, bản mới trả { name, photoId } */
const toPerson = (p) => (typeof p === 'string' ? { name: p } : p);
/** Hai chữ cái cuối họ tên: "Trần Anh Tuấn" → "AT" */
const initials = (name) => name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();

/** Ảnh đại diện HLV / quản lý; chưa có ảnh thì hiện chữ cái tên */
function Avatar({ person }) {
  return person.photoId
    ? <img className="hp-avatar" src={staffPhotoUrl(person.photoId)} alt="" loading="lazy" />
    : <span className="hp-avatar" aria-hidden="true">{initials(person.name)}</span>;
}
/** 0982827787 → 0982 827 787 */
const showPhone = (p) => p.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');

/** Ảnh, tên và số điện thoại của quản lý sân */
function Manager({ facility }) {
  const { manager, managerPhone } = facility;
  return (
    <div className="hp-manager">
      {manager ? <Avatar person={manager} /> : <span className="hp-avatar" aria-hidden="true"><UserRound /></span>}
      <p><small>Quản lý sân</small><strong>{manager?.name || 'Đang cập nhật'}</strong></p>
      {managerPhone && <a href={telHref(managerPhone)}><Phone aria-hidden="true" />{showPhone(managerPhone)}</a>}
      <EditBtn compact label={manager ? `Sửa hồ sơ và ảnh của ${manager.name}` : 'Nhập quản lý sân'} action={manager ? { type: 'staff', name: manager.name, position: 'MANAGER' } : { type: 'facility', name: facility.name }} />
    </div>
  );
}

/** Gọi quản lý của sân; sân chưa có số quản lý thì gọi trung tâm */
function CallButton({ facility, hotline }) {
  const phone = facility.managerPhone;
  return <a className="hp-btn" href={telHref(phone || hotline)}><span><Phone aria-hidden="true" />{phone ? `Gọi quản lý ${showPhone(phone)}` : `Gọi trung tâm ${hotline}`}</span></a>;
}
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const perWeek = (f) => (f.sessions.length ? `${f.sessions.length} buổi mỗi tuần` : 'Chưa có lịch tập');

/** Ảnh của từng sân: ảnh Admin tải lên; chưa có thì dùng ảnh tập luyện chung (Khu D có ảnh ngày hội và giải đấu tổ chức tại đây) */
function withImages(facilities, photos) {
  return facilities.map((raw, i) => {
    const f = { ...raw, manager: toPerson(raw.manager), sessions: raw.sessions.map((s) => ({ ...s, coaches: (s.coaches || []).map(toPerson) })) };
    const own = photos.filter((p) => p.facilityName === f.name)
      .map((p) => ({ src: homePhotoUrl(p.id), caption: p.caption || f.name }));
    if (own.length) return { ...f, images: own };
    if (normalizeName(f.name).includes('khu d ')) {
      return { ...f, images: KHU_D_IMAGES };
    }
    return { ...f, images: [{ src: TRAINING[i % TRAINING.length], caption: 'Ảnh hoạt động của Fireball', sample: true }] };
  });
}

/** Khung nổi dùng chung; mở ra bằng hiệu ứng tách ngang */
function Panel({ label, onClose, children, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className={`hp-panel ${className}`} aria-label={label} onClose={(e) => { if (e.target === ref.current) onClose(); }} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="hp-panel-body">
        <button type="button" className="hp-close" onClick={() => ref.current.close()} aria-label="Đóng"><X /></button>
        {children}
      </div>
    </dialog>
  );
}

function ImageViewer({ items, start = 0, onClose }) {
  const [i, setI] = useState(start);
  const go = (step) => setI((v) => (v + step + items.length) % items.length);
  return (
    <Panel label="Xem ảnh" onClose={onClose} className="hp-viewer">
      <div onKeyDown={(e) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); }}>
        {items[i].video?.file ? (
          <video key={items[i].key} src={items[i].video.file} poster={items[i].video.thumb} controls autoPlay playsInline />
        ) : items[i].video ? (
          <iframe key={items[i].key} className={items[i].video.tall ? 'is-tall' : ''} src={items[i].video.embed} title={items[i].caption || `Video ${items[i].video.name}`} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : <img src={items[i].src} alt={items[i].caption || 'Hoạt động tại Fireball'} />}
        <div className="hp-viewer-bar">
          <p>{items[i].caption}</p>
          {items.length > 1 && <span>{i + 1} / {items.length}</span>}
          {items.length > 1 && (
            <>
              <button type="button" className="hp-arrow" onClick={() => go(-1)} aria-label="Ảnh trước"><ChevronLeft /></button>
              <button type="button" className="hp-arrow" onClick={() => go(1)} aria-label="Ảnh sau"><ChevronRight /></button>
            </>
          )}
        </div>
      </div>
    </Panel>
  );
}

/** Các ngày có lịch, theo thứ tự trong tuần: [{ key, short, label, list: [buổi] }] */
const weekOf = (f) => DAYS.map((d) => ({ ...d, list: f.sessions.filter((s) => s.day === d.key) })).filter((d) => d.list.length);

/** Xem nhanh sân đang chọn, nằm bên phải danh sách (chỉ trên màn hình rộng) */
function FacilityPreview({ facility, day, hotline, onOpen }) {
  const [shown, setShown] = useState(0);
  const image = facility.images[shown];
  const week = weekOf(facility);
  return (
    <div className="hp-preview">
      <figure>
        <img key={image.src} src={image.src} alt={image.sample ? '' : image.caption} />
        <figcaption>{image.caption}</figcaption>
      </figure>
      {facility.images.length > 1 && (
        <div className="hp-thumbs">
          {facility.images.map((p, i) => (
            <button type="button" key={p.src} aria-pressed={i === shown} aria-label={`Xem ảnh ${i + 1}: ${p.caption}`} onClick={() => setShown(i)}><img src={p.src} alt="" loading="lazy" /></button>
          ))}
        </div>
      )}
      <div className="hp-preview-title"><h3>{facility.name}</h3><EditBtn label="Sửa sân" action={{ type: 'facility', name: facility.name }} /></div>
      <a className="hp-preview-address" href={mapHref(facility)} target="_blank" rel="noreferrer"><MapPin aria-hidden="true" /><span>{facility.address || 'Xem vị trí trên Google Maps'}</span></a>
      <Manager facility={facility} />
      {week.length ? (
        <dl>
          {week.map((d) => (
            <div key={d.key} className={d.key === day ? 'is-day' : ''}>
              <dt>{d.label}</dt>
              <dd>{d.list.map((s) => <span key={s.start + s.end}>{s.start} – {s.end}</span>)}</dd>
            </div>
          ))}
        </dl>
      ) : <p className="hp-note">Chưa có lịch tập. Gọi trung tâm để biết ngày mở lớp.</p>}
      <div className="hp-preview-bar">
        <button type="button" className="hp-btn hp-btn-dark" onClick={() => onOpen(facility.name)}><span>Xem chi tiết sân</span></button>
        <CallButton facility={facility} hotline={hotline} />
      </div>
    </div>
  );
}

/** Tìm sân theo tên / địa chỉ / ngày. Màn hình rộng: bấm để xem nhanh bên phải; điện thoại: bấm để mở chi tiết. */
function AllFacilities({ facilities, hotline, onOpen, onClose }) {
  const [query, setQuery] = useState('');
  const [day, setDay] = useState('');
  const [picked, setPicked] = useState(null);
  const inputRef = useRef(null);
  useEffect(() => { // máy tính: gõ được ngay; điện thoại: không tự bật bàn phím
    if (window.matchMedia('(hover: hover)').matches) inputRef.current?.focus();
  }, []);
  const days = DAYS.filter((d) => facilities.some((f) => f.sessions.some((s) => s.day === d.key)));
  const q = normalizeName(query);
  const rows = facilities.filter((f) => normalizeName(`${f.name} ${f.address || ''}`).includes(q) && (!day || f.sessions.some((s) => s.day === day)));
  const current = rows.find((f) => f.name === picked) || rows[0];
  const pick = (name) => (window.matchMedia('(max-width: 820px)').matches ? onOpen(name) : setPicked(name));
  return (
    <Panel label="Tìm sân tập" onClose={onClose} className="hp-finder">
      <div className="hp-finder-head">
        <h2>Tìm sân tập <small aria-live="polite">{rows.length} sân{day ? ` có lịch ${DAY_LABEL[day].toLowerCase()}` : ''}</small></h2>
        <label className="hp-field">
          <Search aria-hidden="true" />
          <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nhập tên sân hoặc khu vực" aria-label="Tìm sân" />
        </label>
        <div className="hp-days" role="group" aria-label="Lọc theo ngày tập">
          <button type="button" aria-pressed={!day} onClick={() => setDay('')}>Cả tuần</button>
          {days.map((d) => <button type="button" key={d.key} aria-pressed={day === d.key} onClick={() => setDay(d.key)}>{d.label}</button>)}
        </div>
      </div>
      {rows.length ? (
        <div className="hp-finder-body">
          <ul className="hp-all">
            {rows.map((f) => (
              <li key={f.name}>
                <button type="button" aria-current={f === current || undefined} onClick={() => pick(f.name)}>
                  <span className="hp-all-pin"><MapPin aria-hidden="true" /></span>
                  <span className="hp-all-text">
                    <strong>{f.name}</strong>
                    <span>{f.address || 'Địa chỉ đang cập nhật'}</span>
                  </span>
                  <span className="hp-all-days">{weekOf(f).map((d) => <b key={d.key} className={d.key === day ? 'is-day' : ''}>{d.short}</b>)}</span>
                </button>
              </li>
            ))}
          </ul>
          <FacilityPreview key={current.name} facility={current} day={day} hotline={hotline} onOpen={onOpen} />
        </div>
      ) : (
        <p className="hp-finder-empty">
          Không có sân phù hợp.
          <button type="button" onClick={() => { setQuery(''); setDay(''); }}>Xem tất cả sân</button>
        </p>
      )}
    </Panel>
  );
}

function FacilityDetail({ facility, hotline, trialNote, onBack, onClose }) {
  const [shown, setShown] = useState(0);
  const image = facility.images[shown];
  const week = weekOf(facility);
  return (
    <Panel label={facility.name} onClose={onClose} className="hp-finder hp-detail">
      <div className="hp-detail-head">
        <SmartPhoto key={image.src} src={image.src} alt={image.sample ? '' : image.caption} />
        <button type="button" className="hp-back" onClick={onBack}><ArrowLeft aria-hidden="true" />Tất cả sân tập</button>
        <h2>{facility.name}</h2>
        <a href={mapHref(facility)} target="_blank" rel="noreferrer"><MapPin aria-hidden="true" /><span>{facility.address || 'Xem vị trí trên Google Maps'}</span></a>
        <p><ImageIcon aria-hidden="true" />{image.caption}</p>
        <div className="hp-detail-tools">
          <EditBtn label="Sửa sân" action={{ type: 'facility', name: facility.name }} />
          <EditBtn label="Sửa ảnh" action={{ type: 'photos', facilityName: facility.name }} />
        </div>
      </div>
      <div className="hp-detail-body">
        <div>
          <Manager facility={facility} />
          <dl className="hp-facts">
            <div><dt><CalendarDays aria-hidden="true" />Lịch tập</dt><dd>{perWeek(facility)}</dd></div>
            {facility.pitchType && <div><dt><LandPlot aria-hidden="true" />Loại sân</dt><dd>{facility.pitchType}</dd></div>}
            {facility.openingHours && <div><dt><Clock aria-hidden="true" />Giờ mở cửa</dt><dd>{facility.openingHours}</dd></div>}
          </dl>
          {facility.images.length > 1 && (
            <div className="hp-thumbs">
              {facility.images.map((p, i) => (
                <button type="button" key={p.src} aria-pressed={i === shown} aria-label={`Xem ảnh ${i + 1}: ${p.caption}`} onClick={() => setShown(i)}><img src={p.src} alt="" loading="lazy" /></button>
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="hp-day-head"><h3>Lịch tập và huấn luyện viên</h3><EditBtn kind="add" label="Thêm buổi" action={{ type: 'shift', facilityName: facility.name }} /></div>
          {week.length ? week.flatMap((d) => d.list).map((s) => (
            <section key={s.day + s.start + s.end} className="hp-day">
              <h4>
                {DAY_LABEL[s.day]}<b>{s.start} – {s.end}</b>
                <EditBtn compact label="Sửa giờ tập và HLV" action={{ type: 'shift', facilityName: facility.name, session: s }} />
                <EditBtn compact kind="remove" label="Xóa buổi tập" action={{ type: 'removeShift', facilityName: facility.name, session: s }} />
              </h4>
              <ul>
                {(s.coaches || []).map((c) => <li key={c.name}><Avatar person={c} />{c.name}<EditBtn compact label={`Sửa hồ sơ và ảnh của ${c.name}`} action={{ type: 'staff', name: c.name, position: 'COACH' }} /></li>)}
                {!s.coaches?.length && <li className="is-pending">HLV đang cập nhật</li>}
              </ul>
            </section>
          )) : <p className="hp-note">Chưa có lịch tập. Gọi trung tâm để biết ngày mở lớp.</p>}
        </div>
      </div>
      <div className="hp-detail-bar">
        <p>{trialNote}<CircleCheck aria-hidden="true" /><EditBtn compact label="Sửa dòng này" action={{ type: 'texts', title: 'Sửa dòng cạnh nút gọi', keys: ['trialNote'] }} /></p>
        <CallButton facility={facility} hotline={hotline} />
      </div>
    </Panel>
  );
}

const FIRST_EVENTS = 4;

/** Thông báo các hoạt động sắp tới (Admin đăng ở "Thông tin trung tâm") */
function Upcoming({ events, hotline, texts }) {
  const [all, setAll] = useState(false);
  const shown = all ? events : events.slice(0, FIRST_EVENTS);
  return (
    <section id="sap-toi" className="hp-section hp-upcoming">
      <div>
        <h2>{texts.upcomingTitle}</h2>
        <p>{events.length ? texts.upcomingText : texts.upcomingEmpty}</p>
        <a href={telHref(hotline)} className="hp-btn"><span><Phone aria-hidden="true" />Gọi {hotline}</span></a>
        <div className="hp-tools">
          <EditBtn kind="add" label="Thêm hoạt động" action={{ type: 'events', startNew: true }} />
          <EditBtn label="Sửa chữ" action={{ type: 'texts', title: 'Sửa phần hoạt động sắp tới', keys: ['upcomingTitle', 'upcomingText', 'upcomingEmpty'] }} />
        </div>
      </div>
      {events.length > 0 && (
        <div>
          <ol>
            {shown.map((ev) => {
              const start = parseISODate(ev.startDate);
              const end = ev.endDate && parseISODate(ev.endDate);
              return (
                <li key={ev.id}>
                  <time dateTime={ev.startDate}><b>{start.getDate()}</b>Tháng {start.getMonth() + 1}</time>
                  <div>
                    <h3>{ev.title}</h3>
                    <ul>
                      <li><Clock aria-hidden="true" />{end ? `${shortDate(start)} đến ${shortDate(end)}` : WEEKDAY_LABEL[start.getDay()]}{ev.startTime && `, ${ev.startTime}`}{ev.endTime && ` – ${ev.endTime}`}</li>
                      {ev.location && <li><MapPin aria-hidden="true" />{ev.location}</li>}
                    </ul>
                    {ev.description && <p>{ev.description}</p>}
                  </div>
                  <EditBtn compact label={`Sửa ${ev.title}`} action={{ type: 'events', id: ev.id }} />
                </li>
              );
            })}
          </ol>
          {events.length > FIRST_EVENTS && <button type="button" className="hp-btn hp-btn-dark" aria-expanded={all} onClick={() => setAll((v) => !v)}><span>{all ? 'Thu gọn' : `Xem tất cả ${events.length} hoạt động`}</span></button>}
        </div>
      )}
    </section>
  );
}

const vnDate = (d) => d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Ngày sinh của nhóm tính theo tuổi tròn hôm nay, khớp cách hệ thống xếp nhóm (utils/ageGroup.js) */
function birthRange(name) {
  const i = U_MAX_AGES.indexOf(Number(name.slice(1)));
  if (i < 0) return '';
  const now = new Date();
  const ago = (years, days = 0) => new Date(now.getFullYear() - years, now.getMonth(), now.getDate() + days);
  const from = vnDate(ago(U_MAX_AGES[i] + 1, 1));
  return i === 0 ? `Bé sinh từ ${from} trở lại đây thuộc nhóm ${name}.` : `Học viên sinh từ ${from} đến ${vnDate(ago(U_MAX_AGES[i - 1] + 1))} thuộc nhóm ${name}.`;
}

/** Các nhóm tuổi; bấm để xem ngày sinh tương ứng */
function AgeGroups({ groups }) {
  const [picked, setPicked] = useState(groups[0].name);
  return (
    <div className="hp-ages">
      <div role="group" aria-label="Nhóm tuổi">
        {groups.map((g) => <button type="button" key={g.name} aria-pressed={g.name === picked} onClick={() => setPicked(g.name)}><strong>{g.name}</strong>{g.ages}</button>)}
      </div>
      <p aria-live="polite">{birthRange(picked)}</p>
    </div>
  );
}

/** Khung "Tìm hiểu thêm" của một lớp */
function ClassDetail({ item, hotline, onFacilities, onClose }) {
  return (
    <Panel label={item.name} onClose={onClose} className="hp-class">
      <img src={imageUrl(item.image)} alt="" />
      <div>
        {item.badge && <span className="hp-badge">{item.badge}</span>}
        <h2>{item.name}</h2>
        <p>{item.text}</p>
        {item.detail && <p>{item.detail}</p>}
        <div className="hp-tools">
          <a className="hp-btn" href={telHref(hotline)}><span><Phone aria-hidden="true" />Gọi tư vấn {hotline}</span></a>
          <button type="button" className="hp-btn hp-btn-dark" onClick={onFacilities}><span>Xem sân và lịch tập</span></button>
        </div>
      </div>
    </Panel>
  );
}

const twoDigits = (n) => String(n).padStart(2, '0');

/** Một bài hoạt động: lật ảnh ngay tại chỗ, bấm vào ảnh để xem lớn */
function Story({ story, index, onZoom }) {
  const slides = useMemo(() => toSlides(story.images), [story]);
  const [picked, setPicked] = useState(0);
  const thumbs = useRef(null);
  const now = Math.min(picked, slides.length - 1); // Admin vừa xóa bớt ảnh
  const many = slides.length > 1;
  const show = (i) => {
    const to = (i + slides.length) % slides.length;
    setPicked(to);
    const el = thumbs.current?.children[to];
    if (el) thumbs.current.scrollTo({ left: el.offsetLeft - (thumbs.current.clientWidth - el.clientWidth) / 2, behavior: 'smooth' });
  };
  return (
    <section className="hp-event">
      <div className="hp-event-text">
        {story.label && <p className="hp-event-label">{story.label}</p>}
        <h2>{story.title}</h2>
        <p>{story.text}</p>
        <div className="hp-tools">
          <button type="button" className="hp-btn" onClick={() => onZoom(slides, now)}><span>Xem bộ ảnh ({slides.length})<ArrowUpRight aria-hidden="true" /></span></button>
          <EditBtn label="Sửa bài và ảnh" action={{ type: 'item', list: 'stories', index }} />
        </div>
      </div>
      <div className="hp-event-photo">
        <button type="button" className="hp-zoom" aria-label={`Phóng to: ${slides[now].caption || story.title}`} onClick={() => onZoom(slides, now)}>
          <img key={slides[now].src} src={slides[now].src} alt={slides[now].caption} loading="lazy" />
        </button>
        <p className="hp-event-count" aria-live="polite"><b>{twoDigits(now + 1)} / {twoDigits(slides.length)}</b>{slides[now].caption && <span>{slides[now].caption}</span>}</p>
        {many && (
          <>
            <button type="button" className="hp-event-arrow" onClick={() => show(now - 1)} aria-label="Ảnh trước"><ChevronLeft /></button>
            <button type="button" className="hp-event-arrow is-next" onClick={() => show(now + 1)} aria-label="Ảnh sau"><ChevronRight /></button>
            <div className="hp-event-thumbs" ref={thumbs}>
              {slides.map((p, i) => <button type="button" key={p.src + i} aria-label={`Ảnh ${i + 1}${p.caption ? `: ${p.caption}` : ''}`} aria-current={i === now || undefined} onClick={() => show(i)}><img src={p.src} alt="" loading="lazy" /></button>)}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

const FEATURE_ICONS = { coach: UserRoundCheck, field: LandPlot, heart: HeartHandshake, trophy: Trophy, shield: ShieldCheck, team: Users };
const SOCIALS = [['socialFacebook', 'Facebook', Facebook], ['socialYoutube', 'YouTube', Youtube], ['socialZalo', 'Zalo', null], ['socialTiktok', 'TikTok', Music2]];
const SOCIAL_KEYS = SOCIALS.map(([key]) => key);

/** "môi trường *bóng đá* tốt hơn" → chữ giữa hai dấu * có màu cam */
const highlight = (text) => text.split('*').map((part, i) => (i % 2 ? <em key={part + i}>{part}</em> : part));

/** Cuối trang: dải ảnh lớn, các điểm mạnh, lời mời đăng ký và chân trang */
function Ending({ data, content, hotline, user, account, paused, onFacilities }) {
  const { texts, features } = content;
  const slides = useMemo(() => [...new Set(content.banner.map((p) => imageUrl(p.image)))], [content]);
  const winter = isWinter();
  const socials = SOCIALS.filter(([key]) => texts[key].startsWith('https://'));
  return (
    <>
      <section id="lien-he" className="hp-banner">
        <Covers slides={slides} label="Ảnh cuối trang" paused={paused} />
        <div>
          <p className="hp-banner-label">{texts.bannerLabel}</p>
          <h2>{highlight(texts.bannerTitle)}</h2>
          <p>{texts.bannerText}</p>
          <div className="hp-tools">
            <a href="#lop-hoc" className="hp-btn"><span>{texts.bannerButton}<ArrowRight aria-hidden="true" /></span></a>
            <EditBtn label="Sửa chữ" action={{ type: 'texts', title: 'Sửa phần đồng hành cùng con', keys: ['bannerLabel', 'bannerTitle', 'bannerText', 'bannerButton', 'bannerPhoneNote'] }} />
            <EditBtn label="Thêm, đổi ảnh" action={{ type: 'banner' }} />
          </div>
        </div>
        <a href={telHref(hotline)} className="hp-banner-phone">
          <img src={ball} alt="" />
          <span><strong><Phone aria-hidden="true" />{hotline}</strong>{texts.bannerPhoneNote}</span>
        </a>
      </section>

      <section id="gioi-thieu" className="hp-features" aria-label="Vì sao chọn Fireball">
        <ul>
          {features.map((f, index) => {
            const Icon = FEATURE_ICONS[f.icon];
            return (
              <li key={f.title + index}>
                <span>{Icon ? <Icon aria-hidden="true" /> : <img src={ball} alt="" />}</span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
                <EditBtn className="he-corner" compact label={`Sửa ${f.title}`} action={{ type: 'item', list: 'features', index }} />
              </li>
            );
          })}
        </ul>
        {features.length < 8 && <div className="hp-tools"><EditBtn kind="add" label="Thêm điểm mạnh" action={{ type: 'item', list: 'features' }} /></div>}
      </section>

      <section className="hp-join">
        <Trophy className="hp-join-cup" aria-hidden="true" />
        <div>
          <h2>{texts.joinTitle}</h2>
          <p>{texts.joinText}</p>
        </div>
        <EditBtn label="Sửa chữ" action={{ type: 'texts', title: 'Sửa lời mời đăng ký', keys: ['joinTitle', 'joinText', 'joinButton'] }} />
        <Link to={user ? account.to : '/register'} className="hp-btn"><span>{user ? account.label : texts.joinButton}<ArrowRight aria-hidden="true" /></span></Link>
        <img src={ball} alt="" />
      </section>

      <footer className={`hp-footer ${winter && !texts.footerImage ? 'is-winter' : ''}`}>
        <div className="hp-footer-main">
          <div>
            <img src={logoLight} alt="Fireball Football Academy for Kids" />
            <strong>{texts.footerTagline}</strong>
            <p>{texts.footerText}</p>
            {socials.length > 0 && (
              <ul className="hp-socials">
                {socials.map(([key, name, Icon]) => <li key={key}><a href={texts[key]} target="_blank" rel="noreferrer" aria-label={name} title={name}>{Icon ? <Icon aria-hidden="true" /> : name}</a></li>)}
              </ul>
            )}
            <div className="hp-tools">
              <EditBtn label="Sửa chữ" action={{ type: 'texts', title: 'Sửa chữ ở chân trang', keys: ['footerTagline', 'footerText', 'footerSlogan'] }} />
              <EditBtn label="Link mạng xã hội" action={{ type: 'texts', title: 'Sửa link mạng xã hội', note: 'Dán link trang của trung tâm. Ô nào để trống thì biểu tượng đó không hiện.', keys: SOCIAL_KEYS }} />
            </div>
          </div>
          <nav aria-label="Liên kết nhanh">
            <h3>Liên kết nhanh</h3>
            <a href="#gioi-thieu"><ChevronRight aria-hidden="true" />Giới thiệu</a>
            <button type="button" onClick={onFacilities}><ChevronRight aria-hidden="true" />{texts.navFacilities}</button>
            <a href="#lop-hoc"><ChevronRight aria-hidden="true" />{texts.navClasses}</a>
            <a href="#hoat-dong"><ChevronRight aria-hidden="true" />{texts.navStories}</a>
            <a href="#lien-he"><ChevronRight aria-hidden="true" />{texts.navContact}</a>
          </nav>
          <div>
            <h3>Thông tin liên hệ</h3>
            <ul className="hp-contact">
              <li><Phone aria-hidden="true" /><a href={telHref(hotline)}>{hotline}</a></li>
              {data?.address && <li><MapPin aria-hidden="true" /><span>{data.address}</span></li>}
              {data?.email && <li><Mail aria-hidden="true" /><a href={`mailto:${data.email}`}>{data.email}</a></li>}
              {data?.openingHours && <li><Clock aria-hidden="true" /><span>{data.openingHours}</span></li>}
            </ul>
            <div className="hp-tools"><EditBtn label="Sửa liên hệ" action={{ type: 'settings', title: 'Sửa thông tin trung tâm', keys: ['name', 'hotline', 'email', 'address', 'openingHours'], fallback: { hotline: DEFAULT_HOTLINE } }} /></div>
          </div>
        </div>
        <div className="hp-footer-scene">
          <FooterScene winter={winter} custom={texts.footerImage && imageUrl(texts.footerImage)} />
          <EditBtn className="he-corner" label="Đổi ảnh" action={{ type: 'footer' }} />
        </div>
        <div className="hp-footer-bar">
          <p>© {new Date().getFullYear()} Fireball Academy. All rights reserved.</p>
          <p>{texts.footerSlogan}</p>
        </div>
      </footer>
    </>
  );
}

function Header({ account, hotline, texts, onHome, onFacilities }) {
  const [open, setOpen] = useState(false);
  const close = (fn) => () => { setOpen(false); fn?.(); };
  return (
    <header className="hp-header">
      <a href="#top" className="hp-logo" onClick={onHome}><img src={logo} alt="Fireball Football Academy for Kids" /></a>
      <nav id="hp-nav" className={open ? 'is-open' : ''} aria-label="Trang chủ">
        <a href="#top" className="is-active" onClick={close(onHome)}><span>{texts.navHome}</span></a>
        <button type="button" onClick={close(onFacilities)}><span>{texts.navFacilities}</span></button>
        <a href="#sap-toi" onClick={close()}><span>{texts.navUpcoming}</span></a>
        <a href="#lop-hoc" onClick={close()}><span>{texts.navClasses}</span></a>
        <a href="#hoat-dong" onClick={close()}><span>{texts.navStories}</span></a>
        <a href="#danh-gia" onClick={close()}><span>{texts.navReview}</span></a>
        <a href="#lien-he" onClick={close()}><span>{texts.navContact}</span></a>
      </nav>
      <a href={telHref(hotline)} className="hp-header-phone"><Phone aria-hidden="true" />{hotline}</a>
      <Link to={account.to} className="hp-btn"><span>{account.to === '/login' && <LogIn aria-hidden="true" />}{account.label}</span></Link>
      <button type="button" className="hp-menu" aria-expanded={open} aria-controls="hp-nav" aria-label={open ? 'Đóng menu' : 'Mở menu'} onClick={() => setOpen((v) => !v)}>{open ? <X /> : <Menu />}</button>
    </header>
  );
}

const SLIDE_MS = 5000;
const SETTLE_MS = 700;

/**
 * Ảnh bìa: nhiều ảnh thì cứ 5 giây trượt từ phải sang trái; vuốt / kéo hoặc bấm chấm tròn để tự chuyển.
 * move = { to, dir, phase, dx }: ảnh "to" đang vào từ bên phải (dir = 1) hoặc bên trái (dir = -1).
 * phase: drag (theo tay) → go (trượt nốt) hoặc back (trả về chỗ cũ); ready: đặt ảnh sau vào chỗ trước khi trượt.
 */
function Covers({ slides, low, label = 'Ảnh bìa', paused, onReady }) {
  const [index, setIndex] = useState(0);
  const [move, setMove] = useState(null);
  const startX = useRef(null);
  const ref = useRef(null);
  const count = slides.length;
  const now = index % count; // Admin vừa xóa bớt ảnh thì không bị lệch
  const near = (dir) => (now + dir + count) % count;

  useEffect(() => { // tự chuyển
    if (count < 2 || paused || move) return undefined;
    const t = setTimeout(() => setMove({ to: near(1), dir: 1, phase: 'ready' }), SLIDE_MS);
    return () => clearTimeout(t);
  }, [count, paused, move, now]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (move?.phase === 'ready') {
      ref.current.getBoundingClientRect(); // để trình duyệt nhận vị trí ban đầu rồi mới trượt
      setMove((m) => ({ ...m, phase: 'go' }));
    }
    if (move?.phase !== 'go' && move?.phase !== 'back') return undefined;
    const t = setTimeout(() => {
      if (move.phase === 'go') setIndex(move.to);
      setMove(null);
    }, SETTLE_MS);
    return () => clearTimeout(t);
  }, [move]);

  const down = (e) => {
    if (count < 2 || move || e.button > 0) return;
    startX.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const drag = (e) => {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    const dir = dx < 0 ? 1 : -1;
    setMove({ to: near(dir), dir, phase: 'drag', dx });
  };
  const drop = (e) => {
    if (startX.current === null) return;
    const far = Math.abs(e.clientX - startX.current) > Math.min(90, ref.current.clientWidth * 0.15);
    startX.current = null;
    setMove((m) => m && { ...m, phase: far && e.type === 'pointerup' ? 'go' : 'back' });
  };

  const styleOf = (i) => {
    const isNow = i === now;
    if (!isNow && i !== move?.to) return { visibility: 'hidden' };
    const shift = move?.phase === 'go' ? `${-move.dir * 100}%` : move?.phase === 'drag' ? `${move.dx}px` : '0px';
    return {
      transform: `translateX(calc(${isNow ? 0 : move.dir * 100}% + ${shift}))`,
      transition: move?.phase === 'go' || move?.phase === 'back' ? `transform ${SETTLE_MS}ms cubic-bezier(.4, 0, .2, 1)` : 'none',
    };
  };

  return (
    <div ref={ref} className={`hp-covers ${count > 1 ? 'is-many' : ''}`} onPointerDown={down} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
      {slides.map((src, i) => <SmartPhoto low={low} key={src} src={src} style={styleOf(i)} onReady={i === now ? onReady : undefined} />)}
      {count > 1 && !paused && (
        <div className="hp-dots" role="group" aria-label={label} onPointerDown={(e) => e.stopPropagation()}>
          {slides.map((src, i) => <button type="button" key={src} aria-label={`${label} ${i + 1}`} aria-current={i === (move?.phase === 'go' ? move.to : now) || undefined} onClick={() => { if (!move && i !== now) setMove({ to: i, dir: i > now ? 1 : -1, phase: 'ready' }); }} />)}
        </div>
      )}
    </div>
  );
}

/** Giữ ảnh cũ bên dưới trong lúc ảnh mới hiện dần */
function Backdrop({ src }) {
  const [layers, setLayers] = useState([src]);
  useEffect(() => {
    setLayers((l) => (l[l.length - 1] === src ? l : [...l, src].slice(-2)));
  }, [src]);
  return <div className="hp-backdrop">{layers.map((l) => <SmartPhoto key={l} src={l} />)}</div>;
}

function Rail({ facilities, selected, onSelect }) {
  const ref = useRef(null);
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div className="hp-rail">
      <button type="button" className="hp-arrow" onClick={() => scroll(-1)} aria-label="Các sân trước"><ChevronLeft /></button>
      <div className="hp-rail-track" ref={ref} role="group" aria-label="Chọn sân tập">
        {facilities.map((f) => (
          <button
            type="button"
            key={f.name}
            title={f.address || undefined}
            aria-pressed={selected === f.name}
            onClick={(e) => {
              onSelect(selected === f.name ? null : f.name);
              e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
            }}
          >
            <span><strong>{f.name}</strong>{f.address ? <small><MapPin aria-hidden="true" />{f.address}</small> : <small className="is-pending">Địa chỉ đang cập nhật</small>}</span>
          </button>
        ))}
      </div>
      <button type="button" className="hp-arrow" onClick={() => scroll(1)} aria-label="Các sân tiếp theo"><ChevronRight /></button>
    </div>
  );
}

export default function HomePage() {
  const { user, checking } = useAuth();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState(null);
  const [panel, setPanel] = useState(null); // { type: 'all' } | { type: 'detail', name } | { type: 'images', items, start }

  const load = () => {
    setFailed(false);
    homeApi.get().then(setData).catch(() => setFailed(true));
  };
  useEffect(load, []);
  useEffect(() => { // mạng chậm cũng không chặn người xem quá lâu
    const t = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(t);
  }, []);

  // Chỉ Admin (đã được backend xác nhận) mới có nút sửa; backend cũng chặn mọi vai trò khác
  const isAdmin = !checking && user?.role === ROLES.ADMIN;
  const [editing, setEditing] = useState(true);
  const [action, setAction] = useState(null);
  const [toast, setToast] = useState(null); // { text, error }
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), toast.error ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [toast]);
  const closeEditor = () => { // các khung tự lưu từng thay đổi (ảnh, hoạt động, hồ sơ) cần tải lại khi đóng
    if (['photos', 'events', 'staff'].includes(action?.type)) load();
    setAction(null);
  };
  const saved = (text, extra) => {
    setAction(null);
    setToast({ text });
    if (extra?.rename) {
      const [from, to] = extra.rename;
      setSelected((v) => (v === from ? to : v));
      setPanel((v) => (v?.name === from ? { ...v, name: to } : v));
    }
    load();
  };

  const content = useMemo(() => withDefaults(data?.content), [data]);
  const { texts } = content;
  const photos = data?.photos || [];
  const facilities = useMemo(() => withImages(data?.facilities || [], data?.photos || []), [data]);
  const current = facilities.find((f) => f.name === selected);
  const detail = panel?.type === 'detail' && facilities.find((f) => f.name === panel.name);
  const covers = photos.filter((p) => p.cover);
  const hotline = data?.hotline || DEFAULT_HOTLINE;
  const slogan = (data?.slogan || DEFAULT_SLOGAN).split(/,\s+/);
  // Thư viện: ảnh và video Admin thêm đứng trước (mới nhất trước), rồi tới ảnh có sẵn
  const gallery = useMemo(() => [
    ...(data?.photos || []).filter((p) => !p.cover).map((p) => ({
      key: p.id,
      src: homePhotoUrl(p.id),
      thumb: homeThumbUrl(p.id),
      video: p.videoFile ? { name: 'Video', file: homeVideoUrl(p.id), thumb: homeThumbUrl(p.id) } : p.videoUrl ? parseVideo(p.videoUrl) : null,
      caption: [p.caption, p.facilityName].filter(Boolean).join(', '),
      edit: { type: 'photo', id: p.id, caption: p.caption || '', facilityName: p.facilityName || '', isVideo: !!(p.videoUrl || p.videoFile) },
      skip: p.videoUrl && !parseVideo(p.videoUrl),
    })).filter((p) => !p.skip),
    ...toSlides(content.moments).map((p, index) => ({ ...p, key: `co-san-${index}`, thumb: p.src, edit: { type: 'item', list: 'moments', index } })),
  ], [data, content]);
  const slides = covers.length ? covers.map((p) => homePhotoUrl(p.id)) : [coachesPhoto];
  const account = user
    ? { to: homePathFor(user.role), label: user.role === ROLES.PARENT ? 'Trang phụ huynh' : 'Trang quản lý' }
    : { to: '/login', label: 'Đăng nhập' };
  const openAll = () => setPanel({ type: 'all' });
  const closePanel = () => setPanel(null);
  const showImages = (items, start = 0) => setPanel({ type: 'images', items, start });

  return (
    <EditContext.Provider value={isAdmin && editing && data ? setAction : null}>
    <div className={`hp ${isAdmin ? 'is-admin' : ''}`} id="top">
      <div className={`hp-splash ${ready ? 'is-done' : ''}`} aria-hidden="true"><img src={ball} alt="" /></div>
      {isAdmin && (
        <div className="he-bar" role="region" aria-label="Sửa trang chủ">
          <p>{editing ? 'Bạn đang sửa trang chủ' : 'Bạn đang xem như khách'}</p>
          <EditBtn label="Sửa menu" action={{ type: 'texts', title: 'Sửa tên các mục trên menu', keys: ['navHome', 'navFacilities', 'navUpcoming', 'navClasses', 'navStories', 'navReview', 'navContact'] }} />
          <EditBtn kind="add" label="Thêm sân" action={{ type: 'facility' }} />
          <button type="button" className="he-toggle" onClick={() => setEditing((v) => !v)}>{editing ? 'Xem như khách' : 'Sửa trang chủ'}</button>
        </div>
      )}
      <Header account={account} hotline={hotline} texts={texts} onHome={() => setSelected(null)} onFacilities={openAll} />

      <main>
        <section className="hp-stage">
          <div className="hp-intro">
            <h1>{slogan.map((part, i) => <span key={part}>{part}{i < slogan.length - 1 ? ', ' : ''}</span>)}</h1>
            <div className="hp-tools">
              <EditBtn label="Sửa khẩu hiệu" action={{ type: 'settings', title: 'Sửa khẩu hiệu', keys: ['slogan'], fallback: { slogan: DEFAULT_SLOGAN } }} />
              <EditBtn label="Đổi ảnh bìa" action={{ type: 'photos', covers: true }} />
            </div>
          </div>

          <div className="hp-scene">
            <Covers low slides={slides} paused={!!(current || panel || action)} onReady={() => setReady(true)} />
            {current && <Backdrop src={current.images[0].src} />}
            {current && (
              <div className="hp-selection" key={current.name}>
                <ul className="hp-cards">
                  {current.sessions.map((s, i) => (
                    <li key={s.day + s.start + s.end} style={{ '--i': i }}>
                      <strong>{DAY_LABEL[s.day]}</strong>
                      <b>{s.start} – {s.end}</b>
                      <span>{minutes(s.end) - minutes(s.start)} phút</span>
                    </li>
                  ))}
                </ul>
                <div className="hp-strip" aria-live="polite">
                  <strong>{current.name}</strong>
                  <span>{perWeek(current)}</span>
                  <EditBtn label="Sửa sân" action={{ type: 'facility', name: current.name }} />
                  <button type="button" className="hp-btn" onClick={() => setPanel({ type: 'detail', name: current.name })}><span>Xem sân này</span></button>
                </div>
              </div>
            )}
          </div>

          {facilities.length > 0 && <Rail facilities={facilities} selected={selected} onSelect={setSelected} />}
          {!facilities.length && (
            <p className="hp-rail-note">
              {failed && <>Chưa tải được danh sách sân. <button type="button" onClick={load}>Tải lại</button></>}
              {!failed && (data ? 'Danh sách sân đang được cập nhật.' : 'Đang tải danh sách sân...')}
            </p>
          )}
        </section>

        {data && <Upcoming events={data.events || []} hotline={hotline} texts={texts} />}

        <section id="lop-hoc" className="hp-section">
          <div className="hp-head">
            <div className="hp-title"><h2>{texts.classesTitle}</h2><EditBtn compact label="Sửa tiêu đề" action={{ type: 'texts', title: 'Sửa tiêu đề phần lớp học', keys: ['classesTitle'] }} /></div>
            <div className="hp-tools">
              <EditBtn kind="add" label="Thêm lớp" action={{ type: 'item', list: 'classes' }} />
              <EditBtn label="Sửa poster" action={{ type: 'poster' }} />
              <button type="button" className="hp-btn hp-btn-soft" onClick={() => showImages(toSlides([content.poster]))}><span><FileText aria-hidden="true" />{texts.posterButton}</span></button>
            </div>
          </div>
          <ul className="hp-classes">
            {content.classes.map((c, index) => (
              <li key={c.name + c.image} className={c.featured ? 'is-featured' : undefined}>
                <EditBtn className="he-corner" label="Sửa lớp" action={{ type: 'item', list: 'classes', index }} />
                <img src={imageUrl(c.image)} alt="" loading="lazy" />
                {c.badge && <span className="hp-badge">{c.badge}</span>}
                <div>
                  <h3>{c.name}</h3>
                  <p>{c.text}</p>
                  <button type="button" aria-label={`Tìm hiểu thêm về ${c.name}`} onClick={() => setPanel({ type: 'class', index })}>Tìm hiểu thêm<ArrowRight aria-hidden="true" /></button>
                </div>
              </li>
            ))}
          </ul>
          {data?.ageGroups?.length > 0 && <AgeGroups groups={data.ageGroups} />}
        </section>

        <div id="hoat-dong" className="hp-stories">
          {content.stories.map((st, index) => <Story key={st.title + index} story={st} index={index} onZoom={showImages} />)}
          <div className="hp-add-story"><EditBtn kind="add" label="Thêm bài hoạt động" action={{ type: 'item', list: 'stories' }} /></div>
        </div>

        <section className="hp-section">
          <div className="hp-title">
            <h2>{texts.galleryTitle}</h2>
            <EditBtn compact label="Sửa tiêu đề" action={{ type: 'texts', title: 'Sửa tiêu đề phần ảnh', keys: ['galleryTitle'] }} />
            {gallery.length > 0 && <button type="button" className="hp-btn hp-btn-soft hp-see-all" onClick={() => setPanel({ type: 'library' })}><span>{isAdmin && editing ? 'Thêm và quản lý ảnh, video' : 'Xem tất cả ảnh và video'}<ArrowRight aria-hidden="true" /></span></button>}
            {!gallery.length && isAdmin && <button type="button" className="hp-btn hp-btn-soft hp-see-all" onClick={() => setPanel({ type: 'library' })}><span>Thêm ảnh, video</span></button>}
          </div>
          <GalleryFront items={gallery} onOpen={(i) => showImages(gallery, i)} onAll={() => setPanel({ type: 'library' })} />
        </section>
      </main>

      <CoachReview facilities={facilities} texts={texts} user={user} Avatar={Avatar} />
      <Ending data={data} content={content} hotline={hotline} user={user} account={account} paused={!!(panel || action)} onFacilities={openAll} />

      {panel?.type === 'all' && <AllFacilities facilities={facilities} hotline={hotline} onOpen={(name) => setPanel({ type: 'detail', name })} onClose={closePanel} />}
      {detail && <FacilityDetail key={detail.name} facility={detail} hotline={hotline} trialNote={texts.trialNote} onBack={openAll} onClose={closePanel} />}
      {panel?.type === 'class' && content.classes[panel.index] && <ClassDetail item={content.classes[panel.index]} hotline={hotline} onFacilities={openAll} onClose={closePanel} />}
      {panel?.type === 'library' && <Library title={texts.galleryTitle} items={gallery} Panel={Panel} Viewer={ImageViewer} onChanged={load} onClose={closePanel} />}
      {panel?.type === 'images' && <ImageViewer items={panel.items} start={panel.start} onClose={closePanel} />}
      {isAdmin && action && (
        <Suspense fallback={null}>
          <HomeEditor key={JSON.stringify(action)} action={action} data={data} content={content} onDone={saved} onClose={closeEditor} onError={(text) => { setAction(null); setToast({ text, error: true }); }} />
        </Suspense>
      )}
      {toast && <p className={`he-toast ${toast.error ? 'is-error' : ''}`} role="status">{toast.text}</p>}
    </div>
    </EditContext.Provider>
  );
}
