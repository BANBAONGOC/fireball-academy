import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useScope } from '../../api/authApi';
import { Plus, Search, Pencil, Trash2, Users, UserCheck, UserMinus, ChevronLeft, ChevronRight, Phone, RotateCcw } from 'lucide-react';
import studentApi, { STUDENT_STATUS, GENDER_LABEL, getErrorMessage } from '../../api/studentApi';
import { useClassOptions } from '../../api/settingsApi';
import StudentFormModal from '../../components/students/StudentFormModal.jsx';
import StudentDetailModal from '../../components/payments/StudentDetailModal.jsx';
import StudentAvatar from '../../components/students/StudentAvatar.jsx';
import { StudyDaysBadges } from '../../components/students/StudyDays.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import { formatDate } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext.jsx';
import { MANAGER_UP } from '../../utils/roles';

const PAGE_SIZE = 8;

const calcAge = (dob) => {
  if (!dob) return '';
  const d = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age -= 1;
  return age;
};

const initials = (name) =>
  name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();

function MiniStat({ icon: Icon, label, value, cls, active, onClick }) {
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center gap-3 rounded-xl border bg-white p-4 text-left transition hover:shadow-sm ${active ? 'border-fireball-500 ring-2 ring-orange-100' : 'border-slate-200'}`}>
      <div className={`rounded-lg p-2.5 ${cls}`}><Icon className="h-5 w-5" /></div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-xl font-bold text-slate-900">{value}</p>
      </div>
    </button>
  );
}

export default function StudentsPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole(MANAGER_UP); // HLV chỉ được xem
  const classOptions = useClassOptions();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [keyword, setKeyword] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [params] = useSearchParams();
  const [facilityFilter, setFacilityFilter] = useState(params.get('facility') || '');
  const scope = useScope();
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const navigate = useNavigate();
  const [detailId, setDetailId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setStudents(await studentApi.getAll());
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được danh sách học viên.'));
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

  // Lớp để lọc: lớp trong Thông tin trung tâm + lớp đang có ở học viên
  const classNames = useMemo(() => [...new Set([...classOptions.map((c) => c.name), ...students.map((s) => s.className).filter(Boolean)])], [classOptions, students]);

  const facilityNames = useMemo(() => [...new Set([...(scope?.facilities || []), ...students.map((s) => s.facilityName).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'vi')), [students, scope]);

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return students.filter((s) => {
      const matchKw = !kw || s.fullName.toLowerCase().includes(kw) || s.parentName?.toLowerCase().includes(kw) || s.parentPhone?.includes(kw);
      const matchClass = (!classFilter || s.className === classFilter) && (!facilityFilter || (facilityFilter === '__none' ? !s.facilityName : s.facilityName === facilityFilter));
      const matchStatus = !statusFilter || (statusFilter === 'LEFT' ? s.status !== 'ACTIVE' : s.status === statusFilter);
      return matchKw && matchClass && matchStatus;
    });
  }, [students, keyword, classFilter, facilityFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => { setPage(1); }, [keyword, classFilter, facilityFilter, statusFilter]);

  const stats = useMemo(() => ({
    total: students.length,
    active: students.filter((s) => s.status === 'ACTIVE').length,
    paused: students.filter((s) => s.status !== 'ACTIVE').length,
  }), [students]);

  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (s) => { setEditing(s); setFormOpen(true); };

  // Đăng ký đi học lại: sang trang Học phí, mở sẵn form đăng ký khóa + thanh toán cho học viên này
  const relearn = (s) => navigate('/payments', { state: { enroll: { studentId: s.id, facilityName: s.facilityName, relearn: true } } });

  const handleSubmit = async (payload, { photo, photoRemoved } = {}) => {
    setSaving(true);
    try {
      if (editing) {
        await studentApi.update(editing.id, payload);
        if (photo) await studentApi.uploadPhoto(editing.id, photo);
        else if (photoRemoved) await studentApi.removePhoto(editing.id);
        setToast('Đã cập nhật học viên');
      } else {
        const created = await studentApi.create(payload);
        if (photo && created?.id) await studentApi.uploadPhoto(created.id, photo);
        setToast('Đã thêm học viên mới');
      }
      setFormOpen(false);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e, 'Lưu thất bại, vui lòng thử lại'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setRemoving(true);
    try {
      await studentApi.remove(deleting.id);
      setToast(`Đã xóa học viên ${deleting.fullName}`);
      setDeleting(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e, 'Xóa thất bại, vui lòng thử lại'));
    } finally {
      setRemoving(false);
    }
  };

  const selectCls = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý học viên</h1>
          <p className="mt-1 text-sm text-slate-500">Danh sách học viên, lớp và thông tin phụ huynh</p>
        </div>
        <div className="flex items-center gap-3">
          {canEdit && <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600">
            <Plus className="h-4 w-4" /> Thêm học viên
          </button>}
        </div>
      </div>

      {scope && !scope.all && (
        <div className={`rounded-lg px-4 py-3 text-sm ${scope.facilities.length ? 'bg-blue-50 text-blue-800' : 'bg-amber-50 text-amber-800'}`}>
          {scope.facilities.length
            ? <>Bạn đang xem học viên của: <b>{scope.facilities.join(', ')}</b></>
            : canEdit
              ? 'Tài khoản của bạn chưa được giao cơ sở nào nên chưa xem được học viên. Hãy nhờ Admin giao cơ sở ở trang Tài khoản.'
              : 'Chưa xác định được cơ sở của bạn: tên tài khoản chưa khớp với tên trong Lịch làm việc và chưa được giao cơ sở. Hãy nhờ Admin giao cơ sở ở trang Tài khoản.'}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MiniStat icon={Users} label="Tổng học viên" value={stats.total} cls="bg-orange-50 text-orange-600" active={statusFilter === ''} onClick={() => setStatusFilter('')} />
        <MiniStat icon={UserCheck} label="Đang học" value={stats.active} cls="bg-emerald-50 text-emerald-600" active={statusFilter === 'ACTIVE'} onClick={() => setStatusFilter(statusFilter === 'ACTIVE' ? '' : 'ACTIVE')} />
        <MiniStat icon={UserMinus} label="Tạm nghỉ / Đã nghỉ" value={stats.paused} cls="bg-slate-100 text-slate-600" active={statusFilter === 'LEFT' || statusFilter === 'PAUSED' || statusFilter === 'STOPPED'} onClick={() => setStatusFilter(statusFilter === 'LEFT' ? '' : 'LEFT')} />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm theo tên học viên, phụ huynh, SĐT..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-fireball-500"
            />
          </div>
          <select className={selectCls} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
            <option value="">Tất cả lớp</option>
            {classNames.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className={selectCls} value={facilityFilter} onChange={(e) => setFacilityFilter(e.target.value)}>
            <option value="">Tất cả cơ sở</option>
            {facilityNames.map((f) => <option key={f} value={f}>{f}</option>)}
            <option value="__none">Chưa xếp cơ sở</option>
          </select>
          <select className={selectCls} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            <option value="LEFT">Tạm nghỉ + Đã nghỉ</option>
            {Object.entries(STUDENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
        ) : error ? (
          <div className="py-16 text-center text-sm text-red-600">
            {error} <button onClick={load} className="ml-2 font-medium underline">Thử lại</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            {students.length === 0 ? (canEdit ? 'Chưa có học viên nào. Bấm "Thêm học viên" để bắt đầu.' : 'Chưa có học viên nào.') : 'Không tìm thấy học viên phù hợp.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Học viên</th>
                  <th className="px-4 py-3 font-medium">Tuổi</th>
                  <th className="px-4 py-3 font-medium">Lớp / Cơ sở</th>
                  <th className="px-4 py-3 font-medium">Phụ huynh</th>
                  <th className="px-4 py-3 font-medium">Ngày học</th>
                  <th className="px-4 py-3 font-medium">Nhập học</th>
                  <th className="px-4 py-3 font-medium">Trạng thái</th>
                  {canEdit && <th className="px-4 py-3 font-medium text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageItems.map((s) => {
                  const st = STUDENT_STATUS[s.status] || STUDENT_STATUS.ACTIVE;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <StudentAvatar student={s} />
                          <div>
                            {canEdit
                              ? <button type="button" onClick={() => setDetailId(s.id)} className="text-left font-medium text-slate-800 hover:text-fireball-600 hover:underline">{s.fullName}</button>
                              : <p className="font-medium text-slate-800">{s.fullName}</p>}
                            <p className="text-xs text-slate-500">{GENDER_LABEL[s.gender]} · {formatDate(s.dateOfBirth)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{calcAge(s.dateOfBirth)}</td>
                      <td className="px-4 py-3 text-slate-700">
                        {s.className}
                        <span className="block text-xs text-slate-500">{s.facilityName || 'Chưa xếp cơ sở'}</span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-800">{s.parentName}</p>
                        <a href={`tel:${s.parentPhone}`} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-fireball-600">
                          <Phone className="h-3 w-3" />{s.parentPhone}
                        </a>
                      </td>
                      <td className="px-4 py-3"><StudyDaysBadges days={s.studyDays} /></td>
                      <td className="px-4 py-3 text-slate-700">{formatDate(s.joinDate)}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}>{st.label}</span>
                      </td>
                      {canEdit && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {s.status !== 'ACTIVE' && (
                            <button onClick={() => relearn(s)} className="inline-flex items-center gap-1 rounded-lg border border-fireball-500 px-2 py-1 text-xs font-medium text-fireball-600 hover:bg-orange-50" title="Đăng ký đi học lại">
                              <RotateCcw className="h-3.5 w-3.5" /> Học lại
                            </button>
                          )}
                          <button onClick={() => openEdit(s)} className="rounded-lg p-2 text-slate-500 hover:bg-orange-50 hover:text-fireball-600" title="Sửa">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleting(s)}
                            disabled={s.status === 'ACTIVE'}
                            className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-500"
                            title={s.status === 'ACTIVE' ? 'Học viên đang học không thể xóa – cho nghỉ khi hết khóa rồi mới xóa' : 'Xóa'}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
            <span>
              Hiển thị {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} / {filtered.length} học viên
            </span>
            <div className="flex items-center gap-1">
              <button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-40">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2">{currentPage} / {totalPages}</span>
              <button disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)} className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-40">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {detailId && (
        <StudentDetailModal
          key={detailId}
          studentId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={load}
          onEnroll={(s, relearn) => navigate('/payments', { state: { enroll: { studentId: s.id, facilityName: s.facilityName, relearn } } })}
        />
      )}

      <StudentFormModal
        open={formOpen}
        initial={editing}
        saving={saving}
        onSubmit={handleSubmit}
        onRelearn={(s) => { setFormOpen(false); relearn(s); }}
        onClose={() => setFormOpen(false)}
      />

      <ConfirmDialog
        open={!!deleting}
        title="Xóa học viên?"
        message={deleting ? `Bạn chắc chắn muốn xóa "${deleting.fullName}"? Thao tác này không thể hoàn tác.` : ''}
        confirmText="Xóa"
        loading={removing}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>
      )}
    </div>
  );
}
