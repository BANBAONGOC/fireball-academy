import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Flame, Home, MessageSquarePlus, Star, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { initialsOf } from './Header.jsx';

const TABS = [
  { to: '/parent', label: 'Trang trung tâm', icon: Home, end: true },
  { to: '/parent/feedback', label: 'Gửi phản ánh', icon: MessageSquarePlus },
  { to: '/parent/reviews', label: 'Đánh giá HLV & Quản lý', icon: Star },
];

export default function ParentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-orange-50/40">
      <header className="bg-gradient-to-r from-fireball-600 to-orange-500 text-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <p className="font-bold leading-tight">Fireball Academy</p>
              <p className="text-xs leading-tight text-orange-100">Cổng thông tin phụ huynh</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight">{user?.fullName}</p>
              <p className="text-xs leading-tight text-orange-100">Phụ huynh</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-sm font-semibold text-fireball-600">
              {initialsOf(user?.fullName)}
            </div>
            <button
              onClick={() => { logout(); navigate('/login', { replace: true }); }}
              className="rounded-lg p-2 text-orange-100 hover:bg-white/10 hover:text-white"
              title="Đăng xuất"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2 rounded-t-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-orange-50 text-fireball-700' : 'text-orange-50 hover:bg-white/10'
                }`
              }
            >
              <Icon className="h-4 w-4" /> {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
