import React, { useEffect, useRef, useState } from 'react';
import { X, Trash2, ImagePlus } from 'lucide-react';
import facilityApi, { FACILITY_STATUS, WEEKDAY_LABELS } from '../../api/facilityApi';
import { getErrorMessage } from '../../utils/errors';
import FeePolicyInline from './FeePolicyInline.jsx';
import { formatCurrency } from '../../utils/formatters';

const inputCls = (err) =>
  `w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100 ${
    err ? 'border-red-400' : 'border-slate-200'
  }`;

function Field({ label, error, children, full }) {
  return (
    <label className={`block ${full ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}

const EMPTY = {
  name: '', displayOrder: '', address: '', mapUrl: '', pitchCount: '1', pitchType: '', openingHours: '',
  contactName: '', contactPhone: '', status: 'ACTIVE', note: '',
  contractStart: '', contractEnd: '', rentAmount: '', rentPeriod: 'MONTH',
  ownerName: '', ownerPhone: '', contractNote: '',
};

const digits = (v) => String(v).replace(/[^\d]/g, '');

const TABS = [
  { key: 'general', label: 'Thông tin chung' },
  { key: 'fee', label: 'Học phí' },
  { key: 'contract', label: 'Hợp đồng thuê sân' },
];

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 10;
const ALLOWED_IMAGES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/** Ảnh hợp đồng đã lưu: tải qua API có token rồi hiển thị bằng blob */
function SavedImage({ facilityId, file, onRemove, disabled }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let alive = true;
    let objectUrl = '';
    setUrl('');
    setFailed(false);
    facilityApi.fetchContractFile(facilityId, file.id)
      .then((blob) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [facilityId, file.id]);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      <button type="button" onClick={() => url && window.open(url, '_blank', 'noopener')} className="block h-28 w-full bg-slate-50" title="Bấm để xem ảnh lớn">
        {url ? <img src={url} alt={file.name} className="h-full w-full object-cover" /> : (
          <span className="flex h-full items-center justify-center text-xs text-slate-400">{failed ? 'Không tải được ảnh' : 'Đang tải...'}</span>
        )}
      </button>
      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
        <span className="truncate text-xs text-slate-600" title={file.name}>{file.name}</span>
        {confirming ? (
          <span className="flex shrink-0 gap-1 text-xs">
            <button type="button" disabled={disabled} onClick={() => onRemove(file)} className="font-medium text-red-600 hover:underline">Xóa</button>
            <button type="button" onClick={() => setConfirming(false)} className="text-slate-500 hover:underline">Hủy</button>
          </span>
        ) : (
          <button type="button" disabled={disabled} onClick={() => setConfirming(true)} className="shrink-0 text-slate-400 hover:text-red-600" title="Xóa ảnh">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Ảnh chọn trước khi lưu cơ sở mới (chưa gửi lên server) */
function PendingImage({ file, onRemove }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className="overflow-hidden rounded-lg border border-dashed border-slate-300">
      <div className="h-28 bg-slate-50">{url && <img src={url} alt={file.name} className="h-full w-full object-cover" />}</div>
      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
        <span className="truncate text-xs text-slate-600" title={file.name}>{file.name}</span>
        <button type="button" onClick={onRemove} className="shrink-0 text-slate-400 hover:text-red-600" title="Bỏ ảnh"><Trash2 className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export default function FacilityFormModal({
  open, initial, saving, onSubmit, onClose,
  isAdmin = false, generalOnly = false, policy = null, classOptions = [], onPolicySaved, onPolicyRemoved, onContractFilesChanged,
}) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [tab, setTab] = useState('general');
  // Số sân thuê theo ngày: 'same' = mọi ngày như nhau, 'custom' = khác nhau theo ngày (T2..CN)
  const [weeklyMode, setWeeklyMode] = useState('same');
  const [weekly, setWeekly] = useState(Array(7).fill('1'));
  // Ảnh hợp đồng: đã lưu (cơ sở đang sửa) / chọn trước (cơ sở mới)
  const [files, setFiles] = useState([]);
  const [pending, setPending] = useState([]);
  const [fileBusy, setFileBusy] = useState(false);
  const [fileError, setFileError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setTab('general');
    setFiles(initial?.contractFiles || []);
    setPending([]);
    setFileError('');
    const wk = Array.isArray(initial?.weeklyPitches) && initial.weeklyPitches.length === 7
      ? initial.weeklyPitches.map(String)
      : Array(7).fill(String(initial?.pitchCount ?? 1));
    setWeekly(wk);
    setWeeklyMode(wk.every((x) => x === wk[0]) ? 'same' : 'custom');
    setForm(
      initial
        ? {
            name: initial.name || '', displayOrder: initial.displayOrder ?? '', address: initial.address || '', mapUrl: initial.mapUrl || '', pitchCount: String(initial.pitchCount ?? 0),
            pitchType: initial.pitchType || '', openingHours: initial.openingHours || '',
            contactName: initial.contactName || '', contactPhone: initial.contactPhone || '',
            status: initial.status || 'ACTIVE', note: initial.note || '',
            contractStart: initial.contractStart || '', contractEnd: initial.contractEnd || '',
            rentAmount: initial.rentAmount != null ? String(initial.rentAmount) : '', rentPeriod: initial.rentPeriod || 'MONTH',
            ownerName: initial.ownerName || '', ownerPhone: initial.ownerPhone || '', contractNote: initial.contractNote || '',
          }
        : EMPTY
    );
  }, [open, initial]);

  if (!open) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const setWeeklyAll = (v) => setWeekly(Array(7).fill(digits(v)));
  const setWeeklyDay = (i, v) => setWeekly((w) => w.map((x, idx) => (idx === i ? digits(v) : x)));
  const weeklyNumbers = (weeklyMode === 'same' ? Array(7).fill(weekly[0]) : weekly).map((x) => (x === '' ? NaN : Number(x)));
  const weeklyValid = weeklyNumbers.every((n) => Number.isInteger(n) && n >= 0 && n <= 100);
  const weeklySum = weeklyValid ? weeklyNumbers.reduce((a, b) => a + b, 0) : 0;

  const checkImage = (f, currentCount) => {
    if (!ALLOWED_IMAGES.includes(f.type)) return `"${f.name}": chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF`;
    if (f.size > MAX_IMAGE_BYTES) return `"${f.name}": mỗi ảnh tối đa 5MB`;
    if (currentCount >= MAX_IMAGES) return `Tối đa ${MAX_IMAGES} ảnh hợp đồng`;
    return '';
  };

  const handlePickImages = async (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (picked.length === 0) return;
    setFileError('');
    if (!initial) {
      // Cơ sở mới: giữ ảnh lại, tải lên sau khi lưu cơ sở
      const next = [...pending];
      for (const f of picked) {
        const err = checkImage(f, next.length);
        if (err) { setFileError(err); break; }
        next.push(f);
      }
      setPending(next);
      return;
    }
    setFileBusy(true);
    let count = files.length;
    try {
      for (const f of picked) {
        const err = checkImage(f, count);
        if (err) { setFileError(err); break; }
        const saved = await facilityApi.uploadContractFile(initial.id, f);
        setFiles(saved.contractFiles || []);
        count = (saved.contractFiles || []).length;
        onContractFilesChanged?.();
      }
    } catch (err2) {
      setFileError(getErrorMessage(err2, 'Tải ảnh thất bại'));
    } finally {
      setFileBusy(false);
    }
  };

  const handleRemoveImage = async (file) => {
    setFileBusy(true);
    setFileError('');
    try {
      const saved = await facilityApi.removeContractFile(initial.id, file.id);
      setFiles(saved.contractFiles || []);
      onContractFilesChanged?.();
    } catch (err) {
      setFileError(getErrorMessage(err, 'Xóa ảnh thất bại'));
    } finally {
      setFileBusy(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const count = Number(form.pitchCount);
    const errs = {};
    if (!form.name.trim()) errs.name = 'Vui lòng nhập tên cơ sở';
    const order = form.displayOrder === '' ? null : Number(form.displayOrder);
    if (order !== null && (!Number.isInteger(order) || order < 0)) errs.displayOrder = 'Thứ tự phải là số nguyên ≥ 0';
    if (!Number.isInteger(count) || count < 0) errs.pitchCount = 'Số sân phải là số nguyên ≥ 0';
    if (form.mapUrl.trim() && !/^https:\/\/((www\.)?google\.com(\.vn)?\/maps|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps)([/?]\S*)?$/.test(form.mapUrl.trim())) errs.mapUrl = 'Hãy dán link từ nút Chia sẻ của Google Maps, VD: https://maps.app.goo.gl/...';
    if (!weeklyValid) errs.weekly = 'Số sân thuê mỗi ngày phải là số nguyên từ 0 đến 100';
    if (form.contactPhone.trim() && !/^0\d{9}$/.test(form.contactPhone.trim())) errs.contactPhone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0';
    if (isAdmin && !generalOnly) {
      if (form.ownerPhone.trim() && !/^0\d{9}$/.test(form.ownerPhone.trim())) errs.ownerPhone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0';
      if (form.contractStart && form.contractEnd && form.contractEnd < form.contractStart) errs.contractEnd = 'Ngày hết hạn phải sau ngày bắt đầu';
    }
    setErrors(errs);
    if (Object.keys(errs).length) {
      // Chuyển về tab có lỗi để người dùng thấy
      setTab(!generalOnly && (errs.ownerPhone || errs.contractEnd) ? 'contract' : 'general');
      return;
    }
    const t = (v) => v.trim();
    const contract = isAdmin
      ? {
          contractStart: form.contractStart || null,
          contractEnd: form.contractEnd || null,
          rentAmount: form.rentAmount === '' ? null : Number(form.rentAmount),
          rentPeriod: form.rentAmount === '' ? null : form.rentPeriod,
          ownerName: t(form.ownerName), ownerPhone: t(form.ownerPhone), contractNote: t(form.contractNote),
        }
      : {};
    onSubmit({
      ...contract,
      name: t(form.name), displayOrder: form.displayOrder === '' ? null : Number(form.displayOrder), address: t(form.address), mapUrl: t(form.mapUrl), pitchCount: count, pitchType: t(form.pitchType),
      openingHours: t(form.openingHours), contactName: t(form.contactName), contactPhone: t(form.contactPhone),
      status: form.status, note: t(form.note),
      weeklyPitches: weeklyNumbers,
    }, pending);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={handleSubmit} className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{initial ? 'Sửa cơ sở tập luyện' : 'Thêm cơ sở tập luyện'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className={`flex gap-1 border-b border-slate-100 px-6 pt-3 ${generalOnly ? 'hidden' : ''}`}>
          {TABS.filter((t) => t.key !== 'contract' || isAdmin).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${tab === t.key ? 'border-fireball-500 text-fireball-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'fee' && (
          <div className="space-y-4 overflow-y-auto px-6 py-5">
            {!initial ? (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Hãy lưu cơ sở trước, sau đó mở lại để đặt học phí riêng cho cơ sở này.</p>
            ) : (
              <>
                <FeePolicyInline
                  facilityName={initial.name}
                  policy={policy}
                  classOptions={classOptions}
                  isAdmin={isAdmin}
                  onSaved={onPolicySaved}
                  onRemoved={onPolicyRemoved}
                />
                {form.name.trim() !== initial.name && (
                  <p className="text-xs text-amber-700">Bạn đang đổi tên cơ sở. Chính sách học phí sẽ tự đổi theo khi bạn bấm "Lưu thay đổi" ở tab Thông tin chung.</p>
                )}
              </>
            )}
          </div>
        )}

        {tab === 'contract' && isAdmin && (
          <div className="grid grid-cols-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
            <p className="text-xs text-slate-500 sm:col-span-2">Phần này không bắt buộc, có thể để trống. Chỉ Admin xem và sửa được.</p>
            <Field label="Ngày bắt đầu hợp đồng">
              <input type="date" className={inputCls()} value={form.contractStart} onChange={set('contractStart')} />
            </Field>
            <Field label="Ngày hết hạn" error={errors.contractEnd}>
              <input type="date" className={inputCls(errors.contractEnd)} value={form.contractEnd} onChange={set('contractEnd')} />
            </Field>
            <Field label="Tiền thuê sân (VNĐ)">
              <input inputMode="numeric" className={inputCls()} value={form.rentAmount} onChange={(e) => setForm((f) => ({ ...f, rentAmount: digits(e.target.value) }))} placeholder="VD: 5000000" />
            </Field>
            <Field label="Tính theo">
              <select className={inputCls()} value={form.rentPeriod} onChange={set('rentPeriod')}>
                <option value="MONTH">Tổng cả tháng</option>
                <option value="SESSION">Mỗi sân mỗi buổi</option>
              </select>
            </Field>
            {form.rentAmount !== '' && form.rentPeriod === 'SESSION' && (
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 sm:col-span-2">
                {weeklySum > 0
                  ? `Ước tính ≈ ${formatCurrency(Math.round((Number(form.rentAmount) * weeklySum * 52) / 12))} / tháng (${weeklySum} sân-buổi mỗi tuần theo "Số sân thuê theo ngày", mỗi ngày có sân tính 1 buổi).`
                  : 'Hãy nhập "Số sân thuê theo ngày" ở tab Thông tin chung để xem ước tính tiền thuê mỗi tháng.'}
              </p>
            )}
            <Field label="Chủ sân / đơn vị cho thuê">
              <input className={inputCls()} value={form.ownerName} onChange={set('ownerName')} maxLength={100} />
            </Field>
            <Field label="SĐT chủ sân" error={errors.ownerPhone}>
              <input className={inputCls(errors.ownerPhone)} value={form.ownerPhone} onChange={set('ownerPhone')} placeholder="09xxxxxxxx" inputMode="numeric" />
            </Field>
            <Field label="Ghi chú hợp đồng" full>
              <textarea rows={2} maxLength={500} className={inputCls()} value={form.contractNote} onChange={set('contractNote')} placeholder="Điều khoản đặt cọc, gia hạn, thanh toán..." />
            </Field>
            <div className="sm:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Hình ảnh hợp đồng <span className="font-normal text-slate-400">(tùy chọn)</span></span>
                <button
                  type="button"
                  disabled={fileBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-fireball-500 px-3 py-1.5 text-sm font-medium text-fireball-600 hover:bg-orange-50 disabled:opacity-60"
                >
                  <ImagePlus className="h-4 w-4" /> {fileBusy ? 'Đang tải lên...' : 'Thêm ảnh'}
                </button>
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="hidden" onChange={handlePickImages} />
              </div>
              {files.length === 0 && pending.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                  Chưa có ảnh. Bạn có thể chụp hoặc tải ảnh các trang hợp đồng (JPG, PNG, WEBP, GIF; tối đa {MAX_IMAGES} ảnh, mỗi ảnh ≤ 5MB).
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {initial && files.map((f) => <SavedImage key={f.id} facilityId={initial.id} file={f} disabled={fileBusy} onRemove={handleRemoveImage} />)}
                  {pending.map((f, i) => <PendingImage key={`${f.name}-${i}`} file={f} onRemove={() => setPending((l) => l.filter((_, idx) => idx !== i))} />)}
                </div>
              )}
              {!initial && pending.length > 0 && <p className="mt-2 text-xs text-slate-500">Ảnh sẽ được tải lên khi bạn bấm "Thêm cơ sở".</p>}
              {fileError && <p className="mt-2 text-xs text-red-600">{fileError}</p>}
            </div>
          </div>
        )}

        <div className={`grid grid-cols-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2 ${tab === 'general' ? '' : 'hidden'}`}>
          <Field label="Tên cơ sở *" error={errors.name}>
            <input className={inputCls(errors.name)} value={form.name} onChange={set('name')} placeholder="VD: Sân Thống Nhất" maxLength={100} />
          </Field>
          <Field label="Trạng thái">
            <select className={inputCls()} value={form.status} onChange={set('status')}>
              {Object.entries(FACILITY_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field label="Địa chỉ" error={errors.address} full>
            <input className={inputCls(errors.address)} value={form.address} onChange={set('address')} placeholder="Số nhà, đường, phường, quận" maxLength={255} />
          </Field>
          <Field label="Link Google Maps (xem vị trí trên trang chủ)" error={errors.mapUrl} full>
            <input type="url" className={inputCls(errors.mapUrl)} value={form.mapUrl} onChange={set('mapUrl')} placeholder="Mở sân trên Google Maps, bấm Chia sẻ, dán link vào đây" maxLength={1000} />
          </Field>
          <Field label="Thứ tự hiển thị (TT)" error={errors.displayOrder}>
            <input type="number" min="0" className={inputCls(errors.displayOrder)} value={form.displayOrder} onChange={set('displayOrder')} placeholder="VD: 1" />
          </Field>
          <Field label="Số sân" error={errors.pitchCount}>
            <input type="number" min="0" className={inputCls(errors.pitchCount)} value={form.pitchCount} onChange={set('pitchCount')} />
          </Field>
          <Field label="Loại sân">
            <input className={inputCls()} value={form.pitchType} onChange={set('pitchType')} placeholder="VD: Sân 7 người, cỏ nhân tạo" maxLength={100} />
          </Field>
          <div className="sm:col-span-2">
            <span className="mb-1 block text-sm font-medium text-slate-700">Số sân thuê theo ngày</span>
            <div className="flex flex-wrap gap-2">
              {[['same', 'Mỗi ngày như nhau'], ['custom', 'Khác nhau theo ngày']].map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => { setWeeklyMode(k); if (k === 'same') setWeeklyAll(weekly[0] === '' ? '1' : weekly[0]); }}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${weeklyMode === k ? 'border-fireball-500 bg-orange-50 text-fireball-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {weeklyMode === 'same' ? (
              <div className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                Thuê
                <input inputMode="numeric" className={`${inputCls(errors.weekly)} w-20`} value={weekly[0]} onChange={(e) => setWeeklyAll(e.target.value)} />
                sân mỗi ngày (0 = không thuê)
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-7 gap-2">
                {WEEKDAY_LABELS.map((d, i) => (
                  <label key={d} className="block text-center">
                    <span className={`mb-1 block text-xs font-medium ${i >= 5 ? 'text-fireball-600' : 'text-slate-600'}`}>{d}</span>
                    <input inputMode="numeric" className={`${inputCls(errors.weekly)} px-1 text-center`} value={weekly[i]} onChange={(e) => setWeeklyDay(i, e.target.value)} />
                  </label>
                ))}
              </div>
            )}
            <p className="mt-1 text-xs text-slate-500">VD: cơ sở thuê 1 sân T2–T6, 2 sân T7–CN thì nhập 1,1,1,1,1,2,2; ngày không thuê nhập 0.</p>
            {errors.weekly && <span className="mt-1 block text-xs text-red-600">{errors.weekly}</span>}
          </div>
          <Field label="Giờ hoạt động">
            <input className={inputCls()} value={form.openingHours} onChange={set('openingHours')} placeholder="VD: T2 – CN: 15:30 – 21:00" maxLength={100} />
          </Field>
          <Field label="Quản lý sân">
            <input className={inputCls()} value={form.contactName} onChange={set('contactName')} maxLength={100} />
          </Field>
          <Field label="SĐT quản lý (hiện trên trang chủ)" error={errors.contactPhone}>
            <input className={inputCls(errors.contactPhone)} value={form.contactPhone} onChange={set('contactPhone')} placeholder="09xxxxxxxx" inputMode="numeric" />
          </Field>
          <Field label="Ghi chú" full>
            <textarea rows={2} maxLength={500} className={inputCls()} value={form.note} onChange={set('note')} placeholder="Chỗ gửi xe, lưu ý khi đến sân..." />
          </Field>
        </div>

        {tab === 'fee' && initial ? (
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-6 py-4">
            <p className="text-xs text-slate-500">Học phí được lưu riêng bằng nút "Lưu chính sách" ở trên.</p>
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Đóng
            </button>
          </div>
        ) : (
          <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Hủy
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
              {saving ? 'Đang lưu...' : initial ? 'Lưu thay đổi' : 'Thêm cơ sở'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
