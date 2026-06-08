import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

const Sidebar = ({ userRole, userName, userEmail }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const adminLinks = [
    { to: '/admin/dashboard', icon: 'dashboard', label: 'Dashboard' },
    { to: '/admin/users', icon: 'people', label: 'All Users' },
    { to: '/admin/add-user', icon: 'person_add', label: 'Add User' },
    { to: '/admin/pending-approvals', icon: 'pending_actions', label: 'Pending Approvals', badge: 3 },
    { to: '/admin/subjects', icon: 'menu_book', label: 'Subjects' },
    { to: '/admin/branches', icon: 'account_tree', label: 'Branches' },
    { to: '/admin/faculty-assignments', icon: 'assignment_ind', label: 'Faculty Assignments' },
    { to: '/admin/attendance-reports', icon: 'bar_chart', label: 'Attendance Reports' }
  ];

  const facultyLinks = [
    { to: '/faculty/dashboard', icon: 'dashboard', label: 'Dashboard' },
    { to: '/faculty/generate-qr', icon: 'qr_code_2', label: 'Generate QR' },
    { to: '/faculty/active-sessions', icon: 'sensors', label: 'Active Sessions' },
    { to: '/faculty/attendance-records', icon: 'fact_check', label: 'Attendance Records' },
    { to: '/faculty/manual-attendance', icon: 'edit_note', label: 'Manual Attendance' },
    { to: '/faculty/profile', icon: 'account_circle', label: 'My Profile' }
  ];

  const studentLinks = [
    { to: '/student/dashboard', icon: 'dashboard', label: 'Dashboard' },
    { to: '/student/scan-qr', icon: 'qr_code_scanner', label: 'Scan QR' },
    { to: '/student/attendance', icon: 'bar_chart', label: 'My Attendance' },
    { to: '/student/subjects', icon: 'menu_book', label: 'My Subjects' },
    { to: '/student/profile', icon: 'account_circle', label: 'My Profile' }
  ];

  let links = [];
  if (userRole === 'admin') links = adminLinks;
  else if (userRole === 'faculty') links = facultyLinks;
  else if (userRole === 'student') links = studentLinks;

  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-slate-900 border-r border-slate-800 flex flex-col z-40">
      <div className="p-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg" style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>⚡</div>
          <span className="text-lg font-bold text-slate-100">AttendX</span>
        </div>
        <div className="mt-1 text-xs text-slate-500 pl-12 capitalize">{userRole} Panel</div>
      </div>
      
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {links.map((link) => {
          const isActive = location.pathname.includes(link.to);
          return (
            <Link 
              key={link.to} 
              to={link.to} 
              className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive 
                  ? 'bg-brand-500/20 text-brand-400 border border-brand-500/30' 
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <span className="material-icons-round text-[18px]">{link.icon}</span>
              <span className="flex-1">{link.label}</span>
              {link.badge && (
                <span className="text-xs font-bold px-1.5 py-0.5 rounded-md bg-red-500/20 text-red-400 border border-red-500/30">
                  {link.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold text-white flex-shrink-0" style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
            {userName ? userName.substring(0, 2).toUpperCase() : 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-200 truncate">{userName || 'User'}</p>
            <p className="text-xs text-slate-500 truncate">{userEmail || 'user@techno.edu'}</p>
          </div>
          <button onClick={handleLogout} className="text-slate-500 hover:text-red-400 transition-colors" title="Logout">
            <span className="material-icons-round text-[18px]">logout</span>
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
