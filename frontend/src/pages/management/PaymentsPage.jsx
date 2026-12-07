import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Wallet, CheckCircle2, Clock, AlertCircle, Search, FilePlus2, GraduationCap, ImageIcon, Hourglass, UserX } from 'lucide-react';
import paymentApi, { PAYMENT_METHOD, PAYMENT_STATUS } from '../../api/paymentApi';
import studentApi from '../../api/studentApi';
import { U_MAX_AGES } from '../../utils/ageGroup';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../utils/roles';
import FeePolicyPanel from '../../components/payments/FeePolicyPanel.jsx';
import EnrollCourseModal from '../../components/payments/EnrollCourseModal.jsx';
import { ProofModal } from '../../components/payments/ProofImages.jsx';
import StudentDetailModal from '../../components/payments/StudentDetailModal.jsx';
import feePolicyApi, { isCoursePolicy } from '../../api/feePolicyApi';
import { getErrorMessage } from '../../utils/errors';
import { formatCurrency, formatDate } from '../../utils/formatters';

const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

function Stat({ icon: Icon, label, value, sub, cls, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Bấm để xem danh sách"
      className={`flex items-center gap-3 rounded-xl border bg-white p-4 text-left transition hover:shadow-sm ${active ? 'border-fireball-500 ring-2 ring-orange-100' : 'border-slate-200 hover:border-slate-300'}`}
    >
      <div className={`rounded-lg p-2.5 ${cls}`}><Icon className="h-5 w-5" /></div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-lg font-bold text-slate-900">{value}</p>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
      </div>
    </button>
  );
}

export default function PaymentsPage() {
  const { hasRole } = useAuth();
  const [policies, setPolicies] = useState([]);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [proofFor, setProofFor] = useState(null); // khoản học phí đang xem/thêm ảnh chuyển khoản
  const [month, setMonth] = useState(currentMonth());
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  // Chế độ xem: '' = tất cả, PAID | PENDING | OVERDUE = lọc theo trạng thái, EXPIRING = sắp hết khóa, LEFT = đã nghỉ
  const [view, setView] = useState('');
  const statusFilter = ['PAID', 'PENDING', 'OVERDUE'].includes(view) ? view : '';
  const [expiring, setExpiring] = useState([]);
  const [leftStudents, setLeftStudents] = useState([]);
  const [preset, setPreset] = useState(null);
  const location = useLocation();
  const [detailId, setDetailId] = useState(null); // học viên đang xem chi tiết
  const [delId, setDelId] = useState(null); // học viên đã nghỉ đang chờ xác nhận xóa
  const [leaveId, setLeaveId] = useState(null); // học viên đang chờ xác nhận cho nghỉ
  const [classFilter, setClassFilter] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('');
  const [keyword, setKeyword] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [generating, setGenerating] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await paymentApi.list(month));
      // Danh sách phụ: học viên sắp hết khóa và học viên đã nghỉ (không làm hỏng bảng chính nếu lỗi)
      paymentApi.expiring().then(setExpiring).catch(() => {});
      studentApi.getAll().then((list) => setLeftStudents(list.filter((s) => s.status === 'STOPPED' || s.status === 'PAUSED'))).catch(() => {});
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được học phí'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  // Chính sách học phí của các cơ sở trong phạm vi (Admin: tất cả; Quản lý: sân mình)
  useEffect(() => {
    feePolicyApi.list().then(setPolicies).catch(() => {});
  }, []);
  const hasCourseFacility = policies.some(isCoursePolicy);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Bộ lọc theo U lứa (nhóm tuổi tính từ ngày sinh)
  const classNames = U_MAX_AGES.map((n) => `U${n}`);

  const facilityNames = useMemo(() => [...new Set([...items, ...expiring, ...leftStudents].map((p) => p.facilityName).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')), [items, expiring, leftStudents]);

  const stats = useMemo(() => {
    const s = { paid: 0, paidSum: 0, pending: 0, pendingSum: 0, overdue: 0, overdueSum: 0 };
    items.forEach((p) => {
      if (p.status === 'PAID') { s.paid += 1; s.paidSum += p.amount; }
      else if (p.status === 'OVERDUE') { s.overdue += 1; s.overdueSum += p.amount; }
      else { s.pending += 1; s.pendingSum += p.amount; }
    });
    return s;
  }, [items]);

  const shown = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return items.filter(
      (p) => (!statusFilter || p.status === statusFilter) && (!classFilter || p.className === classFilter) && (!facilityFilter || p.facilityName === facilityFilter) && (!kw || p.studentName.toLowerCase().includes(kw))
    );
  }, [items, statusFilter, classFilter, facilityFilter, keyword]);

  const kwMatch = (name) => !keyword.trim() || (name || '').toLowerCase().includes(keyword.trim().toLowerCase());
  const expShown = useMemo(
    () => expiring.filter((r) => (!classFilter || r.className === classFilter) && (!facilityFilter || r.facilityName === facilityFilter) && kwMatch(r.studentName)),
    [expiring, classFilter, facilityFilter, keyword] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const leftShown = useMemo(
    () => leftStudents.filter((r) => (!classFilter || r.className === classFilter) && (!facilityFilter || r.facilityName === facilityFilter) && kwMatch(r.fullName)),
    [leftStudents, classFilter, facilityFilter, keyword] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const toggleView = (v) => setView((cur) => (cur === v ? '' : v));
  // Mở sẵn form đăng ký khi được chuyển từ trang Học viên (Học lại / Đăng ký khóa mới)
  useEffect(() => {
    const e = location.state?.enroll;
    if (e) { setPreset(e.newStudent ? null : e); setEnrollOpen(true); window.history.replaceState({}, ''); }
  }, [location.state]);
  const renew = (r) => { setPreset({ studentId: r.studentId, facilityName: r.facilityName }); setEnrollOpen(true); };
  // Học lại / đăng ký khóa mới từ màn hình chi tiết học viên
  const enrollFromDetail = (s, relearn) => {
    setDetailId(null);
    setPreset({ studentId: s.id, facilityName: s.facilityName, relearn });
    setEnrollOpen(true);
  };
  const removeStudent = async (id, name) => {
    setBusyId(id);
    try {
      await studentApi.remove(id);
      setDelId(null);
      setToast(`Đã xóa học viên ${name}`);
      load();
    } catch (e) {
      setError(getErrorMessage(e, 'Xóa học viên thất bại'));
    } finally {
      setBusyId(null);
    }
  };
  const leave = async (id, name) => {
    setBusyId(id);
    try {
      await studentApi.setStatus(id, 'STOPPED');
      setLeaveId(null);
      setToast(`Đã chuyển ${name} sang "Đã nghỉ"`);
      load();
    } catch (e) {
      setError(getErrorMessage(e, 'Đổi trạng thái thất bại'));
    } finally {
      setBusyId(null);
    }
  };

  const setStatus = async (p, status, method) => {
    setBusyId(p.id);
    try {
      const updated = await paymentApi.updateStatus(p.id, { status, method });
      setToast(status === 'PAID' ? `Đã xác nhận ${p.studentName} đóng học phí` : `Đã chuyển ${p.studentName} về "${PAYMENT_STATUS[status].label}"`);
      await load();
      // Chuyển khoản: mở luôn khung thêm ảnh / mã giao dịch (có thể đóng nếu không cần)
      if (status === 'PAID' && method === 'TRANSFER') setProofFor(updated);
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const generate = async () => {
    setGenerating(true);
    try {
      const r = await paymentApi.generate(month);
      setToast(
        r.created === 0
          ? 'Mọi học viên đang học đã có học phí tháng này'
          : `Đã tạo ${r.created} khoản học phí${r.skippedCourse ? ` (bỏ qua ${r.skippedCourse} học viên ở cơ sở tính theo khóa – dùng "Đăng ký khóa")` : ''}${r.byFacilityPolicy ? ` (${r.byFacilityPolicy} khoản theo chính sách riêng của sân)` : ''}${r.withoutFee ? ` – ${r.withoutFee} khoản chưa có mức học phí, hãy nhập học phí lớp ở Thông tin trung tâm hoặc chính sách của sân` : ''}`
      );
      await load();
    } catch (e) {
      setToast(getErrorMessage(e, 'Tạo học phí thất bại'));
    } finally {
      setGenerating(false);
    }
  };

  const selectCls = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Học phí</h1>
          <p className="mt-1 text-sm text-slate-500">Theo dõi và xác nhận học phí theo tháng. Khoản đã thu được ghi tự động vào Sổ thu chi.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={selectCls} />
          {hasCourseFacility && (
            <button onClick={() => { setPreset(null); setEnrollOpen(true); }} className="inline-flex items-center gap-2 rounded-lg border border-fireball-500 bg-white px-4 py-2 text-sm font-medium text-fireball-600 hover:bg-orange-50" title="Đăng ký khóa cho học viên ở cơ sở tính học phí theo khóa">
              <GraduationCap className="h-4 w-4" /> Đăng ký khóa
            </button>
          )}
          <button onClick={generate} disabled={generating} className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60" title="Tạo khoản học phí cho mọi học viên đang học chưa có khoản tháng này">
            <FilePlus2 className="h-4 w-4" /> {generating ? 'Đang tạo...' : 'Tạo học phí tháng'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat icon={CheckCircle2} label="Đã đóng" value={formatCurrency(stats.paidSum)} sub={`${stats.paid} học viên`} cls="bg-emerald-50 text-emerald-600" active={view === 'PAID'} onClick={() => toggleView('PAID')} />
        <Stat icon={Clock} label="Chưa đóng" value={formatCurrency(stats.pendingSum)} sub={`${stats.pending} học viên`} cls="bg-amber-50 text-amber-600" active={view === 'PENDING'} onClick={() => toggleView('PENDING')} />
        <Stat icon={AlertCircle} label="Quá hạn" value={formatCurrency(stats.overdueSum)} sub={`${stats.overdue} học viên`} cls="bg-red-50 text-red-600" active={view === 'OVERDUE'} onClick={() => toggleView('OVERDUE')} />
        <Stat icon={Hourglass} label="Sắp hết khóa" value={`${expiring.length} học viên`} sub="Còn ≤ 2 buổi hoặc đã hết" cls="bg-sky-50 text-sky-600" active={view === 'EXPIRING'} onClick={() => toggleView('EXPIRING')} />
        <Stat icon={UserX} label="Đã nghỉ" value={`${leftStudents.length} học viên`} sub="Đã nghỉ / tạm nghỉ" cls="bg-slate-100 text-slate-600" active={view === 'LEFT'} onClick={() => toggleView('LEFT')} />
      </div>

      <FeePolicyPanel isAdmin={hasRole(ROLES.ADMIN)} facility={facilityFilter} policies={policies} setPolicies={setPolicies} />

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm học viên..." className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-fireball-500" />
          </div>
          {facilityNames.length > 0 && (
            <select className={selectCls} value={facilityFilter} onChange={(e) => setFacilityFilter(e.target.value)}>
              <option value="">Tất cả cơ sở</option>
              {facilityNames.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          )}
          <select className={selectCls} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
            <option value="">Tất cả U lứa</option>
            {classNames.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className={selectCls} value={statusFilter} onChange={(e) => setView(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>

        {view === 'EXPIRING' ? (
          expShown.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-center text-sm text-slate-500">
              <Hourglass className="mb-2 h-10 w-10 text-slate-300" />
              Chưa có học viên nào sắp hết khóa.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Học viên</th>
                    <th className="px-4 py-3 font-medium">U lứa / Cơ sở</th>
                    <th className="px-4 py-3 font-medium">Khóa gần nhất</th>
                    <th className="px-4 py-3 font-medium">Đã học / Tổng buổi</th>
                    <th className="px-4 py-3 font-medium">Còn lại</th>
                    <th className="px-4 py-3 font-medium">Phụ huynh</th>
                    <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expShown.map((r) => {
                    const pct = r.totalSessions > 0 ? Math.min(100, Math.round((r.attended / r.totalSessions) * 100)) : 0;
                    return (
                      <tr key={r.studentId} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-800"><button type="button" onClick={() => setDetailId(r.studentId)} className="text-left hover:text-fireball-600 hover:underline">{r.studentName}</button></td>
                        <td className="px-4 py-3 text-slate-600">{r.className}{r.facilityName && <span className="block text-xs text-slate-400">{r.facilityName}</span>}</td>
                        <td className="px-4 py-3 text-slate-600">{r.packageName || '—'}{r.startDate && <span className="block text-xs text-slate-400">Từ {formatDate(r.startDate)}</span>}</td>
                        <td className="px-4 py-3">
                          <span className="text-slate-700">{r.attended} / {r.totalSessions}</span>
                          <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-fireball-500" style={{ width: `${pct}%` }} /></div>
                        </td>
                        <td className="px-4 py-3">
                          {r.remaining <= 0
                            ? <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">Đã hết khóa</span>
                            : <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">Còn {r.remaining} buổi</span>}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{r.parentName || '—'}{r.parentPhone && <span className="block text-xs text-slate-400">{r.parentPhone}</span>}</td>
                        <td className="px-4 py-3 text-right">
                          {leaveId === r.studentId ? (
                            <span className="inline-flex items-center gap-1 text-xs">
                              <span className="text-slate-600">Cho nghỉ?</span>
                              <button disabled={busyId === r.studentId} onClick={() => leave(r.studentId, r.studentName)} className="rounded-lg bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700 disabled:opacity-50">Xác nhận</button>
                              <button onClick={() => setLeaveId(null)} className="rounded-lg border border-slate-200 px-2 py-1 font-medium text-slate-600 hover:bg-slate-50">Hủy</button>
                            </span>
                          ) : (
                            <span className="inline-flex gap-1">
                              <button onClick={() => renew(r)} className="rounded-lg border border-fireball-500 px-2.5 py-1 text-xs font-medium text-fireball-600 hover:bg-orange-50">Đăng ký khóa mới</button>
                              <button onClick={() => setLeaveId(r.studentId)} className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50">Cho nghỉ</button>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : view === 'LEFT' ? (
          leftShown.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-center text-sm text-slate-500">
              <UserX className="mb-2 h-10 w-10 text-slate-300" />
              Chưa có học viên nào đã nghỉ.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Học viên</th>
                    <th className="px-4 py-3 font-medium">U lứa / Cơ sở</th>
                    <th className="px-4 py-3 font-medium">Phụ huynh</th>
                    <th className="px-4 py-3 font-medium">Trạng thái</th>
                    <th className="px-4 py-3 font-medium">Cập nhật</th>
                    <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leftShown.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800"><button type="button" onClick={() => setDetailId(r.id)} className="text-left hover:text-fireball-600 hover:underline">{r.fullName}</button></td>
                      <td className="px-4 py-3 text-slate-600">{r.className}{r.facilityName && <span className="block text-xs text-slate-400">{r.facilityName}</span>}</td>
                      <td className="px-4 py-3 text-slate-600">{r.parentName || '—'}{r.parentPhone && <span className="block text-xs text-slate-400">{r.parentPhone}</span>}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${r.status === 'STOPPED' ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700'}`}>{r.status === 'STOPPED' ? 'Đã nghỉ' : 'Tạm nghỉ'}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{r.updatedAt ? formatDate(r.updatedAt) : '—'}</td>
                      <td className="px-4 py-3 text-right">
                        {delId === r.id ? (
                          <span className="inline-flex items-center gap-1 text-xs">
                            <span className="text-slate-600">Xóa vĩnh viễn?</span>
                            <button disabled={busyId === r.id} onClick={() => removeStudent(r.id, r.fullName)} className="rounded-lg bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700 disabled:opacity-50">Xóa</button>
                            <button onClick={() => setDelId(null)} className="rounded-lg border border-slate-200 px-2 py-1 font-medium text-slate-600 hover:bg-slate-50">Hủy</button>
                          </span>
                        ) : (
                          <span className="inline-flex gap-1">
                            <button onClick={() => { setPreset({ studentId: r.id, facilityName: r.facilityName, relearn: true }); setEnrollOpen(true); }} className="rounded-lg border border-fireball-500 px-2.5 py-1 text-xs font-medium text-fireball-600 hover:bg-orange-50">Học lại</button>
                            <button onClick={() => setDelId(r.id)} className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50">Xóa</button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
        ) : error ? (
          <div className="py-16 text-center text-sm text-red-600">{error} <button onClick={load} className="ml-2 font-medium underline">Thử lại</button></div>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center text-sm text-slate-500">
            <Wallet className="mb-2 h-10 w-10 text-slate-300" />
            {items.length === 0 ? 'Tháng này chưa có khoản học phí nào. Bấm "Tạo học phí tháng" để tạo cho mọi học viên đang học.' : 'Không có khoản phù hợp.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Học viên</th>
                  <th className="px-4 py-3 font-medium">Lớp / Cơ sở</th>
                  <th className="px-4 py-3 text-right font-medium">Số tiền</th>
                  <th className="px-4 py-3 font-medium">Trạng thái</th>
                  <th className="px-4 py-3 font-medium">Ngày đóng</th>
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((p) => {
                  const st = PAYMENT_STATUS[p.status] || PAYMENT_STATUS.PENDING;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800"><button type="button" onClick={() => setDetailId(p.studentId)} className="text-left hover:text-fireball-600 hover:underline">{p.studentName}</button></td>
                      <td className="px-4 py-3 text-slate-600">{p.className}{p.facilityName && <span className="block text-xs text-slate-400">{p.facilityName}</span>}</td>
                      <td className="px-4 py-3 text-right text-slate-800">
                        {formatCurrency(p.amount)}
                        {p.courseCount ? (
                          <span className="block text-xs text-slate-500">
                            {p.packageName ? `${p.packageName} · ` : ''}{p.courseCount} khóa · {p.sessions} buổi{p.startDate ? ` · bắt đầu ${formatDate(p.startDate)}` : ''}
                            <span className="block">
                              {p.uniformAmount > 0 ? `Học phí ${formatCurrency(p.tuitionAmount)} + đồng phục ${formatCurrency(p.uniformAmount)}` : `Học phí ${formatCurrency(p.tuitionAmount)}, không tính đồng phục`}
                            </span>
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}>{st.label}</span></td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {p.paidAt ? (
                          <>
                            {formatDate(p.paidAt)}
                            <span className="block text-slate-400">{PAYMENT_METHOD[p.method] || ''}{p.confirmedBy ? ` · ${p.confirmedBy}` : ''}</span>
                            {p.method === 'TRANSFER' && p.transferRef && <span className="block max-w-[180px] truncate text-slate-500" title={p.transferRef}>Mã GD: {p.transferRef}</span>}
                            <button onClick={() => setProofFor(p)} className="mt-1 inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50">
                              <ImageIcon className="h-3 w-3" /> {p.method === 'TRANSFER' ? 'Ảnh CK' : 'Ảnh biên lai'}{p.proofFiles?.length ? ` (${p.proofFiles.length})` : ''}
                            </button>
                          </>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {p.status !== 'PAID' ? (
                            <>
                              <button disabled={busyId === p.id} onClick={() => setStatus(p, 'PAID', 'CASH')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50">Tiền mặt</button>
                              <button disabled={busyId === p.id} onClick={() => setStatus(p, 'PAID', 'TRANSFER')} className="rounded-lg border border-emerald-600 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50">Chuyển khoản</button>
                              {p.status === 'PENDING' && (
                                <button disabled={busyId === p.id} onClick={() => setStatus(p, 'OVERDUE')} className="rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">Quá hạn</button>
                              )}
                            </>
                          ) : (
                            <button disabled={busyId === p.id} onClick={() => setStatus(p, 'PENDING')} className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 disabled:opacity-50">Hủy xác nhận</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detailId && (
        <StudentDetailModal
          key={detailId}
          studentId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={load}
          onEnroll={enrollFromDetail}
        />
      )}
      <EnrollCourseModal
        open={enrollOpen}
        policies={policies}
        preset={preset}
        onClose={() => { setEnrollOpen(false); setPreset(null); }}
        onDone={(msg) => { setEnrollOpen(false); setPreset(null); setToast(msg); load(); }}
      />

      {proofFor && (
        <ProofModal
          key={proofFor.id}
          payment={proofFor}
          onClose={() => setProofFor(null)}
          onChanged={(np) => setItems((list) => list.map((x) => (x.id === np.id ? np : x)))}
        />
      )}

      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
