import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';

// Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';

// Admin
import { AdminDashboard } from './pages/admin/AdminDashboard';

// Faculty
import { FacultyDashboard } from './pages/faculty/FacultyDashboard';
import { LiveQRSession } from './pages/faculty/LiveQRSession';
import { LiveMonitoring } from './pages/faculty/LiveMonitoring';

// Student
import { StudentDashboard } from './pages/student/StudentDashboard';
import { AttendanceScanner } from './pages/student/AttendanceScanner';

export function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Admin Protected Routes */}
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* Faculty Protected Routes */}
        <Route
          path="/faculty"
          element={
            <ProtectedRoute allowedRoles={['faculty']}>
              <FacultyDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/faculty/sessions"
          element={
            <ProtectedRoute allowedRoles={['faculty']}>
              <FacultyDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/faculty/sessions/:sessionId/qr"
          element={
            <ProtectedRoute allowedRoles={['faculty']}>
              <LiveQRSession />
            </ProtectedRoute>
          }
        />
        <Route
          path="/faculty/sessions/:sessionId/monitor"
          element={
            <ProtectedRoute allowedRoles={['faculty']}>
              <LiveMonitoring />
            </ProtectedRoute>
          }
        />

        {/* Student Protected Routes */}
        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/scan"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <AttendanceScanner />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;

