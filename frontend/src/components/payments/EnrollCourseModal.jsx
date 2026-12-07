import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Wallet, Landmark, Clock, Camera, Trash2 } from 'lucide-react';
import paymentApi from '../../api/paymentApi';
import { StudyDaysPicker } from '../students/StudyDays.jsx';
import studentApi from '../../api/studentApi';
import { uGroupOf } from '../../utils/ageGroup';
import { courseQuote, isCoursePolicy, policyPackages } from '../../api/feePolicyApi';
import { getErrorMessage } from '../../utils/errors';
import { formatCurrency } from '../../utils/formatters';
import { PendingProofPicker } from './ProofImages.jsx';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const PAY_OPTIONS = [
  { key: '', label: 'Chưa thu', hint: 'Ghi nhận "Chưa đóng"', icon: Clock },
  { key: 'CASH', label: 'Tiền mặt', hint: 'Đã thu tiền mặt', icon: Wallet },
  { key: 'TRANSFER', label: 'Chuyển khoản', hint: 'Đã nhận chuyển khoản', icon: Landmark },
];

const EMPTY_STUDENT = { fullName: '', dateOfBirth: '', gender: 'MALE', className: '', parentName: '', parentPhone: '', note: '', studyDays: [] };

const selectCls = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100';

/** Chọn ảnh học viên (không bắt buộc) – chỉ xem trước, tải lên sau khi đăng ký thành công. */
function StudentPhotoPicker({ file, onChange }) {
  const inputRef = useRef(null);
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!file) { setUrl(''); return undefined; }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { setErr('Vui lòng chọn file ảnh'); return; }
    if (f.size > 5 * 1024 * 1024) { setErr('Ảnh tối đa 5MB'); return; }
    setErr('');
    onChange(f);
  };

  return (
    <div className="flex items-center gap-3 sm:col-span-2">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-400">
        {url ? <img src={url} alt="Ảnh học viên" className="h-full w-full object-cover" /> : <Camera className="h-6 w-6" />}
      </div>
      <div className="min-w-0">
        <span className="block text-xs font-medium text-slate-600">Ảnh học viên <span className="font-normal text-slate-400">(không bắt buộc)</span></span>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => inputRef.current?.click()} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
            {file ? 'Đổi ảnh' : 'Chọn ảnh'}
          </button>
          {file && (
            <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /> Bỏ ảnh</button>
          )}
        </div>
        <p className="mt-1 truncate text-[11px] text-slate-500">{file ? file.name : 'JPG, PNG, WEBP hoặc GIF, tối đa 5MB.'}</p>
        {err && <p className="text-[11px] text-red-600">{err}</p>}
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={pick} />
      </div>
    </div>
  );
}

/** Đăng ký khóa cho học viên ở cơ sở tính học phí theo khóa. */
export default function EnrollCourseModal({ open, policies, preset = null, onClose, onDone }) {
  // preset = { studentId, facilityName }: mở sẵn "Học viên đã có" để đăng ký khóa mới cho một học viên
  const presetApplied = useRef(false);
  const coursePolicies = useMemo(() => policies.filter(isCoursePolicy), [policies]);
  const [photo, setPhoto] = useState(null);
  const [students, setStudents] = useState([]);
  // 'new' = nhập học viên mới (chỉ được thêm vào cơ sở sau khi đăng ký thành công), 'existing' = chọn học viên đã có
  const [mode, setMode] = useState('new');
  const [ns, setNs] = useState(EMPTY_STUDENT);
  const [facility, setFacility] = useState('');
  const [studentId, setStudentId] = useState('');
  const [courses, setCourses] = useState(1);
  const [packageName, setPackageName] = useState('');
  const [hasUniform, setHasUniform] = useState(false); // đã có đồng phục → không tính phí
  const [boughtBefore, setBoughtBefore] = useState(false); // đã từng mua đồng phục (theo lịch sử học phí)
  const [startDate, setStartDate] = useState(today());
  const [payMethod, setPayMethod] = useState('');
  const [transferRef, setTransferRef] = useState('');
  const [note, setNote] = useState('');
  const [proofs, setProofs] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setMode(preset ? 'existing' : 'new');
    presetApplied.current = false;
    setNs(EMPTY_STUDENT);
    setPhoto(null);
    setCourses(1);
    setPackageName('');
    setHasUniform(false);
    setStartDate(today());
    setPayMethod('');
    setTransferRef('');
    setNote('');
    setProofs([]);
    studentApi.getAll().then(setStudents).catch((e) => setError(getErrorMessage(e, 'Không tải được học viên')));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open && preset?.facilityName && !presetApplied.current && coursePolicies.some((p) => p.facilityName === preset.facilityName)) {
      if (facility !== preset.facilityName) { setFacility(preset.facilityName); return; }
    }
    if (open && (!facility || !coursePolicies.some((p) => p.facilityName === facility)) && coursePolicies.length) {
      setFacility(coursePolicies[0].facilityName);
    }
  }, [open, coursePolicies, facility, preset]);

  const facilityStudents = useMemo(
    () => students.filter((s) => s.facilityName === facility && (s.status === 'ACTIVE' || s.id === preset?.studentId)).sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi')),
    [students, facility]
  );

  useEffect(() => {
    if (preset?.studentId && !presetApplied.current && facilityStudents.some((s) => s.id === preset.studentId)) {
      presetApplied.current = true;
      setStudentId(preset.studentId);
      return;
    }
    if (!facilityStudents.some((s) => s.id === studentId)) setStudentId(facilityStudents[0]?.id || '');
  }, [facilityStudents, studentId, preset]);

  // Đồng phục chỉ mua một lần: học viên đã từng có khoản đồng phục thì mặc định không tính lại
  useEffect(() => {
    if (!open || mode !== 'existing' || !studentId) return undefined;
    let alive = true;
    setBoughtBefore(false);
    setHasUniform(false);
    paymentApi.byStudent(studentId)
      .then((list) => {
        if (!alive) return;
        const bought = list.some((p) => p.uniformAmount > 0);
        setBoughtBefore(bought);
        setHasUniform(bought);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [open, studentId, mode]);

  if (!open) return null;

  const policy = coursePolicies.find((p) => p.facilityName === facility);
  const existingStudent = facilityStudents.find((s) => s.id === studentId);
  const packages = policyPackages(policy);
  const pack = packages.find((x) => x.name === packageName) || packages[0];
  const setNsField = (k) => (e) => setNs((cur) => ({ ...cur, [k]: e.target.value }));
  const isNew = mode === 'new';
  const uGroup = uGroupOf(ns.dateOfBirth); // lớp (U lứa) tự tính từ ngày sinh
  const student = isNew ? { fullName: ns.fullName.trim(), className: uGroup?.name || '' } : existingStudent;
  const quote = courseQuote(policy, courses, !hasUniform, pack?.name);

  const switchMode = (m) => {
    setMode(m);
    setError('');
    if (m === 'new') { setHasUniform(false); setBoughtBefore(false); }
  };

  const validateNew = () => {
    if (!ns.fullName.trim()) return 'Vui lòng nhập họ tên học viên';
    if (!ns.dateOfBirth) return 'Vui lòng chọn ngày sinh';
    if (ns.dateOfBirth >= today()) return 'Ngày sinh không hợp lệ';
    if (!uGroup?.name) return 'Ngày sinh không thuộc nhóm tuổi nào (U7 – U22)';
    if (!ns.parentName.trim()) return 'Vui lòng nhập tên phụ huynh';
    if (!ns.parentPhone.trim()) return 'Vui lòng nhập số điện thoại phụ huynh';
    if (!/^0\d{9}$/.test(ns.parentPhone.trim())) return 'Số điện thoại gồm 10 số, bắt đầu bằng 0';
    return '';
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (isNew) {
      const msg = validateNew();
      if (msg) { setError(msg); return; }
    }
    if (!student || !quote) return;
    setSaving(true);
    setError('');
    try {
      const created = await paymentApi.enroll({
        ...(isNew
          ? {
              facilityName: facility,
              newStudent: {
                fullName: ns.fullName.trim(),
                dateOfBirth: ns.dateOfBirth,
                gender: ns.gender,
                className: uGroup.name,
                studyDays: ns.studyDays,
                parentName: ns.parentName.trim(),
                parentPhone: ns.parentPhone.trim(),
                note: ns.note.trim() || undefined,
              },
            }
          : { studentId: existingStudent.id }),
        packageName: pack?.name,
        courses,
        includeUniform: !hasUniform,
        startDate: startDate || undefined,
        payMethod: payMethod || undefined,
        transferRef: payMethod === 'TRANSFER' && transferRef.trim() ? transferRef.trim() : undefined,
        note: note.trim() || undefined,
      });
      // Ảnh chuyển khoản tải lên sau khi khoản học phí đã được tạo
      let failedImages = 0;
      if (payMethod) {
        for (const f of proofs) {
          try {
            // eslint-disable-next-line no-await-in-loop
            await paymentApi.uploadProof(created.id, f);
          } catch {
            failedImages += 1;
          }
        }
      }
      if (isNew && photo && created.studentId) {
        try {
          await studentApi.uploadPhoto(created.studentId, photo);
        } catch {
          failedImages += 1;
        }
      }
      const paidText = payMethod ? ` – đã thu ${payMethod === 'CASH' ? 'tiền mặt' : 'chuyển khoản'}` : '';
      const warn = failedImages ? ` (${failedImages} ảnh tải lên thất bại, hãy thêm lại ở bảng học phí)` : '';
      onDone(`${isNew ? `Đã thêm học viên ${student.fullName} vào ${facility} và đăng ký` : 'Đã đăng ký'} ${pack?.name}${isNew ? '' : ` cho ${student.fullName}`} – ${formatCurrency(quote.total)}${paidText}${warn}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Đăng ký thất bại'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={submit} className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{preset?.relearn ? 'Học lại – đăng ký khóa mới' : 'Đăng ký khóa học'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-4 overflow-y-auto px-6 py-5">
          {preset?.relearn && <p className="rounded-lg bg-orange-50 px-3 py-2 text-sm text-fireball-700">Nhập khóa học và thông tin thanh toán. Sau khi đăng ký thành công, học viên sẽ quay lại trạng thái "Đang học".</p>}
          {coursePolicies.length === 0 ? (
            <p className="text-sm text-amber-700">Chưa có cơ sở nào tính học phí theo khóa.</p>
          ) : (
            <>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Cơ sở</span>
                <select className={selectCls} value={facility} onChange={(e) => setFacility(e.target.value)}>
                  {coursePolicies.map((p) => <option key={p.facilityName} value={p.facilityName}>{p.facilityName}</option>)}
                </select>
              </label>
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-700">Học viên</span>
                  <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs">
                    {[['new', 'Học viên mới'], ['existing', 'Học viên đã có']].map(([k, label]) => (
                      <button key={k} type="button" onClick={() => switchMode(k)} className={`rounded-md px-3 py-1 font-medium ${mode === k ? 'bg-fireball-500 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>
                    ))}
                  </div>
                </div>
                {isNew ? (
                  <div className="space-y-3 rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Học viên chỉ được thêm vào danh sách của {facility || 'cơ sở'} sau khi đăng ký khóa thành công.</p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Họ và tên học viên *</span>
                        <input className={selectCls} value={ns.fullName} maxLength={100} onChange={setNsField('fullName')} placeholder="VD: Nguyễn Văn An" />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Ngày sinh *</span>
                        <input type="date" className={selectCls} value={ns.dateOfBirth} max={today()} onChange={setNsField('dateOfBirth')} />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Giới tính</span>
                        <select className={selectCls} value={ns.gender} onChange={setNsField('gender')}>
                          <option value="MALE">Nam</option>
                          <option value="FEMALE">Nữ</option>
                        </select>
                      </label>
                      <div className="sm:col-span-2">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Lớp (U lứa) – tự động theo ngày sinh</span>
                        <div className={`rounded-lg border px-3 py-2 text-sm ${uGroup?.name ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : uGroup ? 'border-red-200 bg-red-50 text-red-700' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                          {!uGroup ? 'Chọn ngày sinh để xác định lớp'
                            : uGroup.name ? <><b>{uGroup.name}</b> · {uGroup.age} tuổi</>
                            : `${uGroup.age} tuổi – ngoài các nhóm U7 – U22`}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">Nhóm: U7, U9, U11, U13, U15, U17, U20, U22. Khi học viên quá tuổi của nhóm, hệ thống tự chuyển sang nhóm kế tiếp.</p>
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Họ tên phụ huynh *</span>
                        <input className={selectCls} value={ns.parentName} maxLength={100} onChange={setNsField('parentName')} placeholder="Họ tên phụ huynh" />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Số điện thoại phụ huynh *</span>
                        <input className={selectCls} value={ns.parentPhone} maxLength={10} inputMode="numeric" onChange={setNsField('parentPhone')} placeholder="0901234567" />
                      </label>
                      <div className="sm:col-span-2">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Ngày đăng ký học <span className="font-normal text-slate-400">(chọn một hoặc nhiều ngày trong tuần)</span></span>
                        <StudyDaysPicker value={ns.studyDays} onChange={(v) => setNs((cur) => ({ ...cur, studyDays: v }))} />
                      </div>
                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Ghi chú về học viên <span className="font-normal text-slate-400">(không bắt buộc)</span></span>
                        <textarea rows={2} maxLength={300} className={selectCls} value={ns.note} onChange={setNsField('note')} placeholder="VD: Sức khỏe, trình độ ban đầu, giờ học mong muốn..." />
                      </label>
                      <StudentPhotoPicker file={photo} onChange={setPhoto} />
                    </div>
                  </div>
                ) : (
                  <select className={selectCls} value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                    {facilityStudents.length === 0 && <option value="">Cơ sở chưa có học viên đang học</option>}
                    {facilityStudents.map((s) => <option key={s.id} value={s.id}>{s.fullName}{s.className ? ` · ${s.className}` : ''}</option>)}
                  </select>
                )}
              </div>
              {!isNew && existingStudent && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  <span>Lớp: <b className="text-slate-800">{existingStudent.className || 'Chưa xếp lớp'}</b></span>
                  {existingStudent.parentName && <span>Phụ huynh: <b className="text-slate-800">{existingStudent.parentName}</b></span>}
                  {existingStudent.parentPhone && <span>SĐT: <b className="text-slate-800">{existingStudent.parentPhone}</b></span>}
                </div>
              )}
              <div>
                <span className="mb-1 block text-sm font-medium text-slate-700">Khóa học</span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {packages.map((x) => {
                    const q = courseQuote(policy, 1, !hasUniform, x.name);
                    const active = pack?.name === x.name;
                    return (
                      <button
                        key={x.name}
                        type="button"
                        onClick={() => setPackageName(x.name)}
                        className={`rounded-lg border px-3 py-2 text-left text-sm ${active ? 'border-fireball-500 bg-orange-50 text-fireball-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                      >
                        <span className="block font-medium">{x.name}</span>
                        <span className="block text-[11px] font-normal text-slate-500">{x.sessions} buổi</span>
                        <span className="mt-1 block text-xs font-medium text-slate-800">{q ? formatCurrency(q.tuition) : 'Chưa có giá'}</span>
                        {q?.perSession > 0 && <span className="block text-[11px] font-normal text-slate-500">{formatCurrency(q.perSession)} / buổi</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
              {!quote?.uniformFree && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="h-4 w-4 accent-orange-500" checked={hasUniform} onChange={(e) => setHasUniform(e.target.checked)} />
                  {boughtBefore
                    ? 'Học viên đã mua đồng phục ở lần đăng ký trước – không tính lại (bỏ chọn nếu cần thu lại, vd: mất đồng phục)'
                    : 'Học viên đã có đồng phục (không tính phí đồng phục)'}
                </label>
              )}

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Ngày bắt đầu khóa</span>
                <input type="date" className={selectCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </label>

              <div>
                <span className="mb-1 block text-sm font-medium text-slate-700">Thanh toán</span>
                <div className="grid grid-cols-3 gap-2">
                  {PAY_OPTIONS.map((o) => {
                    const active = payMethod === o.key;
                    return (
                      <button
                        key={o.key || 'none'}
                        type="button"
                        onClick={() => setPayMethod(o.key)}
                        className={`flex flex-col items-center gap-0.5 rounded-lg border px-2 py-2 text-center text-sm ${active ? 'border-fireball-500 bg-orange-50 text-fireball-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                      >
                        <o.icon className="h-4 w-4" />
                        <span className="font-medium">{o.label}</span>
                        <span className="text-[11px] font-normal text-slate-500">{o.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {payMethod && (
                <div className="space-y-3 rounded-lg border border-slate-200 p-3">
                  {payMethod === 'TRANSFER' && (
                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-slate-700">Mã giao dịch / nội dung chuyển khoản <span className="font-normal text-slate-400">(không bắt buộc)</span></span>
                    <input className={selectCls} value={transferRef} maxLength={100} onChange={(e) => setTransferRef(e.target.value)} placeholder="VD: FT26112312345 – NGUYEN VAN A HOC PHI" />
                  </label>
                  )}
                  <PendingProofPicker files={proofs} onChange={setProofs} label={payMethod === 'CASH' ? 'Ảnh biên lai / phiếu thu' : 'Ảnh chuyển khoản'} />
                </div>
              )}

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Ghi chú <span className="font-normal text-slate-400">(không bắt buộc)</span></span>
                <textarea rows={2} maxLength={300} className={selectCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Phụ huynh hẹn đóng đợt 2 vào đầu tháng sau..." />
              </label>

              <div className="rounded-lg bg-slate-50 p-4 text-sm">
                {student && !quote ? (
                  <p className="text-amber-700">{pack?.name || 'Khóa này'} chưa có học phí. Admin cần nhập trong Chính sách học phí của cơ sở.</p>
                ) : quote ? (
                  <div className="space-y-1">
                    <p className="flex justify-between"><span className="text-slate-600">Học phí {quote.packageName} ({quote.sessions} buổi{quote.perSession > 0 ? `, ${formatCurrency(quote.perSession)}/buổi` : ''})</span><b>{formatCurrency(quote.tuition)}</b></p>
                    <p className="flex justify-between">
                      <span className="text-slate-600">Đồng phục</span>
                      <b>{quote.uniformFree ? `Miễn phí (từ ${policy.uniformFreeFromCourses} khóa)` : hasUniform ? 'Đã có' : formatCurrency(quote.uniform)}</b>
                    </p>
                    {startDate && <p className="flex justify-between text-xs text-slate-500"><span>Bắt đầu học</span><span>{startDate.split('-').reverse().join('/')}</span></p>}
                    <p className="flex justify-between text-xs text-slate-500">
                      <span>Thanh toán</span>
                      <span>{payMethod === 'CASH' ? 'Đã thu tiền mặt' : payMethod === 'TRANSFER' ? 'Đã nhận chuyển khoản' : 'Chưa thu'}{payMethod && proofs.length ? ` · ${proofs.length} ảnh` : ''}</span>
                    </p>
                    <p className="flex justify-between border-t border-slate-200 pt-2 text-base"><span className="font-medium text-slate-800">Tổng cộng</span><b className="text-fireball-600">{formatCurrency(quote.total)}</b></p>
                  </div>
                ) : <p className="text-slate-500">Chọn học viên để xem học phí.</p>}
              </div>
            </>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
          <button type="submit" disabled={saving || !quote} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-50">
            {saving ? 'Đang lưu...' : payMethod ? 'Đăng ký & ghi nhận đã thu' : isNew ? 'Thêm học viên & đăng ký khóa' : 'Tạo khoản học phí'}
          </button>
        </div>
      </form>
    </div>
  );
}
