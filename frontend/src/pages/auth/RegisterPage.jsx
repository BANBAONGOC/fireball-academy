import React, { useCallback, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CircleCheck, Lock, MapPin, Phone, Shirt, User } from 'lucide-react';
import authApi from '../../api/authApi';
import { useAuth } from '../../context/AuthContext.jsx';
import { homePathFor } from '../../utils/roles';
import { getErrorMessage } from '../../utils/errors';
import AuthLayout, { AuthField, AuthSubmit } from './AuthLayout.jsx';

const EMPTY = { fullName: '', phone: '', childName: '', childFacility: '', password: '', confirm: '' };

function validate(f, facilities) {
  const e = {};
  if (!f.fullName.trim()) e.fullName = 'Vui lòng nhập họ tên';
  if (!/^0\d{9}$/.test(f.phone)) e.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0';
  if (!f.childName.trim()) e.childName = 'Vui lòng nhập họ tên con';
  if (facilities.length > 0 && !f.childFacility) e.childFacility = 'Vui lòng chọn sân';
  if (f.password.length < 6) e.password = 'Mật khẩu tối thiểu 6 ký tự';
  if (f.confirm !== f.password) e.confirm = 'Mật khẩu nhập lại chưa khớp';
  return e;
}

/** Phụ huynh tự đăng ký; Admin duyệt ở trang Tài khoản thì mới đăng nhập được. */
export default function RegisterPage() {
  const { user, checking } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [facilities, setFacilities] = useState([]);
  const onInfo = useCallback((d) => setFacilities((d.facilities || []).map((f) => f.name)), []);
  const [done, setDone] = useState(false);

  if (user && !checking) return <Navigate to={homePathFor(user.role)} replace />;

  const field = (name) => ({
    name,
    value: form[name],
    error: errors[name],
    onChange: (e) => {
      const value = name === 'phone' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value;
      setForm((f) => ({ ...f, [name]: value }));
      setErrors((x) => ({ ...x, [name]: undefined }));
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate(form, facilities);
    setErrors(found);
    setError('');
    const first = Object.keys(EMPTY).find((k) => found[k]);
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    setLoading(true);
    try {
      await authApi.register({ fullName: form.fullName.trim(), phone: form.phone, childName: form.childName.trim(), childFacility: form.childFacility, password: form.password });
      setDone(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Đăng ký thất bại'));
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <AuthLayout title="Đã gửi đăng ký" intro="Trung tâm sẽ kiểm tra và duyệt tài khoản của bạn.">
        <div className="au-done" role="status">
          <CircleCheck aria-hidden="true" />
          <p>Sau khi được duyệt, bạn đăng nhập bằng số điện thoại <b>{form.phone}</b> và mật khẩu vừa tạo.</p>
        </div>
        <Link to="/" className="au-submit">Về trang chủ</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout wide onInfo={onInfo} title="Đăng ký tài khoản" intro="Dành cho phụ huynh. Huấn luyện viên và quản lý được trung tâm cấp tài khoản.">
      <form onSubmit={handleSubmit} noValidate>
        {error && <p className="au-alert" role="alert">{error}</p>}
        <div className="au-pair">
          <AuthField label="Họ tên phụ huynh" icon={User} autoComplete="name" maxLength={100} autoFocus {...field('fullName')} />
          <AuthField label="Số điện thoại" hint="Để đăng nhập" icon={Phone} type="tel" inputMode="numeric" autoComplete="username" {...field('phone')} />
        </div>
        <div className="au-pair">
          <AuthField label="Họ tên con đang học" icon={Shirt} autoComplete="off" maxLength={200} {...field('childName')} />
          <AuthField label="Sân đang tập" icon={MapPin} options={facilities} placeholder="Chọn sân" {...field('childFacility')} />
        </div>
        <div className="au-pair">
          <AuthField label="Mật khẩu" icon={Lock} type="password" autoComplete="new-password" maxLength={50} {...field('password')} />
          <AuthField label="Nhập lại mật khẩu" icon={Lock} type="password" autoComplete="new-password" maxLength={50} {...field('confirm')} />
        </div>
        <AuthSubmit loading={loading} loadingText="Đang gửi...">Đăng ký</AuthSubmit>
      </form>
      <p className="au-switch">Đã có tài khoản? <Link to="/login" replace>Đăng nhập</Link></p>
    </AuthLayout>
  );
}
