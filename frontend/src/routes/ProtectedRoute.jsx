import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Chặn trang theo vai trò.
 * <ProtectedRoute roles={['ADMIN']}>...</ProtectedRoute> hoặc dùng làm route cha (render <Outlet/>).
 */
export default function ProtectedRoute({ roles, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();

  if (checking) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Đang kiểm tra đăng nhập...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }
  return children ?? <Outlet />;
}
