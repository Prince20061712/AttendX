import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';

// Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { EmailVerificationPage } from './pages/auth/EmailVerificationPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';

// Admin
import { AdminConsole } from './pages/admin/AdminConsole';

// Faculty
import { FacultyDashboard } from './pages/faculty/FacultyDashboard';
import { FacultySessionHistory } from './pages/faculty/FacultySessionHistory';
import { FacultySettings } from './pages/faculty/FacultySettings';
import { LiveQRSession } from './pages/faculty/LiveQRSession';
import { LiveMonitoring } from './pages/faculty/LiveMonitoring';

// Student
import { StudentDashboard } from './pages/student/StudentDashboard';
import { AttendanceScanner } from './pages/student/AttendanceScanner';
import { FaceEnrollment } from './pages/student/FaceEnrollment';
import { StudentAttendanceHistory } from './pages/student/AttendanceHistory';
import { StudentProfile } from './pages/student/StudentProfile';

export function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email/:token" element={<EmailVerificationPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />

        {/* Admin Protected Routes */}
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminConsole />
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
          path="/faculty/history"
          element={
            <ProtectedRoute allowedRoles={['faculty']}>
              <FacultySessionHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/faculty/settings"
          element={
            <ProtectedRoute allowedRoles={['faculty']}>
              <FacultySettings />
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
        <Route
          path="/student/face-enroll"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <FaceEnrollment />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/attendance-history"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <StudentAttendanceHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/profile"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <StudentProfile />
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

