import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLES, STAFF_ROLES, MANAGER_UP, homePathFor } from '../utils/roles';
import ProtectedRoute from './ProtectedRoute.jsx';

import MainLayout from '../layouts/MainLayout.jsx';
import ParentLayout from '../layouts/ParentLayout.jsx';

import HomePage from '../pages/home/HomePage.jsx';
import LoginPage from '../pages/auth/LoginPage.jsx';
import RegisterPage from '../pages/auth/RegisterPage.jsx';
import UnauthorizedPage from '../pages/auth/UnauthorizedPage.jsx';

import DashboardPage from '../pages/management/DashboardPage.jsx';
import StudentsPage from '../pages/management/StudentsPage.jsx';
import FacilitiesPage from '../pages/management/FacilitiesPage.jsx';
import StaffPage from '../pages/management/StaffPage.jsx';
import AttendancePage from '../pages/management/AttendancePage.jsx';
import PaymentsPage from '../pages/management/PaymentsPage.jsx';
import UsersManagementPage from '../pages/management/UsersManagementPage.jsx';
import FeedbackPage from '../pages/management/FeedbackPage.jsx';
import ReviewsPage from '../pages/management/ReviewsPage.jsx';
import SchedulePage from '../pages/management/SchedulePage.jsx';
import CenterSettingsPage from '../pages/settings/CenterSettingsPage.jsx';
import TransactionsPage from '../pages/finance/TransactionsPage.jsx';
import PayrollPage from '../pages/finance/PayrollPage.jsx';
import EquipmentPage from '../pages/management/EquipmentPage.jsx';
import UniformsPage from '../pages/management/UniformsPage.jsx';
import LeavePage from '../pages/management/LeavePage.jsx';

import ParentDashboardPage from '../pages/parent/ParentDashboardPage.jsx';
import ParentFeedbackPage from '../pages/parent/ParentFeedbackPage.jsx';
import ParentReviewPage from '../pages/parent/ParentReviewPage.jsx';

function HomeRedirect() {
  const { user, checking } = useAuth();
  if (checking) return null;
  return <Navigate to={user ? homePathFor(user.role) : '/'} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* ===== Trang chủ: ai cũng xem được ===== */}
      <Route path="/" element={<HomePage />} />

      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* ===== Giao diện nhân viên: Admin, Quản lý, HLV ===== */}
      <Route
        element={
          <ProtectedRoute roles={STAFF_ROLES}>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/students" element={<StudentsPage />} />
        <Route path="/facilities" element={<FacilitiesPage />} />
        <Route path="/classes" element={<Navigate to="/facilities" replace />} />
        <Route path="/schedule" element={<SchedulePage />} />
        <Route path="/equipment" element={<EquipmentPage />} />
        <Route path="/leave" element={<LeavePage />} />

        {/* Quản lý trở lên */}
        <Route element={<ProtectedRoute roles={MANAGER_UP} />}>
          <Route path="/attendance" element={<AttendancePage />} />
          <Route path="/uniforms" element={<UniformsPage />} />
          <Route path="/staff" element={<StaffPage />} />
          <Route path="/coaches" element={<Navigate to="/staff" replace />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/feedback" element={<FeedbackPage />} />
        </Route>

        {/* Chỉ Admin */}
        <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
          <Route path="/users" element={<UsersManagementPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/settings" element={<CenterSettingsPage />} />
          <Route path="/finance" element={<TransactionsPage />} />
          <Route path="/payroll" element={<PayrollPage />} />
        </Route>
      </Route>

      {/* ===== Giao diện phụ huynh ===== */}
      <Route
        path="/parent"
        element={
          <ProtectedRoute roles={[ROLES.PARENT]}>
            <ParentLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ParentDashboardPage />} />
        <Route path="feedback" element={<ParentFeedbackPage />} />
        <Route path="reviews" element={<ParentReviewPage />} />
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
