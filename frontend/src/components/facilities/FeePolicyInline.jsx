import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, History, Pencil, Plus, Trash2 } from 'lucide-react';
import feePolicyApi, { BILLING_TYPE, isCoursePolicy, packageFee, policyPackages } from '../../api/feePolicyApi';
import { getErrorMessage } from '../../utils/errors';
import { formatCurrency } from '../../utils/formatters';

const digits = (v) => String(v ?? '').replace(/[^\d]/g, '');
const field = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100';
const cellInput = 'w-32 rounded-md border border-slate-200 px-2 py-1 text-right text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100';

const feesToMap = (list, classOptions) =>
  Object.fromEntries(classOptions.map((c) => {
    const own = (list || []).find((x) => x.className.toLowerCase() === c.name.toLowerCase());
    return [c.name, own ? String(own.fee) : ''];
  }));

/** Bản nháp để sửa trực tiếp trên bảng (mọi giá trị là chuỗi) */
function toDraft(policy, classOptions) {
  const course = isCoursePolicy(policy);
  const src = course ? policyPackages(policy) : [];
  // Chưa có chính sách theo khóa: gợi ý sẵn 3 khóa 8 / 16 / 24 buổi
  const defaults = [
    { name: 'Khóa 1', sessions: 8 },
    { name: 'Khóa 2', sessions: 16 },
    { name: 'Khóa 3', sessions: 24 },
  ];
  return {
    billingType: policy?.billingType || 'MONTHLY',
    monthlyFees: feesToMap(course ? [] : policy?.classFees, classOptions),
    dueDay: String(policy?.dueDay ?? ''),
    sessionsPerMonth: String(policy?.sessionsPerMonth ?? ''),
    uniformFee: policy?.uniformFee != null ? String(policy.uniformFee) : '200000',
    uniformFreeFrom: String(policy?.uniformFreeFromCourses ?? 3),
    packs: (src.length ? src : defaults).map((pk) => ({
      name: pk.name,
      sessions: String(pk.sessions ?? ''),
      fee: packageFee(pk) ? String(packageFee(pk)) : '',
    })),
    note: policy?.note || '',
  };
}

/** Giá mỗi buổi = học phí ÷ số buổi (làm tròn đến đồng) */
const perSession = (fee, sessions) => (fee > 0 && sessions > 0 ? Math.round(fee / sessions) : 0);

/**
 * Bảng học phí theo khóa của cả cơ sở (không chia theo lớp): mỗi dòng là một khóa với số buổi riêng,
 * cột "Học phí" nhập trực tiếp, cột "Giá / buổi" tự chia ra và so với khóa đầu có giá để thấy mức giảm.
 * rows: [{ name, sessions: string, fee: string }]; editable → ô nhập, ngược lại chỉ đọc.
 */
function PackageTable({ rows, uniformFee, freeFrom, editable, onPatch, onRemove }) {
  const calc = rows.map((r, i) => {
    const sessions = Number(r.sessions) || 0;
    const fee = Number(digits(r.fee)) || 0;
    return { ...r, i, sessionsN: sessions, feeN: fee, per: perSession(fee, sessions), position: i + 1 };
  });
  const first = calc.find((r) => r.per > 0);
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="px-3 py-2 font-medium">Khóa</th>
            <th className="px-3 py-2 text-right font-medium">Số buổi</th>
            <th className="px-3 py-2 text-right font-medium">Học phí</th>
            <th className="px-3 py-2 text-right font-medium">Giá / buổi</th>
            <th className="px-3 py-2 text-right font-medium">Đồng phục</th>
            <th className="px-3 py-2 text-right font-medium">Tổng</th>
            {editable && <th className="w-8 px-1 py-2" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {calc.map((r) => {
            const uniformFree = freeFrom > 0 && r.position >= freeFrom;
            const uniform = uniformFree ? 0 : uniformFee || 0;
            const pct = r.per > 0 && first && r !== first ? Math.round((1 - r.per / first.per) * 100) : 0;
            return (
              <tr key={r.i} className="align-middle">
                <td className="px-3 py-2 font-medium text-slate-800">
                  {editable ? (
                    <input className="w-32 rounded-md border border-slate-200 px-2 py-1 text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100" value={r.name} maxLength={100} placeholder={`Khóa ${r.i + 1}`} onChange={(e) => onPatch(r.i, { name: e.target.value })} />
                  ) : (r.name || `Khóa ${r.i + 1}`)}
                </td>
                <td className="px-3 py-2 text-right">
                  {editable ? (
                    <input type="number" min="1" max="200" className="w-20 rounded-md border border-slate-200 px-2 py-1 text-right text-sm outline-none focus:border-fireball-500 focus:ring-2 focus:ring-orange-100" value={r.sessions} placeholder="Buổi" onChange={(e) => onPatch(r.i, { sessions: e.target.value })} />
                  ) : (r.sessionsN || '—')}
                </td>
                <td className="px-3 py-2 text-right">
                  {editable ? (
                    <input inputMode="numeric" className={cellInput} value={r.fee} placeholder="VNĐ" onChange={(e) => onPatch(r.i, { fee: digits(e.target.value) })} />
                  ) : (
                    <b className="text-slate-900">{r.feeN ? formatCurrency(r.feeN) : '—'}</b>
                  )}
                </td>
                <td className="px-3 py-2 text-right">
                  {r.per > 0 ? (
                    <>
                      {formatCurrency(r.per)}
                      {pct !== 0 && (
                        <span className={`ml-1 rounded px-1 text-[10px] font-medium ${pct > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {pct > 0 ? `rẻ hơn ${pct}%` : `đắt hơn ${-pct}%`}
                        </span>
                      )}
                    </>
                  ) : <span className="text-slate-300">—</span>}
                </td>
                <td className="px-3 py-2 text-right">{r.feeN ? (uniformFree ? <span className="text-emerald-600">Miễn phí</span> : formatCurrency(uniform)) : '—'}</td>
                <td className="px-3 py-2 text-right font-semibold text-slate-900">{r.feeN ? formatCurrency(r.feeN + uniform) : '—'}</td>
                {editable && (
                  <td className="px-1 py-2">
                    <button
                      type="button"
                      onClick={() => onRemove(r.i)}
                      disabled={rows.length <= 1}
                      title={rows.length <= 1 ? 'Cần ít nhất một khóa' : 'Xóa khóa này'}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Lịch sử đổi chính sách học phí (mở ra mới tải) */
function FeeHistory({ facilityName, reloadKey }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { setItems(null); setOpen(false); }, [facilityName]);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setError('');
    feePolicyApi.history(facilityName)
      .then((list) => alive && setItems(list))
      .catch((e) => alive && setError(getErrorMessage(e, 'Không tải được lịch sử')));
    return () => { alive = false; };
  }, [open, facilityName, reloadKey]);

  return (
    <div className="rounded-lg border border-slate-200">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-3 py-2 text-left">
        <span className="inline-flex items-center gap-2 font-medium text-slate-800"><History className="h-4 w-4 text-fireball-500" /> Lịch sử đổi giá</span>
        {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>
      {open && (
        <div className="border-t border-slate-100 px-3 py-3">
          {error ? <p className="text-red-600">{error}</p>
            : items === null ? <p className="text-slate-500">Đang tải...</p>
            : items.length === 0 ? <p className="text-slate-500">Chưa có thay đổi nào được ghi lại.</p>
            : (
              <ul className="space-y-3">
                {items.map((h) => (
                  <li key={h.id} className="border-l-2 border-orange-200 pl-3">
                    <p className="text-xs text-slate-500">
                      {new Date(h.changedAt).toLocaleString('vi-VN')} · <b className="text-slate-700">{h.changedBy || 'Không rõ'}</b>
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">
                      {(h.changes || []).map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
        </div>
      )}
    </div>
  );
}

/**
 * Chính sách học phí của một cơ sở, sửa trực tiếp trên bảng (chỉ Admin). Quản lý chỉ xem.
 * `onSaved(policy)` / `onRemoved(facilityName)` để trang cha cập nhật danh sách chính sách.
 */
export default function FeePolicyInline({ facilityName, policy, classOptions, isAdmin, onSaved, onRemoved }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [historyKey, setHistoryKey] = useState(0);

  useEffect(() => { setEditing(false); setDraft(null); setError(''); }, [facilityName]);

  const startEdit = () => { setDraft(toDraft(policy, classOptions)); setError(''); setEditing(true); };
  const cancel = () => { setEditing(false); setDraft(null); setError(''); };
  const patch = (p) => setDraft((d) => ({ ...d, ...p }));
  const patchPack = (i, p) => setDraft((d) => ({ ...d, packs: d.packs.map((pk, idx) => (idx === i ? { ...pk, ...p } : pk)) }));
  const addPack = () => setDraft((d) => ({
    ...d,
    packs: [...d.packs, { name: `Khóa ${d.packs.length + 1}`, sessions: '', fee: '' }],
  }));
  const removePack = (i) => setDraft((d) => ({ ...d, packs: d.packs.filter((_, idx) => idx !== i) }));

  const save = async () => {
    const course = draft.billingType === 'COURSE';
    const feeList = (map) => classOptions
      .filter((c) => String(map[c.name] ?? '').trim() !== '')
      .map((c) => ({ className: c.name, fee: Number(digits(map[c.name])) }));
    const payload = { facilityName, billingType: draft.billingType, classFees: [], note: draft.note };
    if (course) {
      if (draft.packs.length === 0 || draft.packs.some((pk) => !pk.name.trim() || pk.sessions === '' || Number(pk.sessions) < 1)) {
        setError('Mỗi khóa cần có tên và số buổi từ 1 trở lên');
        return;
      }
      if (draft.packs.every((pk) => !(Number(digits(pk.fee)) > 0))) { setError('Vui lòng nhập học phí cho ít nhất một khóa'); return; }
      const names = draft.packs.map((pk) => pk.name.trim().toLowerCase());
      if (new Set(names).size !== names.length) { setError('Tên các khóa không được trùng nhau'); return; }
      if (draft.uniformFreeFrom !== '' && (Number(draft.uniformFreeFrom) < 1 || Number(draft.uniformFreeFrom) > 10)) {
        setError('Miễn đồng phục từ khóa thứ 1 đến 10'); return;
      }
      payload.packages = draft.packs.map((pk) => ({ name: pk.name.trim(), sessions: Number(pk.sessions), fee: pk.fee === '' ? null : Number(digits(pk.fee)) }));
      payload.courseSessions = Number(draft.packs[0].sessions);
      payload.uniformFee = draft.uniformFee === '' ? 0 : Number(digits(draft.uniformFee));
      payload.uniformFreeFromCourses = draft.uniformFreeFrom === '' ? null : Number(draft.uniformFreeFrom);
    } else {
      if (draft.dueDay !== '' && (Number(draft.dueDay) < 1 || Number(draft.dueDay) > 31)) { setError('Hạn đóng phải từ ngày 1 đến 31'); return; }
      payload.classFees = feeList(draft.monthlyFees);
      payload.dueDay = draft.dueDay === '' ? null : Number(draft.dueDay);
      payload.sessionsPerMonth = draft.sessionsPerMonth === '' ? null : Number(draft.sessionsPerMonth);
    }
    setSaving(true);
    setError('');
    try {
      const saved = await feePolicyApi.save(payload);
      onSaved?.(saved);
      setHistoryKey((k) => k + 1);
      cancel();
    } catch (err) {
      setError(getErrorMessage(err, 'Lưu thất bại'));
    } finally {
      setSaving(false);
    }
  };

  const useCommon = async () => {
    setSaving(true);
    setError('');
    try {
      await feePolicyApi.remove(facilityName);
      onRemoved?.(facilityName);
      setHistoryKey((k) => k + 1);
      cancel();
    } catch (err) {
      setError(getErrorMessage(err, 'Xóa thất bại'));
    } finally {
      setSaving(false);
    }
  };

  // Không để Enter trong ô nhập gửi nhầm form "Sửa cơ sở" bên ngoài
  const blockEnter = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); };

  // ===== Chế độ sửa trực tiếp =====
  if (editing && draft) {
    const course = draft.billingType === 'COURSE';
    const uniformFee = Number(digits(draft.uniformFee)) || 0;
    const freeFrom = Number(draft.uniformFreeFrom) || 0;
    return (
      <div className="space-y-4 text-sm text-slate-700" onKeyDown={blockEnter}>
        <div className="flex gap-2">
          {Object.entries(BILLING_TYPE).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => patch({ billingType: k })}
              className={`flex-1 rounded-lg border px-3 py-2 font-medium ${draft.billingType === k ? 'border-fireball-500 bg-orange-50 text-fireball-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {course ? (
          <>
            <div className="space-y-2">
              <p className="font-medium text-slate-800">Các khóa và học phí của cơ sở</p>
              <p className="text-xs text-slate-500">Mỗi khóa có số buổi và học phí riêng, áp dụng chung cho mọi lớp của cơ sở (VD: Khóa 1 = 8 buổi, Khóa 2 = 16 buổi, Khóa 3 = 24 buổi). Giá mỗi buổi được tự chia ra để thấy mức ưu đãi khi đóng nhiều buổi.</p>
              <PackageTable
                editable
                rows={draft.packs}
                uniformFee={uniformFee}
                freeFrom={freeFrom}
                onPatch={patchPack}
                onRemove={removePack}
              />
              <button type="button" onClick={addPack} className="inline-flex items-center gap-1 rounded-lg border border-fireball-500 px-3 py-1.5 font-medium text-fireball-600 hover:bg-orange-50">
                <Plus className="h-4 w-4" /> Thêm khóa
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-medium">Đồng phục / bộ (VNĐ)</span>
                <input inputMode="numeric" className={field} value={draft.uniformFee} onChange={(e) => patch({ uniformFee: digits(e.target.value) })} />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Miễn đồng phục từ khóa thứ</span>
                <input type="number" min="1" max="10" className={field} value={draft.uniformFreeFrom} onChange={(e) => patch({ uniformFreeFrom: e.target.value })} placeholder="Để trống = không miễn" />
              </label>
            </div>

          </>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Lớp</th>
                    <th className="px-3 py-2 text-right font-medium">Mức chung / tháng</th>
                    <th className="px-3 py-2 text-right font-medium">Mức riêng của sân / tháng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classOptions.map((c) => (
                    <tr key={c.name}>
                      <td className="px-3 py-2 font-medium text-slate-800">Lớp {c.name}</td>
                      <td className="px-3 py-2 text-right text-slate-500">{formatCurrency(c.fee)}</td>
                      <td className="px-3 py-2 text-right">
                        <input inputMode="numeric" className={cellInput} value={draft.monthlyFees[c.name] ?? ''} placeholder="Dùng mức chung"
                          onChange={(e) => patch({ monthlyFees: { ...draft.monthlyFees, [c.name]: digits(e.target.value) } })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-medium">Hạn đóng (ngày hằng tháng)</span>
                <input type="number" min="1" max="31" className={field} value={draft.dueDay} onChange={(e) => patch({ dueDay: e.target.value })} placeholder="VD: 5" />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Số buổi tập / tháng</span>
                <input type="number" min="0" max="100" className={field} value={draft.sessionsPerMonth} onChange={(e) => patch({ sessionsPerMonth: e.target.value })} placeholder="VD: 8" />
              </label>
            </div>
          </>
        )}

        <label className="block">
          <span className="mb-1 block font-medium">Chính sách khác</span>
          <textarea rows={2} maxLength={1000} className={field} value={draft.note} onChange={(e) => patch({ note: e.target.value })} placeholder="VD: Giảm 10% từ em thứ hai; nghỉ có phép không hoàn phí..." />
        </label>

        {error && <p className="text-red-600">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {policy ? (
            <button type="button" onClick={useCommon} disabled={saving} className="rounded-lg px-3 py-2 font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">Dùng mức chung</button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={cancel} disabled={saving} className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">Hủy</button>
            <button type="button" onClick={save} disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
              {saving ? 'Đang lưu...' : 'Lưu chính sách'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== Chế độ xem =====
  const course = isCoursePolicy(policy);
  const packages = policyPackages(policy);
  const uniformFee = policy?.uniformFee || 0;
  const freeFrom = policy?.uniformFreeFromCourses || 0;
  return (
    <div className="space-y-4 text-sm text-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          {!policy ? <span className="rounded-lg bg-slate-50 px-3 py-2 text-slate-600">Cơ sở này đang dùng mức học phí chung (theo tháng) của trung tâm.</span>
            : course ? (
              <>
                <b>Học phí theo khóa</b>
                {packages.length ? ` · ${packages.map((pk) => `${pk.name} (${pk.sessions} buổi)`).join(', ')}` : ''}
                {` · đồng phục ${formatCurrency(uniformFee)}/bộ`}{freeFrom ? `, miễn phí từ khóa thứ ${freeFrom}` : ''}
              </>
            ) : (
              <>
                <b>Học phí theo tháng</b>
                {policy.dueDay ? ` · hạn đóng ngày ${policy.dueDay} hằng tháng` : ''}
                {policy.sessionsPerMonth != null ? ` · ${policy.sessionsPerMonth} buổi/tháng` : ''}
              </>
            )}
        </p>
        {isAdmin ? (
          <button type="button" onClick={startEdit} className="inline-flex items-center gap-2 rounded-lg border border-fireball-500 px-3 py-1.5 font-medium text-fireball-600 hover:bg-orange-50">
            <Pencil className="h-4 w-4" /> {policy ? 'Sửa bảng học phí' : 'Đặt học phí riêng'}
          </button>
        ) : (
          <span className="text-xs text-slate-500">Chỉ Admin được thay đổi chính sách học phí.</span>
        )}
      </div>

      {policy && course && (packages.length === 0 ? (
        <p className="rounded-lg bg-amber-50 p-3 text-amber-800">Chưa nhập khóa học nào.</p>
      ) : (
        <PackageTable
          uniformFee={uniformFee}
          freeFrom={freeFrom}
          rows={packages.map((pk) => ({ name: pk.name, sessions: String(pk.sessions || ''), fee: String(packageFee(pk) || '') }))}
        />
      ))}

      {policy && !course && (
        (policy.classFees || []).length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-3 text-slate-600">Chưa có mức riêng cho lớp nào, dùng mức chung của trung tâm.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {policy.classFees.map((c) => (
              <li key={c.className} className="flex items-center justify-between px-3 py-2">
                <span>Lớp {c.className}</span>
                <b className="text-slate-900">{formatCurrency(c.fee)}<span className="font-normal text-slate-500"> / tháng</span></b>
              </li>
            ))}
          </ul>
        )
      )}

      {policy?.note && <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-slate-600">{policy.note}</p>}
      {policy?.updatedBy && <p className="text-xs text-slate-400">Cập nhật gần nhất bởi {policy.updatedBy}</p>}

      <FeeHistory facilityName={facilityName} reloadKey={historyKey} />
    </div>
  );
}
