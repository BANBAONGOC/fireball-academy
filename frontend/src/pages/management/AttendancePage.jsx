import React, { useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, Users, UserCheck, ShieldCheck, ChevronLeft, ChevronRight, CalendarCheck, CheckCheck, Save, ImagePlus, X } from 'lucide-react';
import attendanceApi, { ATTENDANCE_STATUS } from '../../api/attendanceApi';
import studentApi from '../../api/studentApi';
import { useClassOptions } from '../../api/settingsApi';
import { useFacilityNames } from '../../api/facilityApi';
import { useScope } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../utils/roles';
import StaffAttendancePanel from '../../components/attendance/StaffAttendancePanel.jsx';
import StudentAttendanceAll from '../../components/attendance/StudentAttendanceAll.jsx';
import AttendanceOverviewPanel from '../../components/attendance/AttendanceOverviewPanel.jsx';
import { getErrorMessage } from '../../utils/errors';
import { addDays, parseISODate, toISODate, WEEKDAY_LABEL } from '../../utils/dates';

const MAX_IMAGE_CHARS = 850000; // phải nhỏ hơn giới hạn 900.000 ở backend

/** Nén ảnh ở trình duyệt: tối đa 1280px, JPEG – để lưu nhẹ vào database. */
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

const norm = (d) => ({ note: d?.note || '', evidenceImage: d?.evidenceImage || null });
const sameDetail = (a, b) => norm(a).note === norm(b).note && norm(a).evidenceImage === norm(b).evidenceImage;
const isAbsence = (st) => st === 'ABSENT' || st === 'EXCUSED';
const ALL = '__ALL__';

function StudentAttendance({ readOnly = false }) {
  const classOptions = useClassOptions();
  const allFacilities = useFacilityNames();
  const scope = useScope();
  const facilities = scope && !scope.all ? scope.facilities : allFacilities;
  const [date, setDate] = useState(toISODate(new Date()));
  const canAll = !!scope?.all;
  const [facility, setFacility] = useState(canAll ? ALL : '');
  const [className, setClassName] = useState('');
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState({}); // studentId -> status
  const [saved, setSaved] = useState({}); // trạng thái đang lưu trong DB
  const [details, setDetails] = useState({}); // studentId -> { note, evidenceImage }
  const [savedDetails, setSavedDetails] = useState({});
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const facilityStudents = useMemo(() => students.filter((s) => s.facilityName === facility), [students, facility]);

  // Lớp: các lớp đang có học viên ở cơ sở này (xếp theo thứ tự trong Thông tin trung tâm)
  const classNames = useMemo(() => {
    const present = new Set(facilityStudents.map((s) => s.className).filter(Boolean));
    const ordered = classOptions.map((c) => c.name).filter((n) => present.has(n));
    return [...ordered, ...[...present].filter((n) => !ordered.includes(n))];
  }, [classOptions, facilityStudents]);

  useEffect(() => {
    if (facility === ALL && canAll) return;
    if ((!facility || !facilities.includes(facility)) && facilities.length) setFacility(canAll ? ALL : facilities[0]);
  }, [facilities, facility, canAll]);

  useEffect(() => {
    if (!classNames.includes(className)) setClassName(classNames[0] || '');
  }, [classNames, className]);

  useEffect(() => {
    studentApi.getAll().then(setStudents).catch((e) => setError(getErrorMessage(e, 'Không tải được học viên')));
  }, []);

  // Mỗi cơ sở có bản điểm danh riêng: tải theo ngày + cơ sở + lớp
  useEffect(() => {
    if (!className || !facility || facility === ALL) return;
    setLoading(true);
    setError('');
    attendanceApi.list(date, className, facility)
      .then((list) => {
        const m = Object.fromEntries(list.map((a) => [a.studentId, a.status]));
        const dt = Object.fromEntries(list.map((a) => [a.studentId, norm(a)]));
        setSaved(m);
        setRecords(m);
        setSavedDetails(dt);
        setDetails(dt);
      })
      .catch((e) => setError(getErrorMessage(e, 'Không tải được điểm danh')))
      .finally(() => setLoading(false));
  }, [date, className, facility]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const classStudents = useMemo(
    () => facilityStudents.filter((s) => s.className === className && (s.status === 'ACTIVE' || saved[s.id])).sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi')),
    [facilityStudents, className, saved]
  );

  const d = parseISODate(date);
  const isFuture = date > toISODate(new Date());
  const count = (st) => classStudents.filter((s) => records[s.id] === st).length;
  const marked = classStudents.filter((s) => records[s.id]).length;
  const rowDirty = (s) => records[s.id] !== saved[s.id] || (isAbsence(records[s.id]) && !sameDetail(details[s.id], savedDetails[s.id]));
  const dirty = classStudents.some(rowDirty);

  const setAll = (status) => setRecords(Object.fromEntries(classStudents.map((s) => [s.id, status])));
  const setDetail = (id, patch) => setDetails((m) => ({ ...m, [id]: { ...norm(m[id]), ...patch } }));

  const pickImage = async (id, file) => {
    if (!file) return;
    try {
      setDetail(id, { evidenceImage: await compressImage(file) });
    } catch (e) {
      setToast(e.message || 'Không thêm được ảnh');
    }
  };

  const save = async () => {
    const items = classStudents.filter((s) => records[s.id]).map((s) => {
      const status = records[s.id];
      const cur = norm(details[s.id]);
      const old = norm(savedDetails[s.id]);
      const item = { studentId: s.id, status, note: isAbsence(status) ? cur.note.trim() : '' };
      // Chỉ gửi ảnh khi có thay đổi: không gửi = giữ nguyên, '' = xóa ảnh
      if (isAbsence(status) && cur.evidenceImage !== old.evidenceImage) item.evidenceImage = cur.evidenceImage || '';
      return item;
    });
    if (!items.length) return setToast('Chưa điểm danh học viên nào');
    setSaving(true);
    try {
      await attendanceApi.saveBulk({ date, facilityName: facility, className, records: items });
      setSaved({ ...saved, ...Object.fromEntries(items.map((r) => [r.studentId, r.status])) });
      const nextDetails = {};
      items.forEach((r) => {
        nextDetails[r.studentId] = isAbsence(r.status) ? norm(details[r.studentId]) : { note: '', evidenceImage: null };
      });
      setSavedDetails((m) => ({ ...m, ...nextDetails }));
      setDetails((m) => ({ ...m, ...nextDetails }));
      setToast(`Đã lưu điểm danh ${items.length} học viên tại ${facility}`);
    } catch (e) {
      setToast(getErrorMessage(e, 'Lưu thất bại'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-slate-500">{readOnly && <b className="mr-1 text-fireball-600">Chế độ xem – Admin chỉ xem điểm danh học viên, quản lý của cơ sở điểm danh.</b>}Mỗi cơ sở có bản điểm danh riêng. Chọn ngày, cơ sở và lớp, đánh dấu từng học viên rồi bấm Lưu. Học viên nghỉ có thể ghi lý do và đính kèm ảnh giấy phép.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-lg border border-slate-200 bg-white">
          <button onClick={() => setDate(toISODate(addDays(d, -1)))} className="rounded-l-lg p-2 text-slate-600 hover:bg-slate-50" title="Ngày trước"><ChevronLeft className="h-4 w-4" /></button>
          <input type="date" value={date} max={toISODate(new Date())} onChange={(e) => e.target.value && setDate(e.target.value)} className="border-x border-slate-200 px-3 py-1.5 text-sm outline-none" />
          <button onClick={() => setDate(toISODate(addDays(d, 1)))} disabled={date >= toISODate(new Date())} className="rounded-r-lg p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-30" title="Ngày sau"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <span className="text-sm font-medium text-slate-700">{WEEKDAY_LABEL[d.getDay()]}</span>
        <select value={facility} onChange={(e) => setFacility(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500">
          {facilities.length === 0 && <option value="">Chưa có cơ sở</option>}
          {canAll && facilities.length > 0 && <option value={ALL}>Tất cả cơ sở</option>}
          {facilities.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <select value={className} style={facility === ALL ? { display: 'none' } : undefined} onChange={(e) => setClassName(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500">
          {classNames.length === 0 && <option value="">Chưa có lớp</option>}
          {classNames.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {facility !== ALL && classStudents.length > 0 && (
          <span className="ml-auto text-sm text-slate-600">
            Đã điểm danh <b className="text-slate-900">{marked}/{classStudents.length}</b>
            {' · '}Có mặt <b className="text-emerald-700">{count('PRESENT')}</b>
            {' · '}Vắng <b className="text-red-700">{count('ABSENT')}</b>
            {' · '}Có phép <b className="text-blue-700">{count('EXCUSED')}</b>
          </span>
        )}
      </div>

      {facility === ALL ? (
        <StudentAttendanceAll
          date={date}
          facilities={facilities}
          students={students}
          classOrder={classOptions.map((c) => c.name)}
          onOpen={(f, c) => { setFacility(f); setClassName(c); }}
        />
      ) : error ? (
        <div className="rounded-xl bg-red-50 py-10 text-center text-sm text-red-700">{error}</div>
      ) : scope && !scope.all && facilities.length === 0 ? (
        <div className="rounded-xl bg-amber-50 py-10 text-center text-sm text-amber-800">
          Tài khoản của bạn chưa được giao cơ sở nào. Hãy nhờ Admin giao cơ sở ở trang Tài khoản.
        </div>
      ) : !className ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center text-sm text-slate-500">
          {facility ? <>Cơ sở <b>{facility}</b> chưa có học viên nào. Thêm học viên và chọn cơ sở ở trang Học viên.</> : 'Chưa có cơ sở nào.'}
        </div>
      ) : loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Đang tải...</div>
      ) : classStudents.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center text-sm text-slate-500">
          <CalendarCheck className="mb-2 h-10 w-10 text-slate-300" />
          Lớp này chưa có học viên đang học.
        </div>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
            <h2 className="font-semibold text-slate-800">{facility} · {className}</h2>
            <button onClick={() => setAll('PRESENT')} disabled={isFuture} style={readOnly ? { display: 'none' } : undefined} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-40">
              <CheckCheck className="h-4 w-4" /> Tất cả có mặt
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {classStudents.map((s, i) => {
              const st = records[s.id];
              const det = norm(details[s.id]);
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
                  <span className="text-sm text-slate-800">
                    <span className="mr-2 inline-block w-6 text-right text-slate-400">{i + 1}.</span>
                    {s.fullName}
                    {rowDirty(s) && <span className="ml-2 text-[11px] text-amber-600">chưa lưu</span>}
                  </span>
                  <div className="flex gap-1">
                    {Object.entries(ATTENDANCE_STATUS).map(([k, v]) => (
                      <button
                        key={k}
                        disabled={isFuture || readOnly}
                        onClick={() => setRecords((r) => ({ ...r, [s.id]: k }))}
                        className={`rounded-lg border px-3 py-1 text-xs font-medium transition disabled:opacity-40 ${st === k ? v.active : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>

                  {isAbsence(st) && (
                    <div className="flex w-full flex-wrap items-center gap-2 pl-8">
                      <input
                        value={det.note}
                        maxLength={200}
                        disabled={isFuture || readOnly}
                        onChange={(e) => setDetail(s.id, { note: e.target.value })}
                        placeholder={st === 'EXCUSED' ? 'Lý do xin phép (vd: ốm, về quê, lịch học khác...)' : 'Lý do vắng (nếu biết)'}
                        className="min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-fireball-500"
                      />
                      {det.evidenceImage ? (
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => setPreview(det.evidenceImage)} title="Xem ảnh giấy phép">
                            <img src={det.evidenceImage} alt="Giấy phép" className="h-10 w-10 rounded-lg border border-slate-200 object-cover" />
                          </button>
                          <button type="button" style={readOnly ? { display: 'none' } : undefined} onClick={() => setDetail(s.id, { evidenceImage: null })} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Xóa ảnh">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <label style={readOnly ? { display: 'none' } : undefined} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed px-3 py-1.5 text-xs font-medium hover:bg-orange-50 ${st === 'EXCUSED' ? 'border-fireball-500 text-fireball-600' : 'border-slate-300 text-slate-500'}`}>
                          <ImagePlus className="h-4 w-4" /> Ảnh giấy phép
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            disabled={isFuture}
                            onChange={(e) => { pickImage(s.id, e.target.files?.[0]); e.target.value = ''; }}
                          />
                        </label>
                      )}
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

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4" onClick={() => setPreview(null)}>
          <div className="relative max-h-[90vh] max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setPreview(null)} className="absolute -right-3 -top-3 rounded-full bg-white p-1.5 text-slate-600 shadow hover:text-slate-900" title="Đóng">
              <X className="h-5 w-5" />
            </button>
            <img src={preview} alt="Giấy phép" className="max-h-[90vh] rounded-xl bg-white object-contain" />
          </div>
        </div>
      )}

      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

const TABS = [
  { key: 'OVERVIEW', label: 'Tổng quan', icon: LayoutDashboard, roles: [ROLES.ADMIN] },
  { key: 'STUDENT', label: 'Điểm danh học viên', icon: Users, roles: [ROLES.ADMIN, ROLES.MANAGER] },
  { key: 'COACH', label: 'Điểm danh HLV', icon: UserCheck, roles: [ROLES.ADMIN, ROLES.MANAGER] },
  { key: 'MANAGER', label: 'Điểm danh quản lý', icon: ShieldCheck, roles: [ROLES.ADMIN, ROLES.MANAGER] },
];

export default function AttendancePage() {
  const { user } = useAuth();
  const tabs = TABS.filter((t) => user && t.roles.includes(user.role));
  const readOnly = user?.role === ROLES.ADMIN; // Admin chỉ xem điểm danh học viên (HLV/quản lý thì Admin điểm danh được)
  const [tab, setTab] = useState(user?.role === ROLES.ADMIN ? 'OVERVIEW' : 'STUDENT');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Điểm danh</h1>

      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 sm:inline-flex">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium ${tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'OVERVIEW' && <AttendanceOverviewPanel />}
      {tab === 'STUDENT' && <StudentAttendance readOnly={readOnly} />}
      {tab === 'COACH' && <StaffAttendancePanel kind="COACH" />}
      {tab === 'MANAGER' && <StaffAttendancePanel kind="MANAGER" />}
    </div>
  );
}
