import { useEffect, useState } from 'react';
import axiosClient from './axiosClient';

const authApi = {
  login: async (username, password) => (await axiosClient.post('/auth/login', { username, password })).data,
  /** Phụ huynh tự đăng ký: { fullName, phone, childName, password } – chờ Admin duyệt */
  register: async (payload) => (await axiosClient.post('/auth/register', payload)).data,
  me: async () => (await axiosClient.get('/auth/me')).data,
  scope: async () => (await axiosClient.get('/auth/scope')).data,
};

/**
 * Phạm vi cơ sở của người đang đăng nhập.
 * { all: true } = Admin xem tất cả; { all: false, facilities: [...] } = chỉ các cơ sở này.
 */
export function useScope() {
  const [scope, setScope] = useState(null);
  useEffect(() => {
    let alive = true;
    authApi.scope().then((s) => { if (alive) setScope(s); }).catch(() => { if (alive) setScope({ all: false, facilities: [] }); });
    return () => { alive = false; };
  }, []);
  return scope;
}

/** Tên các cơ sở trong phạm vi: null = được xem tất cả (Admin). */
export function scopeNames(scope) {
  if (!scope || scope.all) return null;
  return (scope.facilities || []).map((f) => (typeof f === 'string' ? f : f?.name)).filter(Boolean);
}

/** Cơ sở `name` có nằm trong phạm vi của người dùng không? Chưa tải xong phạm vi => không. */
export function scopeAllows(scope, name) {
  if (!scope) return false;
  const names = scopeNames(scope);
  return names === null || names.includes(name);
}

export default authApi;
