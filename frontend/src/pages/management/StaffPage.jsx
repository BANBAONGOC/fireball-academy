import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Phone, UserCheck, UserX, Users, GraduationCap, Briefcase, Building2 } from 'lucide-react';
import staffApi, { EMPLOYMENT_TYPE, STAFF_POSITION, STAFF_STATUS } from '../../api/staffApi';
import scheduleApi, { normalizeName } from '../../api/scheduleApi';
import facilityApi from '../../api/facilityApi';
import userApi from '../../api/userApi';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../utils/roles';
import { getErrorMessage } from '../../utils/errors';
import { hoursBetween } from '../../utils/dates';
import StaffAvatar from '../../components/staff/StaffAvatar.jsx';
import StaffFormModal from '../../components/staff/StaffFormModal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';

function Stat({ icon: Icon, label, value, cls }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className={`rounded-lg p-2.5 ${cls}`}><Icon className="h-5 w-5" /></div>
      <div><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-bold text-slate-900">{value}</p></div>
    </div>
  );
}

export default function StaffPage() {
  const { user } = useAuth();
  const isAdmin = user.role === ROLES.ADMIN;
  const positions = useMemo(() => (isAdmin ? ['MANAGER', 'COACH'] : ['COACH']), [isAdmin]);

  const [staff, setStaff] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [tab, setTab] = useState('');
  const [statusFilter, setStatusFilter] = useState('WORKING');
  const [keyword, setKeyword] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [st, sh, fa, ac] = await Promise.all([
        staffApi.list(),
        scheduleApi.list().catch(() => []),
        facilityApi.list().catch(() => []),
        userApi.list().catch(() => []),
      ]);
      setStaff(st);
      setShifts(sh);
      setFacilities(fa);
      setAccounts(ac);
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được danh sách nhân sự'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Công việc của từng người: HLV theo lịch dạy, Quản lý theo cơ sở phụ trách
  const workByName = useMemo(() => {
    const m = new Map();
    const get = (n) => {
      if (!m.has(n)) m.set(n, { facilities: new Set(), shifts: 0, hours: 0, managed: [] });
      return m.get(n);
    };
    shifts.forEach((s) => s.coaches.forEach((c) => {
      const w = get(normalizeName(c.name));
      w.facilities.add(s.facilityName);
      w.shifts += 1;
      w.hours += hoursBetween(s.startTime, s.endTime);
    }));
    facilities.forEach((f) => { if (f.contactName) get(normalizeName(f.contactName)).managed.push(f.name); });
    return m;
  }, [shifts, facilities]);

  const accountByName = useMemo(() => {
    const m = new Map();
    accounts.filter((a) => a.role === 'COACH' || a.role === 'MANAGER').forEach((a) => m.set(normalizeName(a.fullName), a));
    return m;
  }, [accounts]);

  const counts = useMemo(() => {
    const working = staff.filter((s) => s.status === 'WORKING');
    return {
      working: working.length,
      managers: working.filter((s) => s.position === 'MANAGER').length,
      coaches: working.filter((s) => s.position === 'COACH').length,
      trainees: working.filter((s) => s.employmentType === 'APPRENTICE' || s.employmentType === 'PROBATION').length,
    };
  }, [staff]);

  const shown = useMemo(() => {
    const kw = normalizeName(keyword);
    return staff.filter(
      (s) => (!tab || s.position === tab) && (!statusFilter || s.status === statusFilter) && (!kw || normalizeName(s.fullName).includes(kw) || s.phone?.includes(kw))
    );
  }, [staff, tab, statusFilter, keyword]);

  const handleSubmit = async (payload) => {
    setSaving(true);
    try {
      if (editing) {
        await staffApi.update(editing.id, payload);
        setToast('Đã cập nhật hồ sơ');
      } else {
        await staffApi.create(payload);
        setToast('Đã thêm nhân sự');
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
      await staffApi.remove(deleting.id);
      setToast(`Đã xóa hồ sơ ${deleting.fullName}`);
      setDeleting(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setRemoving(false);
    }
  };

  const tabs = [
    { key: '', label: 'Tất cả' },
    { key: 'MANAGER', label: 'Quản lý' },
    { key: 'COACH', label: 'Huấn luyện viên' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý nhân sự</h1>
          <p className="mt-1 text-sm text-slate-500">Hồ sơ Quản lý và Huấn luyện viên của trung tâm</p>
        </div>
        <button
          onClick={() => { setEditing(null); setFormOpen(true); }}
          className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600"
        >
          <Plus className="h-4 w-4" /> Thêm nhân sự
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat icon={Users} label="Đang làm việc" value={counts.working} cls="bg-orange-50 text-orange-600" />
        <Stat icon={Briefcase} label="Quản lý" value={counts.managers} cls="bg-blue-50 text-blue-600" />
        <Stat icon={GraduationCap} label="Huấn luyện viên" value={counts.coaches} cls="bg-emerald-50 text-emerald-600" />
        <Stat icon={UserCheck} label="Học việc / Thử việc" value={counts.trainees} cls="bg-amber-50 text-amber-600" />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {tabs.map((t) => (
              <button
                key={t.key || 'all'}
                onClick={() => setTab(t.key)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === t.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500">
            <option value="">Mọi trạng thái</option>
            {Object.entries(STAFF_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <div className="relative ml-auto min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm tên, SĐT..." className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-fireball-500" />
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
        ) : error ? (
          <div className="py-16 text-center text-sm text-red-600">{error} <button onClick={load} className="ml-2 font-medium underline">Thử lại</button></div>
        ) : shown.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">{staff.length === 0 ? 'Chưa có hồ sơ nhân sự nào.' : 'Không có nhân sự phù hợp.'}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Nhân sự</th>
                  <th className="px-4 py-3 font-medium">Vị trí</th>
                  <th className="px-4 py-3 font-medium">Cơ sở làm việc</th>
                  <th className="px-4 py-3 text-right font-medium">Ca / tuần</th>
                  <th className="px-4 py-3 font-medium">Liên hệ</th>
                  <th className="px-4 py-3 font-medium">Tài khoản</th>
                  <th className="px-4 py-3 font-medium">Trạng thái</th>
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((s) => {
                  const w = workByName.get(normalizeName(s.fullName));
                  const places = s.position === 'MANAGER' ? (w?.managed || []) : [...(w?.facilities || [])];
                  const acc = accountByName.get(normalizeName(s.fullName));
                  const pos = STAFF_POSITION[s.position] || STAFF_POSITION.COACH;
                  const emp = EMPLOYMENT_TYPE[s.employmentType] || EMPLOYMENT_TYPE.OFFICIAL;
                  const st = STAFF_STATUS[s.status] || STAFF_STATUS.WORKING;
                  const canEdit = isAdmin || s.position === 'COACH';
                  return (
                    <tr key={s.id} className="align-top hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <StaffAvatar name={s.fullName} photoId={s.photoId} />
                          <div>
                            <p className="font-medium text-slate-800">{s.fullName}</p>
                            {s.note && <p className="max-w-[220px] truncate text-xs text-slate-500" title={s.note}>{s.note}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${pos.cls}`}>{pos.label}</span>
                        <span className={`ml-1 rounded px-1.5 py-0.5 text-[11px] ${emp.cls}`}>{emp.label}</span>
                      </td>
                      <td className="px-4 py-3">
                        {places.length === 0 ? (
                          <span className="text-xs text-slate-400">{s.position === 'MANAGER' ? 'Chưa phụ trách sân nào' : 'Chưa có lịch dạy'}</span>
                        ) : (
                          <div className="flex max-w-[280px] flex-wrap gap-1">
                            {places.map((p) => (
                              <span key={p} className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700"><Building2 className="h-3 w-3" />{p}</span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {w?.shifts ? (<><b>{w.shifts}</b> ca<span className="block text-xs text-slate-500">{Math.round(w.hours * 10) / 10} giờ</span></>) : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {s.phone ? <a href={`tel:${s.phone}`} className="inline-flex items-center gap-1 hover:text-fireball-600"><Phone className="h-3 w-3" />{s.phone}</a> : <span className="text-slate-400">Chưa có SĐT</span>}
                        {s.email && <span className="block">{s.email}</span>}
                      </td>
                      <td className="px-4 py-3">
                        {acc ? (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-700" title={`Tên đăng nhập: ${acc.username}`}><UserCheck className="h-3.5 w-3.5" />{acc.username}</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400"><UserX className="h-3.5 w-3.5" />Chưa có</span>
                        )}
                      </td>
                      <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}>{st.label}</span></td>
                      <td className="px-4 py-3">
                        {canEdit && (
                          <div className="flex justify-end gap-1">
                            <button onClick={() => { setEditing(s); setFormOpen(true); }} className="rounded-lg p-2 text-slate-500 hover:bg-orange-50 hover:text-fireball-600" title="Sửa"><Pencil className="h-4 w-4" /></button>
                            <button onClick={() => setDeleting(s)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa"><Trash2 className="h-4 w-4" /></button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-xs text-slate-500">
        Cơ sở và số ca lấy từ trang Lịch làm việc (HLV) và Cơ sở tập luyện (Quản lý sân), khớp theo họ tên. Cột “Tài khoản” cho biết người này đã có tài khoản đăng nhập (tạo ở trang Tài khoản) hay chưa.
      </p>

      <StaffFormModal open={formOpen} initial={editing} positions={positions} canSeePay={isAdmin} saving={saving} onSubmit={handleSubmit} onClose={() => setFormOpen(false)} onPhotoChanged={(id, photoId) => setStaff((list) => list.map((s) => (s.id === id ? { ...s, photoId } : s)))} />

      <ConfirmDialog
        open={!!deleting}
        title="Xóa hồ sơ nhân sự?"
        message={deleting ? `Xóa hồ sơ "${deleting.fullName}"? Lịch dạy và tài khoản đăng nhập (nếu có) không bị xóa. Nếu người này chỉ nghỉ việc, hãy đổi trạng thái thay vì xóa.` : ''}
        confirmText="Xóa"
        loading={removing}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />

      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
