import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Printer, AlertTriangle, CalendarClock, Users, Building2 } from 'lucide-react';
import scheduleApi, { DAYS, DAY_INDEX, DAY_SHORT, findScheduleConflicts, normalizeName, todayKey } from '../../api/scheduleApi';
import facilityApi from '../../api/facilityApi';
import userApi from '../../api/userApi';
import { useAuth } from '../../context/AuthContext.jsx';
import { MANAGER_UP } from '../../utils/roles';
import { getErrorMessage } from '../../utils/errors';
import ShiftFormModal from '../../components/schedule/ShiftFormModal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';

const NOTE_STYLE = {
  'học việc': 'bg-amber-100 text-amber-800',
  'thử việc': 'bg-blue-100 text-blue-800',
};

function CoachChip({ coach, conflictWith, highlight }) {
  const noteCls = NOTE_STYLE[(coach.note || '').toLowerCase()] || 'bg-slate-100 text-slate-700';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
        conflictWith ? 'bg-red-50 text-red-700 ring-1 ring-red-200' : highlight ? 'bg-orange-100 text-fireball-700' : 'bg-white text-slate-800 ring-1 ring-slate-200'
      }`}
      title={conflictWith ? `Trùng giờ với ca ${DAY_SHORT[conflictWith.dayOfWeek]} ${conflictWith.startTime}–${conflictWith.endTime} tại ${conflictWith.facilityName}` : undefined}
    >
      {conflictWith && <AlertTriangle className="h-3 w-3" />}
      {coach.name}
      {coach.note && <span className={`rounded px-1 py-px text-[10px] ${noteCls}`}>{coach.note}</span>}
    </span>
  );
}

export default function SchedulePage() {
  const { user, hasRole } = useAuth();
  const canManage = hasRole(MANAGER_UP);

  const [shifts, setShifts] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [coachAccounts, setCoachAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [day, setDay] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('');
  const [keyword, setKeyword] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [defaults, setDefaults] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [s, f] = await Promise.all([scheduleApi.list(), facilityApi.list()]);
      setShifts(s);
      setFacilities(f);
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được lịch dạy'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!canManage) return;
    userApi.list('COACH').then((l) => setCoachAccounts(l.filter((c) => c.active))).catch(() => {});
  }, [canManage]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const facilityByName = useMemo(() => Object.fromEntries(facilities.map((f) => [f.name, f])), [facilities]);
  const managerOf = (shift) => facilityByName[shift.facilityName]?.contactName || '';
  // Trùng lịch HLV + quản lý sân: Map<shiftId, { coaches: Map, manager }>
  const conflicts = useMemo(() => findScheduleConflicts(shifts, managerOf), [shifts, facilityByName]); // eslint-disable-line react-hooks/exhaustive-deps

  // Danh sách thông báo trùng lịch (mỗi cặp ca chỉ báo một lần)
  const conflictMessages = useMemo(() => {
    const label = (x) => `${DAY_SHORT[x.dayOfWeek]} ${x.startTime}–${x.endTime} tại ${x.facilityName}`;
    const list = [];
    shifts.forEach((s) => {
      const c = conflicts.get(s.id);
      if (!c) return;
      c.coaches.forEach((other, n) => {
        if (String(s.id) > String(other.id)) return;
        const name = s.coaches.find((x) => normalizeName(x.name) === n)?.name || n;
        list.push(`HLV ${name} bị trùng lịch: ${label(s)} ↔ ${label(other)}`);
      });
      if (c.manager && String(s.id) < String(c.manager.id)) {
        list.push(`Quản lý ${managerOf(s)} bị trùng lịch: ${label(s)} ↔ ${label(c.manager)}`);
      }
    });
    return list;
  }, [shifts, conflicts]); // eslint-disable-line react-hooks/exhaustive-deps

  // Báo ngay khi phát hiện thêm trùng lịch mới (sau khi thêm/sửa ca)
  const prevConflictCount = useRef(null);
  useEffect(() => {
    if (loading || !canManage) return;
    if (prevConflictCount.current !== null && conflictMessages.length > prevConflictCount.current) {
      setToast('⚠ Phát hiện trùng lịch! Xem chi tiết ở thông báo màu đỏ phía trên.');
    }
    prevConflictCount.current = conflictMessages.length;
  }, [conflictMessages.length, loading, canManage]);

  // Gợi ý tên HLV: tài khoản HLV + tên đã có trong lịch
  const coachNames = useMemo(() => {
    const set = new Set(coachAccounts.map((c) => c.fullName));
    shifts.forEach((s) => s.coaches.forEach((c) => set.add(c.name)));
    return [...set].sort((a, b) => a.localeCompare(b, 'vi'));
  }, [coachAccounts, shifts]);

  const kw = normalizeName(keyword);
  const myName = normalizeName(user?.fullName);

  const filtered = useMemo(
    () =>
      shifts.filter(
        (s) =>
          (!day || s.dayOfWeek === day) &&
          (!facilityFilter || s.facilityName === facilityFilter) &&
          (!kw || s.coaches.some((c) => normalizeName(c.name).includes(kw)))
      ),
    [shifts, day, facilityFilter, kw]
  );

  // Gom theo sân, theo thứ tự TT của cơ sở
  const groups = useMemo(() => {
    const map = new Map();
    filtered.forEach((s) => {
      if (!map.has(s.facilityName)) map.set(s.facilityName, []);
      map.get(s.facilityName).push(s);
    });
    const order = (name) => facilityByName[name]?.displayOrder ?? 9999;
    return [...map.entries()]
      .sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0], 'vi'))
      .map(([name, list]) => ({
        name,
        manager: facilityByName[name]?.contactName || '',
        shifts: list.sort((a, b) => DAY_INDEX[a.dayOfWeek] - DAY_INDEX[b.dayOfWeek] || a.startTime.localeCompare(b.startTime)),
      }));
  }, [filtered, facilityByName]);

  const coachCount = useMemo(() => {
    const set = new Set();
    filtered.forEach((s) => s.coaches.forEach((c) => set.add(normalizeName(c.name))));
    return set.size;
  }, [filtered]);

  const conflictCount = shifts.filter((s) => conflicts.has(s.id)).length;

  const openCreate = (preset) => {
    setEditing(null);
    setDefaults(preset || { facilityName: facilityFilter || undefined, dayOfWeek: day || undefined });
    setFormOpen(true);
  };

  const handleSubmit = async (payload) => {
    setSaving(true);
    try {
      if (editing) {
        await scheduleApi.update(editing.id, payload);
        setToast('Đã cập nhật ca dạy');
      } else {
        await scheduleApi.create(payload);
        setToast('Đã thêm ca dạy');
      }
      setFormOpen(false);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e, 'Lưu thất bại'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setRemoving(true);
    try {
      await scheduleApi.remove(deleting.id);
      setToast('Đã xóa ca dạy');
      setDeleting(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setRemoving(false);
    }
  };

  const today = todayKey();
  const th = 'border border-slate-200 px-3 py-2 text-left text-xs font-semibold uppercase text-slate-700';
  const td = 'border border-slate-200 px-3 py-2 align-middle';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lịch dạy trung tâm Fireball</h1>
          <p className="mt-1 text-sm text-slate-500">
            {canManage ? 'Lịch cố định hằng tuần tại các sân tập' : 'Các ca dạy có tên bạn trong tuần'}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Printer className="h-4 w-4" /> In lịch
          </button>
          {canManage && (
            <button onClick={() => openCreate()} className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600">
              <Plus className="h-4 w-4" /> Thêm ca dạy
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 print:hidden">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="rounded-lg bg-orange-50 p-2.5 text-orange-600"><CalendarClock className="h-5 w-5" /></div>
          <div><p className="text-xs text-slate-500">Số ca dạy</p><p className="text-xl font-bold text-slate-900">{filtered.length}</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600"><Building2 className="h-5 w-5" /></div>
          <div><p className="text-xs text-slate-500">Số sân có lịch</p><p className="text-xl font-bold text-slate-900">{groups.length}</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-600"><Users className="h-5 w-5" /></div>
          <div><p className="text-xs text-slate-500">Số HLV tham gia</p><p className="text-xl font-bold text-slate-900">{coachCount}</p></div>
        </div>
      </div>

      {canManage && conflictMessages.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden">
          <div className="flex items-start gap-2 font-semibold">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Phát hiện {conflictMessages.length} trường hợp trùng lịch ({conflictCount} ca dạy bị tô đỏ trong bảng bên dưới)</span>
          </div>
          <ul className="mt-2 list-disc space-y-0.5 pl-9">
            {conflictMessages.map((m, i) => <li key={i}>{m}</li>)}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
          <button onClick={() => setDay('')} className={`rounded-md px-3 py-1.5 text-sm font-medium ${!day ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
            Cả tuần
          </button>
          {DAYS.map((d) => (
            <button
              key={d.key}
              onClick={() => setDay(d.key)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${day === d.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {d.short}{d.key === today && <span className="ml-1 text-[10px] text-fireball-600">●</span>}
            </button>
          ))}
        </div>
        <select
          value={facilityFilter}
          onChange={(e) => setFacilityFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500"
        >
          <option value="">Tất cả sân</option>
          {facilities.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
        </select>
        {canManage && (
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm theo tên HLV..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-fireball-500"
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Đang tải lịch dạy...</div>
      ) : error ? (
        <div className="rounded-xl bg-red-50 py-10 text-center text-sm text-red-700">
          {error} <button onClick={load} className="ml-2 font-medium underline">Thử lại</button>
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center text-sm text-slate-500">
          {shifts.length === 0
            ? canManage ? 'Chưa có ca dạy nào. Bấm "Thêm ca dạy" để bắt đầu.' : 'Bạn chưa có ca dạy nào. Liên hệ quản lý nếu cần.'
            : 'Không có ca dạy phù hợp với bộ lọc.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[860px] border-collapse text-sm">
            <thead>
              <tr className="bg-amber-300">
                <th colSpan={canManage ? 7 : 6} className="border border-slate-200 px-3 py-2 text-center text-base font-bold text-slate-900">
                  LỊCH DẠY TRUNG TÂM FIREBALL
                </th>
              </tr>
              <tr className="bg-amber-100">
                <th className={`${th} w-10 text-center`}>TT</th>
                <th className={th}>Sân tập</th>
                <th className={`${th} w-14 text-center`}>Ngày</th>
                <th className={`${th} w-32`}>Giờ</th>
                <th className={th}>Huấn luyện viên</th>
                <th className={`${th} w-40 text-center`}>Quản lý sân</th>
                {canManage && <th className={`${th} w-20 text-center print:hidden`}></th>}
              </tr>
            </thead>
            <tbody>
              {groups.map((g, gi) =>
                g.shifts.map((s, si) => {
                  const firstOfDay = si === 0 || g.shifts[si - 1].dayOfWeek !== s.dayOfWeek;
                  const daySpan = firstOfDay ? g.shifts.slice(si).findIndex((x) => x.dayOfWeek !== s.dayOfWeek) : 0;
                  const span = daySpan === -1 ? g.shifts.length - si : daySpan;
                  const shiftConflict = conflicts.get(s.id);
                  const shiftConflicts = shiftConflict?.coaches;
                  const isConflict = !!shiftConflict;
                  const groupManagerConflict = si === 0 ? g.shifts.find((x) => conflicts.get(x.id)?.manager) : null;
                  return (
                    <tr key={s.id} className={isConflict ? 'bg-red-100/70' : s.dayOfWeek === today ? 'bg-orange-50/40' : ''}>
                      {si === 0 && (
                        <>
                          <td rowSpan={g.shifts.length} className={`${td} text-center font-medium text-slate-600`}>{gi + 1}</td>
                          <td rowSpan={g.shifts.length} className={`${td} font-semibold uppercase text-slate-800`}>{g.name}</td>
                        </>
                      )}
                      {firstOfDay && (
                        <td rowSpan={span} className={`${td} text-center font-semibold text-slate-700`}>{DAY_SHORT[s.dayOfWeek]}</td>
                      )}
                      <td className={`${td} whitespace-nowrap font-medium ${isConflict ? 'font-bold text-red-700' : 'text-slate-800'}`}>
                        {isConflict && <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />}
                        {s.startTime} – {s.endTime}
                        {isConflict && <span className="block text-[10px] font-semibold uppercase">Trùng lịch</span>}
                      </td>
                      <td className={td}>
                        <div className="flex flex-wrap gap-1">
                          {s.coaches.map((c, ci) => (
                            <CoachChip
                              key={ci}
                              coach={c}
                              conflictWith={shiftConflicts?.get(normalizeName(c.name))}
                              highlight={!canManage && normalizeName(c.name) === myName}
                            />
                          ))}
                        </div>
                        {s.note && <p className="mt-1 text-xs italic text-slate-500">{s.note}</p>}
                      </td>
                      {si === 0 && (
                        <td
                          rowSpan={g.shifts.length}
                          className={`${td} text-center font-semibold uppercase ${groupManagerConflict ? 'bg-red-100 text-red-700' : 'text-slate-700'}`}
                          title={groupManagerConflict ? `Trùng giờ với ca ${DAY_SHORT[conflicts.get(groupManagerConflict.id).manager.dayOfWeek]} ${conflicts.get(groupManagerConflict.id).manager.startTime}–${conflicts.get(groupManagerConflict.id).manager.endTime} tại ${conflicts.get(groupManagerConflict.id).manager.facilityName}` : undefined}
                        >
                          {groupManagerConflict && <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />}
                          {g.manager || '—'}
                          {groupManagerConflict && <span className="block text-[10px] normal-case">Trùng lịch quản lý</span>}
                        </td>
                      )}
                      {canManage && (
                        <td className={`${td} print:hidden`}>
                          <div className="flex justify-center gap-0.5">
                            <button onClick={() => { setEditing(s); setFormOpen(true); }} className="rounded p-1.5 text-slate-500 hover:bg-orange-50 hover:text-fireball-600" title="Sửa">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={() => setDeleting(s)} className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <ShiftFormModal
        open={formOpen}
        initial={editing}
        defaults={defaults}
        facilities={facilities}
        coachNames={coachNames}
        saving={saving}
        onSubmit={handleSubmit}
        onClose={() => setFormOpen(false)}
      />

      <ConfirmDialog
        open={!!deleting}
        title="Xóa ca dạy?"
        message={deleting ? `Xóa ca ${DAY_SHORT[deleting.dayOfWeek]} ${deleting.startTime}–${deleting.endTime} tại ${deleting.facilityName}?` : ''}
        confirmText="Xóa"
        loading={removing}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />

      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
