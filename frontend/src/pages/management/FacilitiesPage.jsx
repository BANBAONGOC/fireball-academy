import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, MapPin, Clock, Phone, User, LayoutGrid, Building2, Wrench, ExternalLink, Users, Wallet, FileWarning } from 'lucide-react';
import studentApi from '../../api/studentApi';
import { useScope, scopeAllows } from '../../api/authApi';
import facilityApi, { FACILITY_STATUS, summarizeWeeklyPitches } from '../../api/facilityApi';
import feePolicyApi, { isCoursePolicy, packageFee, policyPackages } from '../../api/feePolicyApi';
import { useClassOptions } from '../../api/settingsApi';
import { formatCurrency } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext.jsx';
import { MANAGER_UP, ROLES } from '../../utils/roles';
import { getErrorMessage } from '../../utils/errors';
import FacilityFormModal from '../../components/facilities/FacilityFormModal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';

function Stat({ icon: Icon, label, value, cls }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className={`rounded-lg p-2.5 ${cls}`}><Icon className="h-5 w-5" /></div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-xl font-bold text-slate-900">{value}</p>
      </div>
    </div>
  );
}

/** Dòng tóm tắt học phí hiển thị trên thẻ cơ sở */
function feeLine(policy) {
  if (!policy) return 'Học phí: dùng mức chung của trung tâm';
  if (isCoursePolicy(policy)) {
    const packs = policyPackages(policy).filter((pk) => packageFee(pk) > 0);
    return packs.length
      ? `Học phí theo khóa: ${packs.map((pk) => `${pk.name} (${pk.sessions} buổi) ${formatCurrency(packageFee(pk))}`).join(' · ')}`
      : 'Học phí theo khóa: chưa nhập mức phí';
  }
  const fees = (policy.classFees || []).map((c) => c.fee).filter((x) => x > 0);
  const range = fees.length
    ? (Math.min(...fees) === Math.max(...fees) ? formatCurrency(fees[0]) : `${formatCurrency(Math.min(...fees))} – ${formatCurrency(Math.max(...fees))}`)
    : 'chưa nhập mức phí';
  return `Học phí theo tháng: ${range}`;
}

/** Trạng thái hợp đồng thuê sân (chỉ khi đã nhập ngày hết hạn) */
function contractAlert(f) {
  if (!f.contractEnd) return null;
  const days = Math.ceil((new Date(`${f.contractEnd}T00:00:00`) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (days < 0) return { text: 'Hợp đồng thuê sân đã hết hạn', cls: 'bg-red-50 text-red-700' };
  if (days <= 60) return { text: `Hợp đồng thuê sân còn ${days} ngày`, cls: 'bg-amber-50 text-amber-700' };
  return null;
}

export default function FacilitiesPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole(MANAGER_UP);
  const isAdmin = hasRole([ROLES.ADMIN]);
  const classOptions = useClassOptions();
  const [policies, setPolicies] = useState([]);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [statusTab, setStatusTab] = useState('ACTIVE');
  const [studentCount, setStudentCount] = useState({});

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await facilityApi.list());
      if (canEdit) feePolicyApi.list().then(setPolicies).catch(() => {});
      studentApi.getAll().then((list) => {
        const c = {};
        list.filter((s) => s.status === 'ACTIVE').forEach((s) => { if (s.facilityName) c[s.facilityName] = (c[s.facilityName] || 0) + 1; });
        setStudentCount(c);
      }).catch(() => {});
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được danh sách cơ sở'));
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

  // HLV / Quản lý chỉ thấy các cơ sở được phân; Admin thấy tất cả
  const scope = useScope();
  const visible = useMemo(() => items.filter((i) => scopeAllows(scope, i.name)), [items, scope]);

  const counts = useMemo(() => {
    const c = { '': visible.length };
    visible.forEach((i) => { c[i.status] = (c[i.status] || 0) + 1; });
    return c;
  }, [visible]);

  const activePitches = visible.filter((i) => i.status === 'ACTIVE').reduce((s, i) => s + (i.pitchCount || 0), 0);
  const shown = statusTab ? visible.filter((i) => i.status === statusTab) : visible;

  const handleSubmit = async (payload, images = []) => {
    setSaving(true);
    try {
      if (editing) {
        await facilityApi.update(editing.id, payload);
        setToast('Đã cập nhật cơ sở');
      } else {
        const created = await facilityApi.create(payload);
        // Ảnh hợp đồng chọn trước khi tạo: tải lên sau khi đã có id
        let failed = 0;
        for (const img of images) {
          try { await facilityApi.uploadContractFile(created.id, img); } catch { failed += 1; }
        }
        setToast(failed ? `Đã thêm cơ sở, nhưng ${failed} ảnh hợp đồng tải lên lỗi – hãy mở lại cơ sở để thêm ảnh` : 'Đã thêm cơ sở mới');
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
      await facilityApi.remove(deleting.id);
      setToast(`Đã xóa ${deleting.name}`);
      setDeleting(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setRemoving(false);
    }
  };

  const tabs = [
    { key: 'ACTIVE', label: 'Đang hoạt động' },
    { key: 'MAINTENANCE', label: 'Đang bảo trì' },
    { key: 'CLOSED', label: 'Ngừng hoạt động' },
    { key: '', label: 'Tất cả' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Cơ sở tập luyện</h1>
          <p className="mt-1 text-sm text-slate-500">Các địa điểm tập luyện của trung tâm</p>
        </div>
        {canEdit && (
          <button
            onClick={() => { setEditing(null); setFormOpen(true); }}
            className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600"
          >
            <Plus className="h-4 w-4" /> Thêm cơ sở
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat icon={Building2} label="Cơ sở đang hoạt động" value={counts.ACTIVE || 0} cls="bg-emerald-50 text-emerald-600" />
        <Stat icon={LayoutGrid} label="Tổng số sân đang hoạt động" value={activePitches} cls="bg-orange-50 text-orange-600" />
        <Stat icon={Wrench} label="Đang bảo trì" value={counts.MAINTENANCE || 0} cls="bg-amber-50 text-amber-600" />
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 sm:inline-flex">
        {tabs.map((t) => (
          <button
            key={t.key || 'all'}
            onClick={() => setStatusTab(t.key)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${statusTab === t.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {t.label} <span className="text-xs text-slate-400">({counts[t.key] || 0})</span>
          </button>
        ))}
      </div>

      {loading || !scope ? (
        <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
      ) : error ? (
        <div className="rounded-xl bg-red-50 py-10 text-center text-sm text-red-700">
          {error} <button onClick={load} className="ml-2 font-medium underline">Thử lại</button>
        </div>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <Building2 className="h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm text-slate-500">
            {visible.length === 0 ? (scope?.all ? (canEdit ? 'Chưa có cơ sở nào. Bấm "Thêm cơ sở" để bắt đầu.' : 'Chưa có cơ sở nào.') : 'Bạn chưa được phân cơ sở nào. Liên hệ Admin để được phân cơ sở làm việc.') : 'Không có cơ sở ở trạng thái này.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {shown.map((f) => {
            const st = FACILITY_STATUS[f.status] || FACILITY_STATUS.ACTIVE;
            return (
              <article key={f.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {f.displayOrder != null && <span className="mr-2 text-slate-400">{f.displayOrder}.</span>}
                      {f.name}
                    </h2>
                    <span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}>{st.label}</span>
                  </div>
                  {canEdit && (
                    <div className="flex gap-1">
                      <button onClick={() => { setEditing(f); setFormOpen(true); }} className="rounded-lg p-2 text-slate-500 hover:bg-orange-50 hover:text-fireball-600" title="Sửa">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setDeleting(f)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <ul className="mt-4 space-y-2 text-sm text-slate-700">
                  <li className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-fireball-500" />
                    <span className={f.address ? '' : 'italic text-slate-400'}>
                      {f.address || 'Chưa cập nhật địa chỉ'}
                      {f.address && <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.address)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-2 inline-flex items-center gap-0.5 text-xs font-medium text-fireball-600 hover:text-fireball-700"
                      >
                        Bản đồ <ExternalLink className="h-3 w-3" />
                      </a>}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <LayoutGrid className="h-4 w-4 shrink-0 text-fireball-500" />
                    {f.pitchCount} sân{f.pitchType ? ` · ${f.pitchType}` : ''}
                  </li>
                  {summarizeWeeklyPitches(f.weeklyPitches) && (
                    <li className="flex items-center gap-2 text-slate-600">
                      <LayoutGrid className="h-4 w-4 shrink-0 text-transparent" />
                      <span><span className="text-slate-500">Thuê sân:</span> {summarizeWeeklyPitches(f.weeklyPitches)}</span>
                    </li>
                  )}
                  {f.openingHours && (
                    <li className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0 text-fireball-500" /> {f.openingHours}</li>
                  )}
                  {(f.contactName || f.contactPhone) && (
                    <li className="flex items-center gap-2">
                      <User className="h-4 w-4 shrink-0 text-fireball-500" />
                      <span className="text-slate-500">Quản lý sân:</span> {f.contactName}
                      {f.contactPhone && (
                        <a href={`tel:${f.contactPhone}`} className="inline-flex items-center gap-1 text-slate-500 hover:text-fireball-600">
                          <Phone className="h-3.5 w-3.5" /> {f.contactPhone}
                        </a>
                      )}
                    </li>
                  )}
                </ul>
                {canEdit && (
                  <p className="mt-3 flex items-center gap-2 text-sm text-slate-700">
                    <Wallet className="h-4 w-4 shrink-0 text-fireball-500" />
                    {feeLine(policies.find((p) => p.facilityName === f.name))}
                  </p>
                )}
                {isAdmin && contractAlert(f) && (
                  <p className={`mt-2 inline-flex items-center gap-2 self-start rounded-lg px-3 py-1.5 text-xs font-medium ${contractAlert(f).cls}`}>
                    <FileWarning className="h-4 w-4" /> {contractAlert(f).text}
                  </p>
                )}
                {f.note && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{f.note}</p>}
                <Link
                  to={`/students?facility=${encodeURIComponent(f.name)}`}
                  className="mt-4 inline-flex items-center gap-2 self-start rounded-lg bg-orange-50 px-3 py-1.5 text-sm font-medium text-fireball-700 hover:bg-orange-100"
                >
                  <Users className="h-4 w-4" /> {studentCount[f.name] || 0} học viên đang học – Xem danh sách
                </Link>
              </article>
            );
          })}
        </div>
      )}

      <FacilityFormModal
        open={formOpen}
        initial={editing}
        saving={saving}
        onSubmit={handleSubmit}
        onClose={() => setFormOpen(false)}
        isAdmin={isAdmin}
        policy={editing ? policies.find((p) => p.facilityName === editing.name) || null : null}
        classOptions={classOptions}
        onPolicySaved={(saved) => setPolicies((list) => [...list.filter((p) => p.facilityName !== saved.facilityName), saved])}
        onPolicyRemoved={(name) => setPolicies((list) => list.filter((p) => p.facilityName !== name))}
        onContractFilesChanged={load}
      />

      <ConfirmDialog
        open={!!deleting}
        title="Xóa cơ sở?"
        message={deleting ? `Xóa "${deleting.name}"? Nếu cơ sở chỉ tạm đóng, hãy đổi trạng thái thay vì xóa.` : ''}
        confirmText="Xóa"
        loading={removing}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />

      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
