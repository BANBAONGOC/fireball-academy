import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CheckCheck, Save, ImagePlus, X, UserX, Clock, Camera, Trash2 } from 'lucide-react';
import staffAttendanceApi, { STAFF_ATTENDANCE_STATUS } from '../../api/staffAttendanceApi';
import { useFacilityNames } from '../../api/facilityApi';
import { useScope } from '../../api/authApi';
import { getErrorMessage } from '../../utils/errors';
import { addDays, parseISODate, toISODate, WEEKDAY_LABEL } from '../../utils/dates';

const MAX_IMAGE_CHARS = 850000;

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

const isAbsence = (st) => st === 'ABSENT' || st === 'EXCUSED';
const hasNote = (st) => isAbsence(st) || st === 'LATE';
const norm = (d) => ({ note: d?.note || '', evidenceImage: d?.evidenceImage || null });

/** Điểm danh một cơ sở trong một ngày (compact = hiển thị gọn khi xem tất cả cơ sở). */
function FacilityAttendance({ kind, facility, date, readOnly, compact, setToast, setPreview }) {
  const isCoach = kind === 'COACH';
  const noun = isCoach ? 'HLV' : 'quản lý';
  const [showPhotos, setShowPhotos] = useState(!compact);
  const [rows, setRows] = useState([]);
  const [records, setRecords] = useState({}); // staffKey -> status
  const [saved, setSaved] = useState({});
  const [details, setDetails] = useState({}); // staffKey -> { note, evidenceImage }
  const [savedDetails, setSavedDetails] = useState({});
  const [photos, setPhotos] = useState([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const applyRows = (list) => {
    const st = Object.fromEntries(list.filter((r) => r.status).map((r) => [r.staffKey, r.status]));
    const dt = Object.fromEntries(list.map((r) => [r.staffKey, norm(r)]));
    setRows(list);
    setSaved(st);
    setRecords(st);
    setSavedDetails(dt);
    setDetails(dt);
  };

  useEffect(() => {
    if (!facility) return;
    setLoading(true);
    setError('');
    staffAttendanceApi.roster(kind, facility, date)
      .then(applyRows)
      .catch((e) => setError(getErrorMessage(e, 'Không tải được danh sách điểm danh')))
      .finally(() => setLoading(false));
  }, [kind, facility, date]);

  // Hình ảnh của ngày (theo cơ sở) – khi xem tất cả cơ sở chỉ tải khi bấm xem
  useEffect(() => {
    setPhotos([]);
    if (!facility || !showPhotos) return;
    staffAttendanceApi.photos(kind, facility, date).then(setPhotos).catch(() => {});
  }, [kind, facility, date, showPhotos]);

  const addPhoto = async (file) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      const image = await compressImage(file);
      setPhotos(await staffAttendanceApi.addPhoto({ kind, facilityName: facility, date, image }));
      setToast('Đã tải ảnh lên');
    } catch (e) {
      setToast(getErrorMessage(e, e.message || 'Không tải được ảnh'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async (index) => {
    setPhotoBusy(true);
    try {
      setPhotos(await staffAttendanceApi.removePhoto(kind, facility, date, index));
    } catch (e) {
      setToast(getErrorMessage(e, 'Không xóa được ảnh'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const d = parseISODate(date);
  const today = toISODate(new Date());
  const isFuture = date > today;

  const count = (st) => rows.filter((r) => records[r.staffKey] === st).length;
  const marked = rows.filter((r) => records[r.staffKey]).length;
  const sameDetail = (a, b) => norm(a).note === norm(b).note && norm(a).evidenceImage === norm(b).evidenceImage;
  const rowDirty = (r) => records[r.staffKey] !== saved[r.staffKey]
    || (hasNote(records[r.staffKey]) && !sameDetail(details[r.staffKey], savedDetails[r.staffKey]));
  const dirty = useMemo(() => rows.some(rowDirty), [rows, records, details, saved, savedDetails]); // eslint-disable-line

  const setAll = (status) => setRecords(Object.fromEntries(rows.map((r) => [r.staffKey, status])));
  const setDetail = (key, patch) => setDetails((m) => ({ ...m, [key]: { ...norm(m[key]), ...patch } }));

  const pickImage = async (key, file) => {
    if (!file) return;
    try {
      setDetail(key, { evidenceImage: await compressImage(file) });
    } catch (e) {
      setToast(e.message || 'Không thêm được ảnh');
    }
  };

  const save = async () => {
    const items = rows.filter((r) => records[r.staffKey]).map((r) => {
      const status = records[r.staffKey];
      const cur = norm(details[r.staffKey]);
      const old = norm(savedDetails[r.staffKey]);
      const item = { staffKey: r.staffKey, status, note: hasNote(status) ? cur.note.trim() : '' };
      if (isAbsence(status) && cur.evidenceImage !== old.evidenceImage) item.evidenceImage = cur.evidenceImage || '';
      return item;
    });
    if (!items.length) return setToast(`Chưa điểm danh ${noun} nào`);
    setSaving(true);
    try {
      const list = await staffAttendanceApi.save({ kind, facilityName: facility, date, records: items });
      applyRows(list);
      setToast(`Đã lưu điểm danh ${items.length} ${noun} tại ${facility}`);
    } catch (e) {
      setToast(getErrorMessage(e, 'Lưu thất bại'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {error ? (
        <div className="rounded-xl bg-red-50 py-10 text-center text-sm text-red-700">{error}</div>
      ) : loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Đang tải...</div>
      ) : rows.length === 0 && compact ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-5 py-3 text-sm text-slate-400">
          <b className="text-slate-600">{facility}</b> · {isCoach ? 'không có HLV có ca vào ngày này' : 'chưa có quản lý được gán'}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-4 py-16 text-center text-sm text-slate-500">
          <UserX className="mb-2 h-10 w-10 text-slate-300" />
          {isCoach
            ? <>Không có HLV nào có ca tại <b>{facility}</b> vào {WEEKDAY_LABEL[d.getDay()]}. Xếp ca ở trang Lịch làm việc, hoặc gán cơ sở cho HLV ở trang Tài khoản.</>
            : <>Cơ sở <b>{facility}</b> chưa có quản lý nào được gán. Gán cơ sở cho quản lý ở trang Tài khoản.</>}
        </div>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
            <h2 className="font-semibold text-slate-800">{isCoach ? 'Huấn luyện viên' : 'Quản lý'} · {facility}</h2>
            <span className="text-sm text-slate-600">
              Đã điểm danh <b className="text-slate-900">{marked}/{rows.length}</b>
              {' · '}Có mặt <b className="text-emerald-700">{count('PRESENT')}</b>
              {' · '}Trễ <b className="text-amber-600">{count('LATE')}</b>
              {' · '}Vắng <b className="text-red-700">{count('ABSENT')}</b>
              {' · '}Có phép <b className="text-blue-700">{count('EXCUSED')}</b>
            </span>
            <button onClick={() => setAll('PRESENT')} disabled={isFuture} style={readOnly ? { display: 'none' } : undefined} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-40">
              <CheckCheck className="h-4 w-4" /> Tất cả có mặt
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {rows.map((r, i) => {
              const st = records[r.staffKey];
              const det = norm(details[r.staffKey]);
              return (
                <li key={r.staffKey} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
                  <span className="text-sm text-slate-800">
                    <span className="mr-2 inline-block w-6 text-right text-slate-400">{i + 1}.</span>
                    {r.name}
                    {r.shiftTime && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                        <Clock className="h-3 w-3" /> {r.shiftTime}
                      </span>
                    )}
                    {r.leaveStatus && (
                      <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${r.leaveStatus === 'APPROVED' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'}`} title={r.leaveNote}>
                        {r.leaveStatus === 'APPROVED' ? 'Nghỉ phép đã duyệt' : 'Xin nghỉ – chờ duyệt'}
                      </span>
                    )}
                    {rowDirty(r) && <span className="ml-2 text-[11px] text-amber-600">chưa lưu</span>}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(STAFF_ATTENDANCE_STATUS).map(([k, v]) => (
                      <button
                        key={k}
                        disabled={isFuture || readOnly}
                        onClick={() => setRecords((m) => ({ ...m, [r.staffKey]: k }))}
                        className={`rounded-lg border px-3 py-1 text-xs font-medium transition disabled:opacity-40 ${st === k ? v.active : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>

                  {hasNote(st) && (
                    <div className="flex w-full flex-wrap items-center gap-2 pl-8">
                      <input
                        value={det.note}
                        maxLength={200}
                        disabled={isFuture || readOnly}
                        onChange={(e) => setDetail(r.staffKey, { note: e.target.value })}
                        placeholder={st === 'LATE' ? 'Đi trễ bao lâu / lý do' : st === 'EXCUSED' ? 'Lý do xin phép (vd: ốm, việc gia đình...)' : 'Lý do vắng (nếu biết)'}
                        className="min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-fireball-500"
                      />
                      {isAbsence(st) && (det.evidenceImage ? (
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => setPreview(det.evidenceImage)} title="Xem ảnh giấy phép">
                            <img src={det.evidenceImage} alt="Giấy phép" className="h-10 w-10 rounded-lg border border-slate-200 object-cover" />
                          </button>
                          <button type="button" style={readOnly ? { display: 'none' } : undefined} onClick={() => setDetail(r.staffKey, { evidenceImage: null })} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Xóa ảnh">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <label style={readOnly ? { display: 'none' } : undefined} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed px-3 py-1.5 text-xs font-medium hover:bg-orange-50 ${st === 'EXCUSED' ? 'border-fireball-500 text-fireball-600' : 'border-slate-300 text-slate-500'}`}>
                          <ImagePlus className="h-4 w-4" /> Ảnh giấy phép
                          <input type="file" accept="image/*" hidden disabled={isFuture} onChange={(e) => { pickImage(r.staffKey, e.target.files?.[0]); e.target.value = ''; }} />
                        </label>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div style={readOnly ? { display: 'none' } : undefined} className="flex items-center justify-end gap-3 border-t border-slate-100 px-5 py-3">
            {dirty && <span className="text-xs text-amber-600">Có thay đổi chưa lưu</span>}
            <button onClick={save} disabled={saving || !dirty || isFuture} className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-50">
              <Save className="h-4 w-4" /> {saving ? 'Đang lưu...' : 'Lưu điểm danh'}
            </button>
          </div>
        </section>
      )}

      {facility && !error && !(compact && rows.length === 0) && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-semibold text-slate-800"><Camera className="h-5 w-5 text-fireball-500" /> Hình ảnh ngày {date.split('-').reverse().join('/')} · {facility}</h2>
              <p className="mt-0.5 text-xs text-slate-500">Ảnh minh chứng buổi làm việc (tối đa 6 ảnh). Quản lý của cơ sở và Admin có thể tải lên; xem lại được theo ngày.</p>
            </div>
            <label style={readOnly ? { display: 'none' } : undefined} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-fireball-500 px-3 py-1.5 text-sm font-medium text-fireball-600 hover:bg-orange-50 ${(isFuture || photoBusy || photos.length >= 6) ? 'pointer-events-none opacity-50' : ''}`}>
              <ImagePlus className="h-4 w-4" /> {photoBusy ? 'Đang tải...' : 'Tải ảnh lên'}
              <input type="file" accept="image/*" hidden onChange={(e) => { addPhoto(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
          </div>
          {!showPhotos ? (
            <button type="button" onClick={() => setShowPhotos(true)} className="mt-3 text-sm font-medium text-fireball-600 hover:underline">Xem / tải ảnh của cơ sở này</button>
          ) : photos.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">Chưa có ảnh nào cho ngày này.</p>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {photos.map((src, i) => (
                <div key={i} className="group relative">
                  <button type="button" onClick={() => setPreview(src)} className="block w-full">
                    <img src={src} alt={`Ảnh ${i + 1}`} className="aspect-square w-full rounded-lg border border-slate-200 object-cover" />
                  </button>
                  <button type="button" style={readOnly ? { display: 'none' } : undefined} onClick={() => removePhoto(i)} disabled={photoBusy} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-slate-500 shadow hover:text-red-600" title="Xóa ảnh">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

    </div>
  );
}

const ALL = '__ALL__';

/**
 * Điểm danh HLV / quản lý theo cơ sở và ngày.
 * kind = 'COACH' | 'MANAGER'. Admin có thể chọn "Tất cả cơ sở" và điểm danh mọi cơ sở.
 */
export default function StaffAttendancePanel({ kind, readOnly = false }) {
  const isCoach = kind === 'COACH';
  const allFacilities = useFacilityNames();
  const scope = useScope();
  const canAll = !!scope?.all;
  const facilities = scope && !scope.all ? scope.facilities : allFacilities;

  const [date, setDate] = useState(toISODate(new Date()));
  const [facility, setFacility] = useState(canAll ? ALL : '');
  const [preview, setPreview] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (facility === ALL && canAll) return;
    if ((!facility || !facilities.includes(facility)) && facilities.length) setFacility(canAll ? ALL : facilities[0]);
  }, [facilities, facility, canAll]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const d = parseISODate(date);
  const today = toISODate(new Date());

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-500">
        {readOnly && <b className="mr-1 text-fireball-600">Chế độ xem.</b>}
        {isCoach
          ? 'Danh sách HLV lấy từ Lịch làm việc của ngày đã chọn (và HLV được gán cơ sở). Admin điểm danh được mọi cơ sở, quản lý chỉ cơ sở của mình; HLV vắng có thể ghi lý do và đính kèm ảnh giấy phép.'
          : 'Danh sách quản lý được gán cho từng cơ sở. Admin điểm danh được mọi cơ sở, quản lý chỉ điểm danh cho cơ sở của mình.'}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-lg border border-slate-200 bg-white">
          <button onClick={() => setDate(toISODate(addDays(d, -1)))} className="rounded-l-lg p-2 text-slate-600 hover:bg-slate-50" title="Ngày trước"><ChevronLeft className="h-4 w-4" /></button>
          <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} className="border-x border-slate-200 px-3 py-1.5 text-sm outline-none" />
          <button onClick={() => setDate(toISODate(addDays(d, 1)))} disabled={date >= today} className="rounded-r-lg p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-30" title="Ngày sau"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <span className="text-sm font-medium text-slate-700">{WEEKDAY_LABEL[d.getDay()]}</span>
        <select value={facility} onChange={(e) => setFacility(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500">
          {facilities.length === 0 && <option value="">Chưa có cơ sở</option>}
          {canAll && facilities.length > 0 && <option value={ALL}>Tất cả cơ sở</option>}
          {facilities.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>

      {facility === ALL ? (
        <div className="space-y-6">
          {facilities.map((f) => (
            <FacilityAttendance key={f} kind={kind} facility={f} date={date} readOnly={readOnly} compact setToast={setToast} setPreview={setPreview} />
          ))}
        </div>
      ) : facility ? (
        <FacilityAttendance key={facility} kind={kind} facility={facility} date={date} readOnly={readOnly} setToast={setToast} setPreview={setPreview} />
      ) : null}

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4" onClick={() => setPreview(null)}>
          <div className="relative max-h-[90vh] max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setPreview(null)} className="absolute -right-3 -top-3 rounded-full bg-white p-1.5 text-slate-600 shadow hover:text-slate-900" title="Đóng">
              <X className="h-5 w-5" />
            </button>
            <img src={preview} alt="Ảnh" className="max-h-[90vh] rounded-xl bg-white object-contain" />
          </div>
        </div>
      )}

      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
