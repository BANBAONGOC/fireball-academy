import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Package, AlertTriangle, CheckCircle2, Search, Eye, ListPlus } from 'lucide-react';
import equipmentApi, { EQUIPMENT_CATEGORY, EQUIPMENT_ITEMS, itemOrder } from '../../api/equipmentApi';
import { useFacilityNames } from '../../api/facilityApi';
import { useScope, scopeAllows } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext.jsx';
import { MANAGER_UP } from '../../utils/roles';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/formatters';
import EquipmentFormModal from '../../components/equipment/EquipmentFormModal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';

function conditionOf(item) {
  if (item.quantity === 0) return { label: 'Chưa có / Hết', cls: 'bg-slate-100 text-slate-600' };
  if (item.damagedQuantity === 0) return { label: 'Tốt', cls: 'bg-emerald-50 text-emerald-700' };
  if (item.damagedQuantity >= item.quantity / 2) return { label: 'Cần thay', cls: 'bg-red-50 text-red-700' };
  return { label: 'Có hỏng', cls: 'bg-amber-50 text-amber-700' };
}

export default function EquipmentPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole(MANAGER_UP); // HLV chỉ xem
  const allFacilityNames = useFacilityNames();
  // HLV / Quản lý chỉ thấy đồ tập của các sân được phân; Admin thấy tất cả
  const scope = useScope();
  const facilityNames = useMemo(() => allFacilityNames.filter((n) => scopeAllows(scope, n)), [allFacilityNames, scope]);

  const [rawItems, setItems] = useState([]);
  const items = useMemo(() => rawItems.filter((i) => scopeAllows(scope, i.field)), [rawItems, scope]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [fieldTab, setFieldTab] = useState('');
  const [keyword, setKeyword] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await equipmentApi.list();
      list.sort((a, b) => a.field.localeCompare(b.field, 'vi') || itemOrder(a.name) - itemOrder(b.name) || a.name.localeCompare(b.name, 'vi'));
      setItems(list);
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được danh sách đồ tập'));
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

  // Danh sách sân = sân mặc định + sân có trong dữ liệu
  const fields = useMemo(() => {
    const set = new Set(facilityNames);
    items.forEach((i) => set.add(i.field));
    return [...set];
  }, [items, facilityNames]);

  const statsByField = useMemo(() => {
    const m = {};
    items.forEach((i) => {
      const s = (m[i.field] = m[i.field] || { types: 0, total: 0, damaged: 0 });
      s.types += 1;
      s.total += i.quantity;
      s.damaged += i.damagedQuantity;
    });
    return m;
  }, [items]);

  // Tên đồ tập đã có theo từng sân
  const takenNames = useMemo(() => {
    const m = {};
    items.forEach((i) => { (m[i.field] = m[i.field] || []).push(i.name); });
    return m;
  }, [items]);

  // Các loại trong danh mục chuẩn còn thiếu ở sân đang chọn (hoặc mọi sân)
  const missing = useMemo(() => {
    const targets = fieldTab ? [fieldTab] : fields;
    const out = [];
    targets.forEach((f) => {
      const have = new Set(takenNames[f] || []);
      EQUIPMENT_ITEMS.forEach((it) => { if (!have.has(it.name)) out.push({ field: f, ...it }); });
    });
    return out;
  }, [fieldTab, fields, takenNames]);

  const seedMissing = async () => {
    setSeeding(true);
    let ok = 0;
    let fail = 0;
    for (const m of missing) {
      try {
        await equipmentApi.create({ field: m.field, name: m.name, category: m.category, unit: m.unit, quantity: 0, damagedQuantity: 0, note: '' });
        ok += 1;
      } catch (e) {
        fail += 1;
      }
    }
    setSeeding(false);
    setToast(fail ? `Đã thêm ${ok} loại, ${fail} loại bị lỗi` : `Đã thêm ${ok} loại đồ tập – hãy nhập số lượng`);
    await load();
  };

  const shown = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return items.filter(
      (i) => (!fieldTab || i.field === fieldTab) && (!kw || i.name.toLowerCase().includes(kw) || i.note?.toLowerCase().includes(kw))
    );
  }, [items, fieldTab, keyword]);

  const handleSubmit = async (payload) => {
    setSaving(true);
    try {
      if (editing) {
        await equipmentApi.update(editing.id, payload);
        setToast('Đã cập nhật đồ tập');
      } else {
        await equipmentApi.create(payload);
        setToast('Đã thêm đồ tập');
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
      await equipmentApi.remove(deleting.id);
      setToast(`Đã xóa ${deleting.name}`);
      setDeleting(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Đồ tập theo sân</h1>
          <p className="mt-1 text-sm text-slate-500">Số lượng và tình trạng dụng cụ tập luyện tại từng sân</p>
        </div>
        {canEdit ? (
          <div className="flex flex-wrap gap-2">
            {missing.length > 0 && (
              <button
                onClick={seedMissing}
                disabled={seeding}
                className="inline-flex items-center gap-2 rounded-lg border border-fireball-500 bg-white px-4 py-2 text-sm font-medium text-fireball-600 hover:bg-orange-50 disabled:opacity-60"
                title={`Thêm các loại còn thiếu với số lượng 0`}
              >
                <ListPlus className="h-4 w-4" />
                {seeding ? 'Đang thêm...' : `Tạo đủ danh mục ${fieldTab ? `cho ${fieldTab}` : 'cho mọi sân'} (${missing.length})`}
              </button>
            )}
            <button
              onClick={() => { setEditing(null); setFormOpen(true); }}
              className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600"
            >
              <Plus className="h-4 w-4" /> Thêm đồ tập
            </button>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            <Eye className="h-3.5 w-3.5" /> Chế độ xem – báo Quản lý nếu cần cập nhật
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {fields.map((f) => {
          const s = statsByField[f] || { types: 0, total: 0, damaged: 0 };
          const active = fieldTab === f;
          return (
            <button
              key={f}
              onClick={() => setFieldTab(active ? '' : f)}
              className={`rounded-xl border bg-white p-4 text-left transition ${active ? 'border-fireball-500 ring-2 ring-orange-100' : 'border-slate-200 hover:border-slate-300'}`}
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-800">{f}</p>
                <Package className="h-5 w-5 text-fireball-500" />
              </div>
              <p className="mt-2 text-sm text-slate-600">{s.types} loại · {s.total} món</p>
              {s.damaged > 0 ? (
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-red-600"><AlertTriangle className="h-3.5 w-3.5" /> {s.damaged} món hỏng</p>
              ) : (
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-600"><CheckCircle2 className="h-3.5 w-3.5" /> Không có đồ hỏng</p>
              )}
            </button>
          );
        })}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {['', ...fields].map((f) => (
              <button
                key={f || 'all'}
                onClick={() => setFieldTab(f)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${fieldTab === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {f || 'Tất cả sân'}
              </button>
            ))}
          </div>
          <div className="relative ml-auto min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm đồ tập..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-fireball-500"
            />
          </div>
        </div>

        {loading || !scope ? (
          <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
        ) : error ? (
          <div className="py-16 text-center text-sm text-red-600">
            {error} <button onClick={load} className="ml-2 font-medium underline">Thử lại</button>
          </div>
        ) : shown.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            {items.length === 0 ? (canEdit ? 'Chưa có đồ tập nào. Bấm "Tạo đủ danh mục" để thêm 14 loại đồ tập cho các sân.' : 'Chưa có đồ tập nào.') : 'Không có đồ tập phù hợp.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Đồ tập</th>
                  <th className="px-4 py-3 font-medium">Sân</th>
                  <th className="px-4 py-3 text-right font-medium">Tổng</th>
                  <th className="px-4 py-3 text-right font-medium">Hỏng</th>
                  <th className="px-4 py-3 text-right font-medium">Dùng được</th>
                  <th className="px-4 py-3 font-medium">Tình trạng</th>
                  <th className="px-4 py-3 font-medium">Cập nhật</th>
                  {canEdit && <th className="px-4 py-3 text-right font-medium">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((i) => {
                  const c = conditionOf(i);
                  return (
                    <tr key={i.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{i.name}</p>
                        <p className="text-xs text-slate-500">{EQUIPMENT_CATEGORY[i.category] || 'Khác'}</p>
                        {i.note && <p className="mt-0.5 text-xs italic text-slate-500">{i.note}</p>}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{i.field}</td>
                      <td className="px-4 py-3 text-right text-slate-800">{i.quantity} {i.unit}</td>
                      <td className={`px-4 py-3 text-right ${i.damagedQuantity > 0 ? 'font-medium text-red-600' : 'text-slate-400'}`}>{i.damagedQuantity}</td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">{i.quantity - i.damagedQuantity}</td>
                      <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${c.cls}`}>{c.label}</span></td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDate(i.updatedAt)}
                        {i.updatedBy && <span className="block">{i.updatedBy}</span>}
                      </td>
                      {canEdit && (
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            <button onClick={() => { setEditing(i); setFormOpen(true); }} className="rounded-lg p-2 text-slate-500 hover:bg-orange-50 hover:text-fireball-600" title="Sửa">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button onClick={() => setDeleting(i)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa">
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
      </section>

      <EquipmentFormModal
        open={formOpen}
        initial={editing}
        defaultField={fieldTab}
        takenNames={takenNames}
        saving={saving}
        onSubmit={handleSubmit}
        onClose={() => setFormOpen(false)}
      />

      <ConfirmDialog
        open={!!deleting}
        title="Xóa đồ tập?"
        message={deleting ? `Xóa "${deleting.name}" khỏi ${deleting.field}?` : ''}
        confirmText="Xóa"
        loading={removing}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />

      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
