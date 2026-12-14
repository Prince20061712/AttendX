import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getOrCreateDeviceFingerprint } from '../../services/api';
import { 
  Fingerprint, 
  LayoutGrid, 
  Calendar, 
  QrCode, 
  ClipboardCheck, 
  ShieldCheck, 
  Search, 
  LogOut, 
  User, 
  CheckCircle2, 
  Layers, 
  Activity,
  Menu, 
  X,
  FileText
} from 'lucide-react';

export function ChassisLayout({ 
  title, 
  subtitle, 
  badge, 
  actions, 
  heroMetrics, 
  children 
}) {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const userName = user?.profile?.fullName || user?.name || user?.email;
  const userIdentifier = user?.profile?.rollNumber || user?.rollNumber
    || user?.profile?.employeeId || user?.employeeId;
  const affiliation = user?.profile?.department?.name || user?.profile?.department
    || user?.department?.name || user?.department
    || user?.profile?.branch?.name || user?.profile?.branch
    || user?.branch?.name || user?.branch;
  const identityDetails = [userIdentifier, affiliation]
    .filter(value => typeof value === 'string' && value && !/^[a-f\d]{24}$/i.test(value))
    .join(' • ');
  const deviceFingerprint = getOrCreateDeviceFingerprint();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getNavLinks = () => {
    if (!isAuthenticated) {
      return [
        { label: 'Campus Overview', path: '/', icon: LayoutGrid },
        { label: 'Sign In', path: '/login', icon: User },
        { label: 'Register Account', path: '/register', icon: ClipboardCheck },
      ];
    }

    if (user?.role === 'student') {
      return [
        { label: 'Overview', path: '/student', icon: LayoutGrid },
        { label: 'Biometric Scanner', path: '/student/scan', icon: QrCode },
        { label: 'Attendance History', path: '/student/attendance-history', icon: FileText },
        { label: 'Face Enrollment', path: '/student/face-enroll', icon: Fingerprint },
        { label: 'Profile & Devices', path: '/student/profile', icon: User },
      ];
    }

    if (user?.role === 'faculty') {
      return [
        { label: 'Overview', path: '/faculty', icon: LayoutGrid },
        { label: 'Active Sessions', path: '/faculty/sessions', icon: QrCode },
        { label: 'Session History', path: '/faculty/history', icon: FileText },
        { label: 'Profile & Password', path: '/faculty/settings', icon: User },
      ];
    }

    // Admin / Dean
    return [
      { label: 'Overview', path: '/admin', icon: LayoutGrid },
      { label: 'Users & Whitelist', path: '/admin/users', icon: User },
      { label: 'Academic Structure', path: '/admin/academic', icon: Layers },
      { label: 'Teaching Assignments', path: '/admin/assignments', icon: Calendar },
      { label: 'Student Enrollments', path: '/admin/enrollments', icon: ClipboardCheck },
      { label: 'Defaulters & Reports', path: '/admin/reports', icon: Activity },
      { label: 'Security & Audit', path: '/admin/security', icon: ShieldCheck },
    ];
  };

  const navLinks = getNavLinks();

  return (
    <div className="min-h-screen bg-background font-sans text-on-surface antialiased flex flex-col">
      {/* ==================== FIXED LEFT SIDEBAR ==================== */}
      <aside 
        className={`fixed left-0 top-0 h-full w-64 bg-primary-container text-on-primary z-50 flex flex-col justify-between rounded-r-3xl shadow-sidebar transition-transform duration-300 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="flex flex-col">
          {/* Logo & Header */}
          <div className="h-20 flex items-center px-6 gap-3 border-b border-primary/20">
            <div className="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center shrink-0">
              <Fingerprint className="w-5 h-5 text-primary" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-lg tracking-tight text-on-primary leading-tight">
                AttendX
              </span>
              <span className="text-[11px] font-semibold text-on-primary-container uppercase tracking-wider">
                Smart Campus
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1 px-3 mt-5">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = location.pathname === link.path
                || (!['/admin', '/faculty'].includes(link.path) && location.pathname.startsWith(`${link.path}/`));

              return (
                <Link
                  key={link.path + link.label}
                  to={link.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3.5 px-4 py-3 rounded-full font-semibold text-sm transition-all ${
                    isActive
                      ? 'bg-secondary-container text-on-secondary-fixed shadow-sm'
                      : 'text-on-primary-container hover:bg-primary hover:text-on-primary'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Hardware Node Active Badge */}
        <div className="p-5">
          <div className="bg-primary p-3.5 rounded-2xl flex items-center justify-between border border-primary-container">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-secondary-fixed shrink-0" />
              <div>
                <p className="text-xs font-bold text-on-primary">AttendX client</p>
                <p className="text-[10px] text-on-primary-container">Institutional portal</p>
              </div>
            </div>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
          </div>
        </div>
      </aside>

      {/* Backdrop for Mobile Sidebar */}
      {mobileMenuOpen && (
        <div 
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 md:hidden"
        />
      )}

      {/* ==================== MAIN CONTENT WRAPPER ==================== */}
      <div className="md:pl-64 flex flex-col flex-1">
        {/* Top Fixed Header */}
        <header className="fixed top-0 left-0 md:left-64 right-0 h-20 bg-background/85 backdrop-blur-xl z-40 flex items-center justify-between px-4 sm:px-8 shadow-[0_1px_8px_rgba(0,0,0,0.03)] border-b border-surface-container-high">
          {/* Left: Mobile Toggle & Welcome Subhead */}
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden w-10 h-10 rounded-full bg-surface-container-lowest text-primary flex items-center justify-center shadow-sm"
              aria-label="Toggle Navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="flex flex-col">
              <span className="text-lg sm:text-xl font-bold text-primary tracking-tight">
                {title ? `${title}` : `Hello, ${userName || 'there'}! 👋`}
              </span>
              <span className="text-xs text-on-surface-variant hidden sm:inline-block">
                {subtitle || "Ready to review today's attendance logs and campus sessions."}
              </span>
            </div>
          </div>

          {/* Right: Search, Quick Actions & Avatar */}
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="relative hidden lg:flex items-center">
              <input
                type="text"
                placeholder="Search students, classes..."
                className="w-64 pl-4 pr-10 py-2 bg-surface-container-lowest rounded-full text-xs text-on-surface placeholder:text-outline focus:outline-none shadow-sm border border-surface-container-high"
              />
              <Search className="w-4 h-4 text-outline absolute right-3 pointer-events-none" />
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {isAuthenticated ? (
                <>
                  <button 
                    onClick={handleLogout}
                    className="w-9 h-9 rounded-full bg-surface-container-lowest text-red-600 hover:bg-error-container hover:text-on-error-container transition-colors flex items-center justify-center shadow-sm"
                    title="Log out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                  <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-xs shadow-sm">
                    {userName ? userName[0].toUpperCase() : 'U'}
                  </div>
                </>
              ) : (
                <Link
                  to="/login"
                  className="btn-primary text-xs py-1.5 px-4"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </header>

        {/* Page Content Body */}
        <main className="w-full pt-24 px-4 sm:px-8 pb-16 flex flex-col flex-1">
          {/* Context Subhead & Status Chip */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-3">
            {user && <div>
              <p className="text-xs sm:text-sm text-on-surface-variant flex flex-wrap items-center gap-2">
                <span className="font-semibold text-primary">{userName}</span>
                {identityDetails && <span className="text-secondary font-medium">{identityDetails}</span>}
                <span className="text-[11px] font-semibold text-on-surface-variant bg-surface-container-high px-2.5 py-0.5 rounded-full">
                  Device fingerprint: {deviceFingerprint}
                </span>
              </p>
            </div>}
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-fixed text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                Device fingerprint generated
              </span>
            </div>
          </div>

          {/* Hero Highlight Metric Banner (Periwinkle 3-Col Card) */}
          {heroMetrics && heroMetrics.length > 0 ? (
            <div className="w-full bg-[#8E9DC8] text-white rounded-3xl p-6 sm:p-8 mb-8 shadow-hero relative overflow-hidden">
              <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/10 pointer-events-none blur-xl"></div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                {heroMetrics.map((m, idx) => (
                  <div 
                    key={m.label} 
                    className={`flex flex-col items-center text-center px-4 ${
                      idx > 0 ? 'md:border-l md:border-white/25' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 text-white/90 mb-2">
                      {m.icon && <m.icon className="w-5 h-5" />}
                      <span className="text-sm font-semibold">{m.label}</span>
                    </div>
                    <div className="text-3xl sm:text-4xl font-bold tracking-tight text-white mb-1">
                      {m.value}
                    </div>
                    <p className="text-xs text-white/85">{m.sublabel}</p>
                    {m.badge && (
                      <span className="mt-2 text-[11px] font-semibold bg-white/20 text-white px-2.5 py-0.5 rounded-full">
                        {m.badge}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            actions && (
              <div className="mb-6 flex flex-wrap items-center gap-3">
                {actions}
              </div>
            )
          )}

          {/* Dynamic Page Content */}
          <div className="w-full space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
