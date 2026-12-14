import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AdminDashboard } from './AdminDashboard';
import { AdminManagement } from './AdminManagement';

const ADMIN_SECTIONS = new Set([
  'users',
  'academic',
  'assignments',
  'enrollments',
  'reports',
  'security'
]);

export function AdminConsole() {
  const { pathname } = useLocation();
  const section = pathname.split('/')[2];

  if (!section) return <AdminDashboard />;
  if (!ADMIN_SECTIONS.has(section)) return <Navigate to="/admin" replace />;
  return <AdminManagement key={section} section={section} />;
}

export default AdminConsole;
