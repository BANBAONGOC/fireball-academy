import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { homePathFor } from '../../utils/roles';

export default function UnauthorizedPage() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <ShieldX className="h-14 w-14 text-fireball-500" />
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Không có quyền truy cập</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500">Tài khoản của bạn không được phép xem trang này. Nếu cần quyền, hãy liên hệ quản trị viên.</p>
      <Link to={user ? homePathFor(user.role) : '/login'} className="mt-6 rounded-lg bg-fireball-500 px-4 py-2 text-sm font-medium text-white hover:bg-fireball-600">
        Về trang chính
      </Link>
    </div>
  );
}
