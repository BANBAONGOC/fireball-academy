import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import homeApi from '../../api/homeApi';
import facilityApi from '../../api/facilityApi';
import scheduleApi, { DAYS, normalizeName } from '../../api/scheduleApi';
import settingsApi from '../../api/settingsApi';
import staffApi from '../../api/staffApi';
import { TEXTS } from '../../pages/home/homeDefaults';
import { parseVideo } from '../../utils/video';
import { getErrorMessage } from '../../utils/errors';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import FacilityFormModal from '../facilities/FacilityFormModal.jsx';
import ShiftFormModal from '../schedule/ShiftFormModal.jsx';
import StaffFormModal from '../staff/StaffFormModal.jsx';
import EditDialog, { Layer } from './EditDialog.jsx';
import HomeEventsPanel from './HomeEventsPanel.jsx';
import HomePhotosPanel from './HomePhotosPanel.jsx';

const POSITIONS = ['MANAGER', 'COACH'];

const SETTINGS = {
  name: { label: 'Tên trung tâm', max: 150, required: true },
  slogan: { label: 'Khẩu hiệu (chữ sau dấu phẩy xuống dòng và có màu cam)', max: 200 },
  hotline: { label: 'Số điện thoại trung tâm', max: 50 },
  email: { label: 'Email', max: 100 },
  address: { label: 'Địa chỉ văn phòng', max: 255 },
  openingHours: { label: 'Giờ hoạt động', max: 100 },
};

/** Các danh sách Admin thêm / sửa / xóa từng mục */
const LISTS = {
  classes: {
    noun: 'lớp học',
    fields: [{ key: 'name', label: 'Tên lớp', max: 80, required: true }, { key: 'badge', label: 'Nhãn trên ảnh', max: 40 }, { key: 'text', label: 'Mô tả ngắn', type: 'long', max: 300 }, { key: 'detail', label: 'Nội dung khi bấm Tìm hiểu thêm (mục tiêu, cách học, đồ cần mang...)', type: 'long', max: 1500 }, { key: 'featured', label: 'Làm nổi bật (viền cam)', type: 'check' }, { key: 'image', label: 'Ảnh', type: 'image', required: true }],
  },
  stories: {
    noun: 'bài hoạt động',
    fields: [{ key: 'label', label: 'Dòng nhỏ phía trên tiêu đề', max: 40 }, { key: 'title', label: 'Tiêu đề', max: 120, required: true }, { key: 'text', label: 'Nội dung', type: 'long', max: 800 }, { key: 'images', label: 'Ảnh (ảnh đầu tiên là ảnh chính)', type: 'pictures', required: true }],
  },
  features: {
    noun: 'điểm mạnh',
    fields: [
      { key: 'title', label: 'Tiêu đề', max: 60, required: true },
      { key: 'text', label: 'Mô tả', max: 160 },
      { key: 'icon', label: 'Biểu tượng', type: 'select', options: [['ball', 'Quả bóng'], ['coach', 'Huấn luyện viên'], ['field', 'Sân tập'], ['heart', 'Trái tim'], ['trophy', 'Cúp'], ['shield', 'An toàn'], ['team', 'Đội nhóm']] },
    ],
  },
  moments: {
    noun: 'ảnh',
    fields: [{ key: 'image', label: 'Ảnh', type: 'image', required: true }, { key: 'caption', label: 'Chú thích', max: 150 }],
  },
};

const sessionText = (s) => `${DAYS.find((d) => d.key === s.day).label} ${s.start} – ${s.end}`;
const isSession = (f, s) => (x) => x.facilityName === f && x.dayOfWeek === s.day && x.startTime === s.start && x.endTime === s.end;

/** Nạp dữ liệu quản lý trước khi mở form; lỗi thì báo ra trang */
function useLoad(loader, onError) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let alive = true;
    loader().then((d) => { if (alive) setData(d); }).catch((e) => { if (alive) onError(e.isAxiosError ? getErrorMessage(e, 'Không tải được dữ liệu để sửa') : 'Thông tin này vừa thay đổi. Hãy tải lại trang rồi thử lại.'); });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return [data, setData];
}

function useSave(done) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const save = async (action, message) => {
    setSaving(true);
    setError('');
    try {
      const extra = await action();
      done(message, extra);
    } catch (e) {
      setError(getErrorMessage(e, 'Lưu thất bại'));
      setSaving(false);
    }
  };
  return { saving, setSaving, error, setError, save };
}

const ErrorToast = ({ children }) => (children ? <p className="he-toast is-error" role="alert">{children}</p> : null);

/** Sửa / thêm sân. Phần học phí và hợp đồng vẫn sửa ở trang Cơ sở tập luyện. */
function FacilityEditor({ name, done, onClose, onError }) {
  const { saving, error, save } = useSave(done);
  const [data] = useLoad(async () => {
    const found = name && (await facilityApi.list()).find((f) => f.name === name);
    if (name && !found) throw new Error();
    return { initial: found || null };
  }, onError);
  if (!data) return null;
  const submit = (payload) => save(async () => {
    const saved = data.initial ? await facilityApi.update(data.initial.id, payload) : await facilityApi.create(payload);
    return { rename: name && [name, saved?.name || payload.name] };
  }, data.initial ? 'Đã lưu thông tin sân' : 'Đã thêm sân mới');
  return (
    <Layer label="Sửa sân" onClose={onClose}>
      <FacilityFormModal open isAdmin generalOnly initial={data.initial} saving={saving} onSubmit={submit} onClose={onClose} />
      <ErrorToast>{error}</ErrorToast>
    </Layer>
  );
}

/** Sửa / thêm một buổi tập (là ca dạy trong Lịch làm việc) */
function ShiftEditor({ facilityName, session, done, onClose, onError }) {
  const { saving, error, save } = useSave(done);
  const [picked, setPicked] = useState(null);
  const [data] = useLoad(async () => {
    const [shifts, facilities, staff] = await Promise.all([scheduleApi.list(), facilityApi.list(), staffApi.list()]);
    const matches = session ? shifts.filter(isSession(facilityName, session)) : [];
    if (session && !matches.length) throw new Error();
    const names = [...staff.filter((s) => s.position === 'COACH' && s.status !== 'LEFT').map((s) => s.fullName), ...shifts.flatMap((s) => s.coaches.map((c) => c.name))];
    return { matches, facilities, defaults: { facilityName }, coachNames: [...new Set(names)].sort((a, b) => a.localeCompare(b, 'vi')) };
  }, onError);
  if (!data) return null;
  const { matches } = data;
  const initial = session ? (matches.length === 1 ? matches[0] : picked) : null;
  if (session && !initial) { // cùng giờ có nhiều ca (chia nhóm): hỏi sửa ca nào
    return (
      <Layer label="Chọn ca cần sửa" onClose={onClose}>
        <div className="he-form">
          <header><h2>{sessionText(session)} có {matches.length} ca</h2><button type="button" onClick={onClose} aria-label="Đóng"><X /></button></header>
          <div className="he-fields">
            {matches.map((m) => <button key={m.id} type="button" className="he-choice" onClick={() => setPicked(m)}>{m.coaches.map((c) => c.name).join(', ') || 'Chưa có HLV'}</button>)}
          </div>
        </div>
      </Layer>
    );
  }
  return (
    <Layer label="Sửa buổi tập" onClose={onClose}>
      <ShiftFormModal
        open
        initial={initial}
        defaults={data.defaults}
        facilities={data.facilities}
        coachNames={data.coachNames}
        saving={saving}
        onSubmit={(payload) => save(async () => { await (initial ? scheduleApi.update(initial.id, payload) : scheduleApi.create(payload)); }, initial ? 'Đã lưu buổi tập' : 'Đã thêm buổi tập')}
        onClose={onClose}
      />
      <ErrorToast>{error}</ErrorToast>
    </Layer>
  );
}

function ShiftRemover({ facilityName, session, done, onClose, onError }) {
  const { saving, error, save } = useSave(done);
  const [matches] = useLoad(async () => (await scheduleApi.list()).filter(isSession(facilityName, session)), onError);
  if (!matches) return null;
  return (
    <Layer label="Xóa buổi tập" onClose={onClose}>
      <ConfirmDialog
        open
        title="Xóa buổi tập?"
        message={`Xóa buổi ${sessionText(session)} tại ${facilityName}${matches.length > 1 ? ` (${matches.length} ca)` : ''}. Buổi này cũng bị xóa khỏi Lịch làm việc.`}
        confirmText="Xóa buổi tập"
        loading={saving}
        onConfirm={() => save(async () => { for (const m of matches) await scheduleApi.remove(m.id); }, 'Đã xóa buổi tập')}
        onCancel={onClose}
      />
      <ErrorToast>{error}</ErrorToast>
    </Layer>
  );
}

/** Hồ sơ và ảnh đại diện của quản lý / HLV; chưa có hồ sơ thì tạo mới với tên đó */
function StaffEditor({ name, position, done, onClose, onError }) {
  const { saving, setSaving, error, setError, save } = useSave(done);
  const [data, setData] = useLoad(async () => ({
    initial: (await staffApi.list()).find((s) => normalizeName(s.fullName) === normalizeName(name)) || null,
    defaults: { fullName: name, position },
  }), onError);
  if (!data) return null;
  const submit = async (payload) => {
    if (data.initial) {
      save(async () => { await staffApi.update(data.initial.id, payload); }, 'Đã lưu hồ sơ');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const created = await staffApi.create(payload);
      setData((d) => ({ ...d, initial: created })); // giữ form mở để thêm ảnh
    } catch (e) {
      setError(getErrorMessage(e, 'Lưu thất bại'));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Layer label="Sửa hồ sơ" onClose={onClose}>
      <StaffFormModal open initial={data.initial} defaults={data.defaults} positions={POSITIONS} canSeePay saving={saving} onSubmit={submit} onClose={onClose} onPhotoChanged={() => {}} />
      <ErrorToast>{error}</ErrorToast>
    </Layer>
  );
}

/**
 * Form sửa đang mở trên trang chủ (chỉ Admin). action.type:
 * texts {title, keys, note?} | settings {title, keys} | item {list, index} | poster | banner | footer | photo {id, caption, facilityName, isVideo} | video
 * facility {name?} | shift {facilityName, session?} | removeShift {facilityName, session} | staff {name, position}
 * photos {facilityName? | covers?} | events {id?}
 * onDone(message, { rename }): đã lưu, cần tải lại trang chủ. onClose: đóng form.
 */
export default function HomeEditor({ action, data, content, onDone, onClose, onError }) {
  const common = { onClose };
  const rest = { done: onDone, onClose, onError };

  if (action.type === 'texts') {
    return (
      <EditDialog
        {...common}
        title={action.title}
        note={action.note || 'Để trống ô nào thì ô đó quay về nội dung gốc.'}
        fields={action.keys.map((key) => ({ key, label: TEXTS[key].label, max: TEXTS[key].max, type: TEXTS[key].long ? 'long' : 'text' }))}
        value={Object.fromEntries(action.keys.map((k) => [k, content.texts[k]]))}
        onSave={async (texts) => {
          const bad = action.keys.find((k) => TEXTS[k].url && texts[k] && !/^https:\/\/\S+$/.test(texts[k]));
          if (bad) throw new Error(`${TEXTS[bad].label} phải bắt đầu bằng https://`);
          await homeApi.saveContent({ texts });
          onDone('Đã lưu');
        }}
      />
    );
  }
  if (action.type === 'settings') {
    return (
      <EditDialog
        {...common}
        title={action.title}
        fields={action.keys.map((key) => ({ key, ...SETTINGS[key] }))}
        value={Object.fromEntries(action.keys.map((k) => [k, data[k] || action.fallback?.[k] || '']))}
        onSave={async (values) => {
          const s = await settingsApi.get();
          await settingsApi.update({
            ...Object.fromEntries(Object.keys(SETTINGS).map((k) => [k, s[k] || ''])),
            rules: s.rules || [],
            classes: (s.classes || []).map((c) => ({ name: c.name, fee: c.fee, ageRange: c.ageRange || '' })),
            ...values,
          });
          onDone('Đã lưu');
        }}
      />
    );
  }
  if (action.type === 'item') {
    const { noun, fields } = LISTS[action.list];
    const list = content[action.list];
    const isNew = action.index === undefined;
    const save = async (next, message) => { await homeApi.saveContent({ [action.list]: next }); onDone(message); };
    return (
      <EditDialog
        {...common}
        title={`${isNew ? 'Thêm' : 'Sửa'} ${noun}`}
        fields={fields}
        value={isNew ? Object.fromEntries(fields.filter((f) => f.options).map((f) => [f.key, f.options[0][0]])) : list[action.index]}
        saveText={isNew ? `Thêm ${noun}` : undefined}
        onSave={(item) => save(isNew ? [...list, item] : list.map((x, i) => (i === action.index ? item : x)), isNew ? `Đã thêm ${noun}` : 'Đã lưu')}
        onDelete={isNew ? undefined : () => save(list.filter((_, i) => i !== action.index), `Đã xóa ${noun}`)}
      />
    );
  }
  if (action.type === 'photo') {
    return (
      <EditDialog
        {...common}
        title={action.isVideo ? 'Sửa video' : 'Sửa ảnh'}
        fields={[{ key: 'caption', label: 'Chú thích', max: 150 }]}
        value={{ caption: action.caption }}
        onSave={async ({ caption }) => { await homeApi.updatePhoto(action.id, { caption, facilityName: action.facilityName }); onDone('Đã lưu'); }}
        onDelete={async () => { await homeApi.removePhoto(action.id); onDone(action.isVideo ? 'Đã xóa video' : 'Đã xóa ảnh'); }}
      />
    );
  }
  if (action.type === 'video') {
    return (
      <EditDialog
        {...common}
        title="Dán link video"
        note="Dùng cho video đã đăng công khai trên YouTube, Facebook hoặc TikTok. Video trong máy thì bấm Thêm ảnh, video từ máy."
        fields={[{ key: 'videoUrl', label: 'Link video', max: 400, required: true }, { key: 'caption', label: 'Chú thích', max: 150 }]}
        value={{ videoUrl: '', caption: '' }}
        saveText="Thêm video"
        onSave={async (values) => {
          if (!parseVideo(values.videoUrl)) throw new Error('Link chưa đúng. Hãy mở video rồi chép link đầy đủ của YouTube, Facebook hoặc TikTok, bắt đầu bằng https://');
          await homeApi.addVideo(values);
          onDone('Đã thêm video');
        }}
      />
    );
  }
  if (action.type === 'footer') {
    const save = async (footerImage, message) => { await homeApi.saveContent({ texts: { footerImage } }); onDone(message); };
    const current = content.texts.footerImage;
    return (
      <EditDialog
        {...common}
        title="Ảnh ở chân trang"
        note={current ? 'Bấm Xóa để quay về ảnh có sẵn.' : 'Đang dùng ảnh có sẵn: cảnh Giáng sinh từ 1/12 đến 6/1, ngày thường là ảnh buổi tập tối của trung tâm. Tải ảnh lên nếu muốn dùng ảnh riêng, nên chọn ảnh ngang.'}
        fields={[{ key: 'image', label: 'Ảnh riêng', type: 'image', required: true }]}
        value={{ image: current }}
        onSave={({ image }) => save(image, 'Đã đổi ảnh chân trang')}
        onDelete={current ? () => save('', 'Đã quay về cảnh có sẵn') : undefined}
      />
    );
  }
  if (action.type === 'banner') {
    return (
      <EditDialog
        {...common}
        title="Sửa ảnh cuối trang"
        note="Có từ 2 ảnh trở lên thì cứ 5 giây tự chuyển. Chữ nằm bên trái, nên chọn ảnh ngang có người ở giữa hoặc bên phải."
        fields={[{ key: 'banner', label: 'Ảnh', type: 'pictures', required: true }]}
        value={{ banner: content.banner }}
        onSave={async ({ banner }) => { await homeApi.saveContent({ banner }); onDone('Đã lưu ảnh'); }}
      />
    );
  }
  if (action.type === 'poster') {
    return (
      <EditDialog
        {...common}
        title="Sửa poster tuyển sinh"
        fields={[{ key: 'posterButton', label: TEXTS.posterButton.label, max: TEXTS.posterButton.max }, { key: 'image', label: 'Ảnh poster', type: 'image', required: true }, { key: 'caption', label: 'Chú thích', max: 150 }]}
        value={{ ...content.poster, posterButton: content.texts.posterButton }}
        onSave={async ({ posterButton, ...poster }) => { await homeApi.saveContent({ poster, texts: { posterButton } }); onDone('Đã lưu poster'); }}
      />
    );
  }
  if (action.type === 'facility') return <FacilityEditor name={action.name} {...rest} />;
  if (action.type === 'shift') return <ShiftEditor facilityName={action.facilityName} session={action.session} {...rest} />;
  if (action.type === 'removeShift') return <ShiftRemover facilityName={action.facilityName} session={action.session} {...rest} />;
  if (action.type === 'staff') return <StaffEditor name={action.name} position={action.position} {...rest} />;

  // Hai khung quản lý có sẵn: tự lưu từng thay đổi
  return (
    <Layer label={action.type === 'events' ? 'Hoạt động sắp tới' : 'Ảnh trang chủ'} onClose={onClose}>
      <div className="he-sheet">
        <div><p>Thay đổi được lưu ngay.</p><button type="button" className="he-save" onClick={onClose}>Xong</button></div>
        {action.type === 'events' ? <HomeEventsPanel editId={action.id} startNew={action.startNew} /> : <HomePhotosPanel embedded facilityName={action.facilityName} covers={action.covers} />}
      </div>
    </Layer>
  );
}
