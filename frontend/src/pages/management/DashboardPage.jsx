import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, Building2, Wallet, CalendarCheck, Clock, ChevronRight, AlertTriangle, AlertCircle, Info,
  TrendingUp, TrendingDown, CheckCircle2, UserCog,
} from 'lucide-react';
import dashboardApi from '../../api/dashboardApi';
import StatCard from '../../components/dashboard/StatCard.jsx';
import AttendanceChart from '../../components/dashboard/AttendanceChart.jsx';
import { formatCurrency, formatDate, formatNumber } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/errors';
import { useAuth } from '../../context/AuthContext.jsx';
import { MANAGER_UP } from '../../utils/roles';

const PAYMENT_STATUS = {
  PAID: { label: 'Đã đóng', cls: 'bg-emerald-50 text-emerald-700' },
  PENDING: { label: 'Chưa đóng', cls: 'bg-amber-50 text-amber-700' },
  OVERDUE: { label: 'Quá hạn', cls: 'bg-red-50 text-red-700' },
};

const ALERT_STYLE = {
  warning: { icon: AlertTriangle, cls: 'text-amber-600 bg-amber-50' },
  danger: { icon: AlertCircle, cls: 'text-red-600 bg-red-50' },
  info: { icon: Info, cls: 'text-blue-600 bg-blue-50' },
};

function Panel({ title, action, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="font-semibold text-slate-800">{title}</h2>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function ViewAll({ to }) {
  return (
    <Link to={to} className="flex items-center gap-1 text-sm font-medium text-fireball-600 hover:text-fireball-700">
      Xem tất cả <ChevronRight className="h-4 w-4" />
    </Link>
  );
}

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const canSeeFinance = hasRole(MANAGER_UP);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    dashboardApi.getSummary().then(setSummary).catch((e) => setError(getErrorMessage(e, 'Không tải được số liệu tổng quan')));
  };

  useEffect(load, []);

  if (error) {
    return (
      <div className="rounded-xl bg-red-50 py-10 text-center text-sm text-red-700">
        {error} <button onClick={load} className="ml-2 font-medium underline">Thử lại</button>
      </div>
    );
  }
  if (!summary) return <div className="flex h-64 items-center justify-center text-slate-500">Đang tải dữ liệu...</div>;

  const today = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  const growth = summary.revenueGrowth;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Xin chào, {user?.fullName}</h1>
        <p className="mt-1 text-sm capitalize text-slate-500">{today}</p>
      </div>

      <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${canSeeFinance ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
        <StatCard
          icon={Users}
          label="Học viên đang học"
          value={formatNumber(summary.totalStudents)}
          hint={`+${summary.newStudentsThisMonth} học viên mới tháng này · ${summary.activeClasses} lớp`}
          accent="orange"
        />
        <StatCard
          icon={Building2}
          label="Cơ sở đang hoạt động"
          value={summary.totalFields}
          hint={`${summary.totalCoaches} HLV có lịch dạy`}
          accent="blue"
        />
        {canSeeFinance && (
          <StatCard
            icon={Wallet}
            label="Học phí đã thu tháng này"
            value={formatCurrency(summary.monthlyRevenue)}
            hint={
              growth == null ? (
                `${summary.unpaidCount} khoản chưa thu`
              ) : (
                <span className={`inline-flex items-center gap-1 ${growth >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {growth >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                  {growth >= 0 ? '+' : ''}{growth}% so với tháng trước · {summary.unpaidCount} chưa thu
                </span>
              )
            }
            accent="green"
          />
        )}
        <StatCard
          icon={CalendarCheck}
          label="Tỷ lệ đi học 7 ngày qua"
          value={summary.attendanceRate == null ? '—' : `${summary.attendanceRate}%`}
          hint={summary.attendanceRate == null ? 'Chưa có dữ liệu điểm danh' : 'Tính trên các buổi đã điểm danh'}
          accent="purple"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Panel title={canSeeFinance ? 'Lịch dạy hôm nay' : 'Ca dạy của bạn hôm nay'} action={<ViewAll to="/schedule" />}>
            {summary.todaySessions.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">Hôm nay không có ca dạy nào.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {summary.todaySessions.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800">{s.facility}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{s.time}</span>
                        {s.manager && <span className="inline-flex items-center gap-1"><UserCog className="h-3.5 w-3.5" />QL: {s.manager}</span>}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">{s.coaches.join(' · ')}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-fireball-50 px-3 py-1 text-xs font-medium text-fireball-700">{s.coaches.length} HLV</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="Cần chú ý">
          {summary.alerts.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Không có cảnh báo nào.</p>
          ) : (
            <ul className="space-y-3">
              {summary.alerts.map((a) => {
                const { icon: Icon, cls } = ALERT_STYLE[a.type] || ALERT_STYLE.info;
                return (
                  <li key={a.id} className="flex items-start gap-3">
                    <div className={`rounded-lg p-2 ${cls}`}><Icon className="h-4 w-4" /></div>
                    <p className="pt-1 text-sm text-slate-700">{a.text}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel title="Tỷ lệ đi học theo ngày" action={canSeeFinance ? <ViewAll to="/attendance" /> : null}>
          {summary.weeklyAttendance.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Chưa có dữ liệu điểm danh 7 ngày qua.</p>
          ) : (
            <AttendanceChart data={summary.weeklyAttendance} />
          )}
        </Panel>

        {canSeeFinance && (
          <div className="xl:col-span-2">
            <Panel title="Học phí cập nhật gần đây" action={<ViewAll to="/payments" />}>
              {summary.recentPayments.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">Chưa có dữ liệu học phí.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs uppercase text-slate-500">
                        <th className="pb-3 font-medium">Học viên</th>
                        <th className="pb-3 font-medium">Lớp</th>
                        <th className="pb-3 font-medium">Tháng</th>
                        <th className="pb-3 text-right font-medium">Số tiền</th>
                        <th className="pb-3 font-medium">Ngày đóng</th>
                        <th className="pb-3 font-medium">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary.recentPayments.map((p) => {
                        const st = PAYMENT_STATUS[p.status] || PAYMENT_STATUS.PENDING;
                        return (
                          <tr key={p.id}>
                            <td className="py-3 font-medium text-slate-800">{p.student}</td>
                            <td className="py-3 text-slate-600">{p.className}</td>
                            <td className="py-3 text-slate-600">{p.month?.split('-').reverse().join('/')}</td>
                            <td className="py-3 text-right text-slate-800">{formatCurrency(p.amount)}</td>
                            <td className="py-3 text-slate-600">{p.date ? formatDate(p.date) : '—'}</td>
                            <td className="py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}>{st.label}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}
