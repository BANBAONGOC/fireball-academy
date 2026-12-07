import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, ScrollText } from 'lucide-react';
import { useClassOptions } from '../../api/settingsApi';
import { useFacilityNames } from '../../api/facilityApi';
import FeePolicyInline from '../facilities/FeePolicyInline.jsx';

/**
 * Chính sách học phí theo cơ sở (trang Học phí). Dùng chung bảng sửa trực tiếp với form Sửa cơ sở.
 * Admin: xem + sửa mọi cơ sở. Quản lý: chỉ xem cơ sở mình phụ trách (backend đã lọc).
 * `policies` / `setPolicies` do trang Học phí giữ để dùng chung với nút "Đăng ký khóa".
 */
export default function FeePolicyPanel({ isAdmin, facility, policies, setPolicies }) {
  const classOptions = useClassOptions();
  const facilityNames = useFacilityNames();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState('');

  // Theo bộ lọc cơ sở của bảng học phí; mặc định là cơ sở đầu tiên
  useEffect(() => {
    if (facility && facilityNames.includes(facility)) setSelected(facility);
    else if ((!selected || !facilityNames.includes(selected)) && facilityNames.length) setSelected(facilityNames[0]);
  }, [facility, facilityNames]); // eslint-disable-line react-hooks/exhaustive-deps

  const policy = policies.find((p) => p.facilityName === selected) || null;

  const onSaved = (saved) => setPolicies((list) => [...list.filter((p) => p.facilityName !== saved.facilityName), saved]);
  const onRemoved = (name) => setPolicies((list) => list.filter((p) => p.facilityName !== name));

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-5 py-3 text-left">
        <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
          <ScrollText className="h-5 w-5 text-fireball-500" /> Chính sách học phí theo cơ sở
        </span>
        {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>

      {open && (
        <div className="space-y-4 border-t border-slate-100 p-5">
          {facilityNames.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có cơ sở nào trong phạm vi của bạn.</p>
          ) : (
            <>
              <select value={selected} onChange={(e) => setSelected(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500">
                {facilityNames.map((f) => <option key={f} value={f}>{f}{policies.some((p) => p.facilityName === f) ? ' ●' : ''}</option>)}
              </select>
              {selected && (
                <FeePolicyInline
                  facilityName={selected}
                  policy={policy}
                  classOptions={classOptions}
                  isAdmin={isAdmin}
                  onSaved={onSaved}
                  onRemoved={onRemoved}
                />
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
