import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  Briefcase,
  CalendarCheck,
  CalendarClock,
  Package,
  CalendarX,
  Shirt,
  Wallet,
  UserCog,
  MessageSquareWarning,
  Star,
  Settings,
  Receipt,
  Banknote,
  Flame,
  Globe,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLES, STAFF_ROLES, MANAGER_UP } from '../utils/roles';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard, roles: STAFF_ROLES },
  { to: '/', label: 'Sửa trang chủ', icon: Globe, roles: [ROLES.ADMIN] },
  { to: '/students', label: 'Học viên', icon: Users, roles: STAFF_ROLES },
  { to: '/facilities', label: 'Cơ sở tập luyện', icon: Building2, roles: STAFF_ROLES },
  { to: '/schedule', label: 'Lịch làm việc', icon: CalendarClock, roles: STAFF_ROLES },
  { to: '/equipment', label: 'Đồ tập', icon: Package, roles: STAFF_ROLES },
  { to: '/uniforms', label: 'Đồng phục', icon: Shirt, roles: MANAGER_UP },
  { to: '/leave', label: 'Nghỉ phép', icon: CalendarX, roles: STAFF_ROLES },
  { to: '/attendance', label: 'Điểm danh', icon: CalendarCheck, roles: MANAGER_UP },
  { to: '/staff', label: 'Nhân sự', icon: Briefcase, roles: MANAGER_UP },
  { to: '/payments', label: 'Học phí', icon: Wallet, roles: MANAGER_UP },
  { to: '/finance', label: 'Thu chi', icon: Receipt, roles: [ROLES.ADMIN] },
  { to: '/payroll', label: 'Lương nhân viên', icon: Banknote, roles: [ROLES.ADMIN] },
  { to: '/feedback', label: 'Phản ánh', icon: MessageSquareWarning, roles: MANAGER_UP },
  { to: '/reviews', label: 'Đánh giá', icon: Star, roles: [ROLES.ADMIN] },
  { to: '/users', label: 'Tài khoản', icon: UserCog, roles: [ROLES.ADMIN] },
  { to: '/settings', label: 'Thông tin trung tâm', icon: Settings, roles: [ROLES.ADMIN] },
];

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const items = NAV_ITEMS.filter((i) => user && i.roles.includes(user.role));

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-300 transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-fireball-500">
              <Flame className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-base font-bold leading-tight text-white">Fireball</p>
              <p className="text-xs leading-tight text-slate-400">Football Academy</p>
            </div>
          </div>
          <button className="text-slate-400 hover:text-white lg:hidden" onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-fireball-500 text-white' : 'hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-4 text-xs text-slate-500">© 2026 Fireball Academy</div>
      </aside>
    </>
  );
}
