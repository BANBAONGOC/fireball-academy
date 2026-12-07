import React, { useEffect, useState } from 'react';
import { X, ImageIcon, GraduationCap, RotateCcw, Phone } from 'lucide-react';
import paymentApi, { PAYMENT_METHOD, PAYMENT_STATUS } from '../../api/paymentApi';
import studentApi, { GENDER_LABEL, STUDENT_STATUS } from '../../api/studentApi';
import { uGroupOf } from '../../utils/ageGroup';
import { getErrorMessage } from '../../utils/errors';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { ProofModal } from './ProofImages.jsx';
import { studyDaysText } from '../students/StudyDays.jsx';

function Info({ label, children }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-sm font-medium text-slate-800">{children || '—'}</p>
    </div>
  );
}

/**
 * Chi tiết một học viên: thông tin cá nhân, tiến độ khóa, lịch sử học phí.
 * Quản lý có thể cho nghỉ / tạm nghỉ; học viên đã nghỉ có nút "Học lại" (đăng ký khóa mới rồi quay lại học).
 * onChanged(): trang cha tải lại danh sách; onEnroll(student, relearn): mở form đăng ký khóa cho học viên này.
 */
export default function StudentDetailModal({ studentId, onClose, onChanged, onEnroll }) {
  const [student, setStudent] = useState(null);
  const [payments, setPayments] = useState([]);
  const [progress, setProgress] = useState(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [loadError, setLoadError] = useState('');
  const [confirm, setConfirm] = useState(null); // trạng thái đang chờ xác nhận: 'PAUSED' | 'STOPPED'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [proofFor, setProofFor] = useState(null);

  const load = async () => {
    try {
      const [s, list, prog] = await Promise.all([
        studentApi.get(studentId),
        paymentApi.byStudent(studentId),
        paymentApi.progress(studentId).catch(() => null),
      ]);
      setStudent(s);
      setPayments(list);
      setProgress(prog && prog.totalSessions != null ? prog : null);
    } catch (e) {
      setLoadError(getErrorMessage(e, 'Không tải được thông tin học viên'));
    }
  };

  useEffect(() => { load(); }, [studentId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ảnh học viên (tải qua axios để có token)
  useEffect(() => {
    if (!student?.hasPhoto) { setPhotoUrl(''); return undefined; }
    let alive = true;
    let url = '';
    studentApi.fetchPhoto(studentId)
      .then((blob) => { if (alive) { url = URL.createObjectURL(blob); setPhotoUrl(url); } })
      .catch(() => {});
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [studentId, student?.hasPhoto]);

  const changeStatus = async (status) => {
    setBusy(true);
    setError('');
    try {
      setStudent(await studentApi.setStatus(studentId, status));
      setConfirm(null);
      onChanged?.();
    } catch (e) {
      setError(getErrorMessage(e, 'Đổi trạng thái thất bại'));
    } finally {
      setBusy(false);
    }
  };

  const group = student ? uGroupOf(student.dateOfBirth) : null;
  const st = STUDENT_STATUS[student?.status] || STUDENT_STATUS.ACTIVE;
  const pct = progress && progress.totalSessions > 0 ? Math.min(100, Math.round((progress.attended / progress.totalSessions) * 100)) : 0;
  const active = student?.status === 'ACTIVE';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Thông tin học viên</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>

        {loadError ? (
          <p className="px-6 py-10 text-center text-sm text-red-600">{loadError}</p>
        ) : !student ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">Đang tải...</p>
        ) : (
          <>
            <div className="space-y-5 overflow-y-auto px-6 py-5">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-2xl font-bold text-slate-400">
                  {photoUrl ? <img src={photoUrl} alt={student.fullName} className="h-full w-full object-cover" /> : student.fullName.trim().charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xl font-bold text-slate-900">{student.fullName}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>
                    {group?.name && <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-fireball-700">{group.name} · {group.age} tuổi</span>}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Info label="Ngày sinh">{student.dateOfBirth ? formatDate(student.dateOfBirth) : null}</Info>
                <Info label="Giới tính">{GENDER_LABEL[student.gender]}</Info>
                <Info label="Ngày vào học">{student.joinDate ? formatDate(student.joinDate) : null}</Info>
                <Info label="Cơ sở">{student.facilityName}</Info>
                <Info label="Ngày đăng ký học">{studyDaysText(student.studyDays)}</Info>
                <Info label="Lớp (U lứa)">{student.className}</Info>
                <Info label="Phụ huynh">{student.parentName}</Info>
                <div>
                  <p className="text-xs text-slate-500">Số điện thoại phụ huynh</p>
                  {student.parentPhone
                    ? <a href={`tel:${student.parentPhone}`} className="inline-flex items-center gap-1 text-sm font-medium text-fireball-600 hover:underline"><Phone className="h-3.5 w-3.5" />{student.parentPhone}</a>
                    : <p className="text-sm font-medium text-slate-800">—</p>}
                </div>
                {student.note && <div className="col-span-2 sm:col-span-3"><Info label="Ghi chú">{student.note}</Info></div>}
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <p className="mb-2 text-sm font-semibold text-slate-800">Khóa học</p>
                {progress ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="text-slate-600">{progress.packageName || 'Khóa gần nhất'}{progress.startDate ? ` · từ ${formatDate(progress.startDate)}` : ''}</span>
                      {progress.remaining <= 0
                        ? <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">Đã hết khóa</span>
                        : <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${progress.remaining <= 2 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>Còn {progress.remaining} buổi</span>}
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-fireball-500" style={{ width: `${pct}%` }} /></div>
                    <p className="mt-1 text-xs text-slate-500">Đã học {progress.attended} / {progress.totalSessions} buổi</p>
                  </>
                ) : <p className="text-sm text-slate-500">Chưa đóng tiền khóa học nào.</p>}
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-slate-800">Lịch sử học phí ({payments.length})</p>
                {payments.length === 0 ? <p className="text-sm text-slate-500">Chưa có khoản học phí nào.</p> : (
                  <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {payments.map((p) => {
                      const ps = PAYMENT_STATUS[p.status] || PAYMENT_STATUS.PENDING;
                      return (
                        <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                          <div className="min-w-0">
                            <p className="font-medium text-slate-800">
                              {p.courseCount ? `${p.packageName || 'Khóa'} · ${p.sessions} buổi` : `Học phí tháng ${p.month}`}
                            </p>
                            <p className="text-xs text-slate-500">
                              {p.courseCount && p.startDate ? `Bắt đầu ${formatDate(p.startDate)} · ` : ''}
                              {p.paidAt ? `Đóng ${formatDate(p.paidAt)}${p.method ? ` (${PAYMENT_METHOD[p.method]})` : ''}` : 'Chưa đóng'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <b className="text-slate-900">{formatCurrency(p.amount)}</b>
                            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ps.cls}`}>{ps.label}</span>
                            {p.status === 'PAID' && (
                              <button type="button" onClick={() => setProofFor(p)} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50">
                                <ImageIcon className="h-3 w-3" /> Ảnh{p.proofFiles?.length ? ` (${p.proofFiles.length})` : ''}
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-6 py-4">
              {active ? (
                confirm ? (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-slate-700">{confirm === 'STOPPED' ? 'Chuyển học viên sang "Đã nghỉ"?' : 'Chuyển học viên sang "Tạm nghỉ"?'}</span>
                    <button type="button" disabled={busy} onClick={() => changeStatus(confirm)} className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700 disabled:opacity-60">Xác nhận</button>
                    <button type="button" disabled={busy} onClick={() => setConfirm(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setConfirm('PAUSED')} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Tạm nghỉ</button>
                    <button type="button" onClick={() => setConfirm('STOPPED')} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50">Cho nghỉ</button>
                  </div>
                )
              ) : <span className="text-xs text-slate-500">Học viên đang nghỉ. Bấm "Học lại" để đăng ký khóa mới và cho học tiếp.</span>}
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Đóng</button>
                {active ? (
                  <button type="button" onClick={() => onEnroll?.(student, false)} className="inline-flex items-center gap-1.5 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600">
                    <GraduationCap className="h-4 w-4" /> Đăng ký khóa mới
                  </button>
                ) : (
                  <button type="button" onClick={() => onEnroll?.(student, true)} className="inline-flex items-center gap-1.5 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600">
                    <RotateCcw className="h-4 w-4" /> Học lại
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {proofFor && (
        <ProofModal
          key={proofFor.id}
          payment={proofFor}
          onClose={() => setProofFor(null)}
          onChanged={(np) => setPayments((list) => list.map((x) => (x.id === np.id ? np : x)))}
        />
      )}
    </div>
  );
}
