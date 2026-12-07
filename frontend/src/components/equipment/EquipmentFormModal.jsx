import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useFacilityNames } from '../../api/facilityApi';
import { EQUIPMENT_CATEGORY, EQUIPMENT_ITEMS } from '../../api/equipmentApi';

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

export default function EquipmentFormModal({ open, initial, defaultField, takenNames = {}, saving, onSubmit, onClose }) {
  const facilityNames = useFacilityNames();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      initial
        ? {
            field: initial.field,
            name: initial.name,
            category: initial.category || 'OTHER',
            quantity: String(initial.quantity ?? 0),
            damagedQuantity: String(initial.damagedQuantity ?? 0),
            unit: initial.unit || '',
            note: initial.note || '',
          }
        : { field: defaultField || facilityNames[0] || '', name: '', category: 'OTHER', quantity: '0', damagedQuantity: '0', unit: '', note: '' }
    );
  }, [open, initial, defaultField]);

  if (!open || !form) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Chọn đồ tập trong danh mục → tự điền loại và đơn vị
  const pickItem = (e) => {
    const item = EQUIPMENT_ITEMS.find((x) => x.name === e.target.value);
    setForm((f) => ({ ...f, name: e.target.value, category: item?.category || f.category, unit: item?.unit || f.unit }));
  };

  // Loại đã có ở sân đang chọn (trừ chính dòng đang sửa) thì không cho chọn lại
  const taken = new Set((takenNames[form.field] || []).filter((n) => n !== initial?.name));
  const nameOptions = EQUIPMENT_ITEMS.map((x) => x.name);
  if (form.name && !nameOptions.includes(form.name)) nameOptions.unshift(form.name);

  const handleSubmit = (e) => {
    e.preventDefault();
    const qty = Number(form.quantity);
    const dmg = Number(form.damagedQuantity);
    const errs = {};
    if (!form.name.trim()) errs.name = 'Vui lòng chọn đồ tập';
    else if (taken.has(form.name)) errs.name = `${form.name} đã có ở ${form.field}, hãy sửa số lượng dòng đó`;
    if (!Number.isInteger(qty) || qty < 0) errs.quantity = 'Số lượng phải là số nguyên ≥ 0';
    if (!Number.isInteger(dmg) || dmg < 0) errs.damagedQuantity = 'Số lượng hỏng phải là số nguyên ≥ 0';
    else if (dmg > qty) errs.damagedQuantity = 'Không được lớn hơn tổng số lượng';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSubmit({
      field: form.field,
      name: form.name.trim(),
      category: form.category,
      quantity: qty,
      damagedQuantity: dmg,
      unit: form.unit.trim(),
      note: form.note.trim(),
    });
  };

  const fieldOptions = !form.field || facilityNames.includes(form.field) ? facilityNames : [form.field, ...facilityNames];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={handleSubmit} className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{initial ? 'Sửa đồ tập' : 'Thêm đồ tập'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          <Field label="Đồ tập *" error={errors.name} full>
            <select className={inputCls(errors.name)} value={form.name} onChange={pickItem}>
              <option value="">— Chọn đồ tập —</option>
              {nameOptions.map((n) => (
                <option key={n} value={n} disabled={taken.has(n)}>
                  {n}{taken.has(n) ? ' (đã có ở sân này)' : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Cơ sở / sân *">
            <select className={inputCls()} value={form.field} onChange={set('field')}>
              {fieldOptions.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Loại">
            <select className={inputCls()} value={form.category} onChange={set('category')}>
              {Object.entries(EQUIPMENT_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Tổng số lượng *" error={errors.quantity}>
            <input type="number" min="0" className={inputCls(errors.quantity)} value={form.quantity} onChange={set('quantity')} />
          </Field>
          <Field label="Số lượng hỏng" error={errors.damagedQuantity}>
            <input type="number" min="0" className={inputCls(errors.damagedQuantity)} value={form.damagedQuantity} onChange={set('damagedQuantity')} />
          </Field>
          <Field label="Đơn vị">
            <input className={inputCls()} value={form.unit} onChange={set('unit')} placeholder="quả, cái, bộ..." maxLength={20} />
          </Field>
          <Field label="Ghi chú" full>
            <textarea rows={2} maxLength={500} className={inputCls()} value={form.note} onChange={set('note')} placeholder="Tình trạng, nơi cất, cần mua thêm..." />
          </Field>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Hủy
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600 disabled:opacity-60">
            {saving ? 'Đang lưu...' : initial ? 'Lưu thay đổi' : 'Thêm đồ tập'}
          </button>
        </div>
      </form>
    </div>
  );
}
