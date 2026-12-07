import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Search, Pencil, Trash2, Lock, Unlock } from 'lucide-react';
import userApi from '../../api/userApi';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES, ROLE_LABEL, ROLE_BADGE } from '../../utils/roles';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/formatters';
import { initialsOf } from '../../layouts/Header.jsx';
import UserFormModal from '../../components/users/UserFormModal.jsx';
import { useFacilityNames } from '../../api/facilityApi';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';

export default function UsersManagementPage() {
  const { user: me } = useAuth();
  const isAdmin = me.role === ROLES.ADMIN;
  const facilityNames = useFacilityNames();

  // Admin gán được mọi vai trò; Quản lý chỉ gán HLV và Phụ huynh
  const roleOptions = useMemo(
    () => (isAdmin ? [ROLES.ADMIN, ROLES.MANAGER, ROLES.COACH, ROLES.PARENT] : [ROLES.COACH, ROLES.PARENT]),
    [isAdmin]
  );

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [roleTab, setRoleTab] = useState('');
  const [keyword, setKeyword] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setUsers(await userApi.list());
    } catch (e) {
      setError(getErrorMessage(e, 'Không tải được danh sách tài khoản'));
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

  const counts = useMemo(() => {
    const c = { '': users.length, PENDING: users.filter((u) => u.pendingApproval).length };
    users.forEach((u) => { c[u.role] = (c[u.role] || 0) + 1; });
    return c;
  }, [users]);

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return users.filter(
      (u) =>
        (!roleTab || (roleTab === 'PENDING' ? u.pendingApproval : u.role === roleTab)) &&
        (!kw || u.fullName?.toLowerCase().includes(kw) || u.username.includes(kw) || u.phone?.includes(kw))
    );
  }, [users, roleTab, keyword]);

  const handleSubmit = async (payload) => {
    setSaving(true);
    try {
      if (editing) {
        await userApi.update(editing.id, payload);
        setToast('Đã cập nhật tài khoản');
      } else {
        await userApi.create(payload);
        setToast('Đã tạo tài khoản mới');
      }
      setFormOpen(false);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e, 'Lưu thất bại'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u) => {
    try {
      await userApi.update(u.id, { active: !u.active });
      setToast(u.active ? `Đã khóa tài khoản ${u.username}` : `${u.pendingApproval ? 'Đã duyệt' : 'Đã mở khóa'} tài khoản ${u.username}`);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    }
  };

  const handleDelete = async () => {
    setRemoving(true);
    try {
      await userApi.remove(deleting.id);
      setToast(`Đã xóa tài khoản ${deleting.username}`);
      setDeleting(null);
      await load();
    } catch (e) {
      setToast(getErrorMessage(e));
    } finally {
      setRemoving(false);
    }
  };

  const tabs = [{ key: '', label: 'Tất cả' }, ...roleOptions.map((r) => ({ key: r, label: ROLE_LABEL[r] })), { key: 'PENDING', label: 'Chờ duyệt' }];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý tài khoản</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin ? 'Tạo và phân quyền cho mọi tài khoản trong hệ thống' : 'Bạn được quản lý tài khoản Huấn luyện viên và Phụ huynh'}
          </p>
        </div>
        <button
          onClick={() => { setEditing(null); setFormOpen(true); }}
          className="inline-flex items-center gap-2 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600"
        >
          <Plus className="h-4 w-4" /> Tạo tài khoản
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setRoleTab(t.key)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${roleTab === t.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {t.label} <span className="text-xs text-slate-400">({counts[t.key] || 0})</span>
              </button>
            ))}
          </div>
          <div className="relative ml-auto min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm tên, tên đăng nhập, SĐT..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-fireball-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
        ) : error ? (
          <div className="py-16 text-center text-sm text-red-600">
            {error} <button onClick={load} className="ml-2 font-medium underline">Thử lại</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">Không có tài khoản phù hợp.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Người dùng</th>
                  <th className="px-4 py-3 font-medium">Tên đăng nhập</th>
                  <th className="px-4 py-3 font-medium">Vai trò</th>
                  <th className="px-4 py-3 font-medium">Số điện thoại</th>
                  <th className="px-4 py-3 font-medium">Ngày tạo</th>
                  <th className="px-4 py-3 font-medium">Trạng thái</th>
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((u) => {
                  const isSelf = u.id === me.id;
                  const manageable = isAdmin || roleOptions.includes(u.role);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fireball-50 text-xs font-semibold text-fireball-600">
                            {initialsOf(u.fullName)}
                          </div>
                          <span className="font-medium text-slate-800">
                            {u.fullName} {isSelf && <span className="text-xs font-normal text-slate-400">(bạn)</span>}
                            {u.childName && <span className="block text-xs font-normal text-slate-500">Phụ huynh của {u.childName}{u.childFacility && `, tập tại ${u.childFacility}`}</span>}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{u.username}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${ROLE_BADGE[u.role]}`}>{ROLE_LABEL[u.role]}</span>
                        {u.role === 'MANAGER' && (
                          <span className={`mt-1 block max-w-[220px] text-xs ${u.facilities?.length ? 'text-slate-500' : 'text-amber-600'}`}>
                            {u.facilities?.length ? u.facilities.join(', ') : 'Chưa giao cơ sở'}
                          </span>
                        )}
                        {u.role === 'COACH' && u.facilities?.length > 0 && (
                          <span className="mt-1 block max-w-[220px] text-xs text-slate-500">{u.facilities.join(', ')}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{u.phone || '—'}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(u.createdAt)}</td>
                      <td className="px-4 py-3">
                        {u.pendingApproval ? (
                          <span className="whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">Chờ duyệt</span>
                        ) : u.active ? (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Hoạt động</span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">Đã khóa</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {manageable && (
                          <div className="flex justify-end gap-1">
                            <button onClick={() => { setEditing(u); setFormOpen(true); }} className="rounded-lg p-2 text-slate-500 hover:bg-orange-50 hover:text-fireball-600" title="Sửa">
                              <Pencil className="h-4 w-4" />
                            </button>
                            {u.pendingApproval && (
                              <button onClick={() => toggleActive(u)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">
                                <Check className="h-4 w-4" /> Duyệt
                              </button>
                            )}
                            {!isSelf && !u.pendingApproval && (
                              <button onClick={() => toggleActive(u)} className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-600" title={u.active ? 'Khóa' : 'Mở khóa'}>
                                {u.active ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                              </button>
                            )}
                            {isAdmin && !isSelf && (
                              <button onClick={() => setDeleting(u)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <UserFormModal
        open={formOpen}
        initial={editing}
        roleOptions={roleOptions}
        isSelf={editing?.id === me.id}
        canAssignFacilities={isAdmin}
        facilityNames={facilityNames}
        saving={saving}
        onSubmit={handleSubmit}
        onClose={() => setFormOpen(false)}
      />

      <ConfirmDialog
        open={!!deleting}
        title="Xóa tài khoản?"
        message={deleting ? `Xóa vĩnh viễn tài khoản "${deleting.username}" (${deleting.fullName})? Nếu chỉ muốn tạm ngưng, hãy dùng nút Khóa.` : ''}
        confirmText="Xóa"
        loading={removing}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />

      {toast && <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}
