import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Lock, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { homePathFor, ROLES } from '../../utils/roles';
import { getErrorMessage } from '../../utils/errors';
import AuthLayout, { AuthField, AuthSubmit } from './AuthLayout.jsx';

export default function LoginPage() {
  const { user, checking, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user && !checking) return <Navigate to={homePathFor(user.role)} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Vui lòng nhập tên đăng nhập và mật khẩu');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const u = await login(username.trim(), password);
      const from = location.state?.from;
      // Chỉ quay lại trang cũ nếu trang đó thuộc đúng khu vực của vai trò
      const fromOk = from && (u.role === ROLES.PARENT ? from.startsWith('/parent') : !from.startsWith('/parent'));
      navigate(fromOk ? from : homePathFor(u.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Đăng nhập thất bại'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Đăng nhập" intro="Dành cho phụ huynh, huấn luyện viên và quản lý.">
      <form onSubmit={handleSubmit} noValidate>
        {error && <p className="au-alert" role="alert">{error}</p>}
        <AuthField label="Số điện thoại hoặc tên đăng nhập" icon={User} name="username" autoComplete="username" autoCapitalize="none" autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />
        <AuthField label="Mật khẩu" icon={Lock} type="password" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <AuthSubmit loading={loading} loadingText="Đang đăng nhập...">Đăng nhập</AuthSubmit>
      </form>
      <p className="au-switch">Quên mật khẩu? Hãy gọi trung tâm.</p>
      <p className="au-switch">Chưa có tài khoản? <Link to="/register" replace>Đăng ký</Link></p>
    </AuthLayout>
  );
}
