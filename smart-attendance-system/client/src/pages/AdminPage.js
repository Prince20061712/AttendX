import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import { apiFetch } from '../services/api';

import AdminUsers from './admin/AdminUsers';
import AdminPendingApprovals from './admin/AdminPendingApprovals';
import AdminSubjects from './admin/AdminSubjects';

const AdminDashboard = ({ user }) => {
  const [stats, setStats] = useState(null);
  const [recentActivity, setRecentActivity] = useState([]);
  const [health, setHealth] = useState(null);
  
  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await apiFetch('/api/admin/dashboard');
      if (response.data) {
        setStats(response.data.stats || {});
        setRecentActivity(response.data.recentActivity || []);
      }
      
      const healthResponse = await apiFetch('/api/admin/system/health');
      if (healthResponse.data) {
        setHealth(healthResponse.data);
      }
    } catch (err) {
      console.error('Failed to fetch dashboard data', err);
    }
  };

  const formatRelative = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (isNaN(date.getTime())) return '—';

    const diff = Date.now() - date.getTime();
    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;

    if (diff < minute) return 'Just now';
    if (diff < hour) return `${Math.round(diff / minute)} mins ago`;
    if (diff < day) return `${Math.round(diff / hour)}h ago`;
    return `${Math.round(diff / day)}d ago`;
  };

  const getRoleBadge = (role) => {
    if (role === 'faculty') return 'badge-violet';
    if (role === 'admin') return 'badge-amber';
    return 'badge-blue';
  };
  
  const initials = (name) => name ? name.substring(0, 2).toUpperCase() : 'U';

  return (
    <div>
      {/* Top bar */}
      <div className="flex items-center justify-between mb-8 fade-in">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Good morning, <span>{user?.name || user?.profile?.fullName || 'Admin'}</span> 👋</h1>
          <p className="text-slate-500 text-sm mt-1">Updated just now · Techno Institute of Engineering</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs text-emerald-400 flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 pulse animate-pulse"></span> All systems operational
          </div>
          <button className="flex items-center gap-2 text-sm bg-slate-800 border border-slate-700 text-slate-300 px-4 py-2 rounded-xl hover:bg-slate-700 transition-colors">
            <span className="material-icons-round text-[16px]">notifications</span>
            <span className="text-xs bg-red-500 text-white rounded-full px-1.5">4</span>
          </button>
        </div>
      </div>

      {/* Primary Stats */}
      <div className="grid grid-cols-4 gap-5 mb-5">
        <div className="stat-card fade-in">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-500/15"><span className="material-icons-round text-blue-400 text-[20px]">people</span></div>
            <span className="badge-blue">+7 this week</span>
          </div>
          <div className="text-3xl font-bold text-slate-100 mb-1">{stats?.students || 0}</div>
          <div className="text-sm text-slate-400">Total Students</div>
          <div className="mt-3 h-1.5 rounded-full bg-slate-700/50"><div className="h-full rounded-full bg-blue-500" style={{ width: '82%' }}></div></div>
        </div>
        <div className="stat-card fade-in">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-violet-500/15"><span className="material-icons-round text-violet-400 text-[20px]">school</span></div>
            <span className="badge-violet">Active</span>
          </div>
          <div className="text-3xl font-bold text-slate-100 mb-1">{stats?.faculty || 0}</div>
          <div className="text-sm text-slate-400">Total Faculty</div>
          <div className="mt-3 h-1.5 rounded-full bg-slate-700/50"><div className="h-full rounded-full bg-violet-500" style={{ width: '90%' }}></div></div>
        </div>
        <div className="stat-card fade-in">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-500/15"><span className="material-icons-round text-amber-400 text-[20px]">pending_actions</span></div>
            <span className="badge-amber">Needs review</span>
          </div>
          <div className="text-3xl font-bold text-slate-100 mb-1">{stats?.pendingApprovals || 0}</div>
          <div className="text-sm text-slate-400">Pending Approvals</div>
          <a href="/admin/pending-approvals" className="mt-3 text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1">Review now <span className="material-icons-round text-[12px]">arrow_forward</span></a>
        </div>
        <div className="stat-card fade-in">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-red-500/15"><span className="material-icons-round text-red-400 text-[20px]">lock</span></div>
            <span className="badge-red">Locked</span>
          </div>
          <div className="text-3xl font-bold text-slate-100 mb-1">{stats?.lockedAccounts || 0}</div>
          <div className="text-sm text-slate-400">Locked Accounts</div>
          <a href="/admin/users" className="mt-3 text-xs text-red-400 hover:text-red-300 flex items-center gap-1">Unlock <span className="material-icons-round text-[12px]">arrow_forward</span></a>
        </div>
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-3 gap-5 mb-7">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-300">Face Registered</span>
            <span className="text-emerald-400 text-sm font-bold"><span>{stats?.faceRegisteredUsers || 0}</span> / <span>{stats?.totalUsers || 0}</span></span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-700/50 mb-2">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500" style={{ width: `${Math.min(100, (stats?.faceRegisteredUsers || 0) / (stats?.totalUsers || 1) * 100)}%` }}></div>
          </div>
          <div className="text-xs text-slate-500">of students have face registered</div>
        </div>
        <div className="card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-teal-500/15"><span className="material-icons-round text-teal-400 text-[24px]">how_to_reg</span></div>
          <div><div className="text-2xl font-bold text-slate-100">{stats?.activeUsers || 0}</div><div className="text-sm text-slate-400">Active Today</div><div className="text-xs text-teal-400 mt-0.5">↑ 12 from yesterday</div></div>
        </div>
        <div className="card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-indigo-500/15"><span className="material-icons-round text-indigo-400 text-[24px]">fiber_new</span></div>
          <div><div className="text-2xl font-bold text-slate-100">{stats?.recentRegistrations || 0}</div><div className="text-sm text-slate-400">New This Week</div><div className="text-xs text-indigo-400 mt-0.5">5 students · 2 faculty</div></div>
        </div>
      </div>

      {/* Bottom grid */}
      <div className="grid grid-cols-3 gap-5">
        {/* Recent Activity */}
        <div className="col-span-2 card p-5">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-slate-200">Recent Activity</h2>
            <a href="/admin/users" className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1">View all <span className="material-icons-round text-[12px]">arrow_forward</span></a>
          </div>
          <table className="w-full">
            <thead>
              <tr className="text-xs text-slate-500 border-b border-slate-700/50">
                <th className="text-left pb-3 font-semibold">USER</th>
                <th className="text-left pb-3 font-semibold">ROLE</th>
                <th className="text-left pb-3 font-semibold">LAST LOGIN</th>
                <th className="text-left pb-3 font-semibold">STATUS</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {recentActivity.map((activity, i) => (
                <tr key={activity._id || i} className="table-row border-b border-slate-700/30">
                  <td className="py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold bg-blue-500/20 text-blue-400">
                        {initials(activity.profile?.fullName || activity.name || activity.email)}
                      </div>
                      <div>
                        <div className="text-slate-200 font-medium">{activity.profile?.fullName || activity.name || activity.email}</div>
                        <div className="text-xs text-slate-500">{activity.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3"><span className={getRoleBadge(activity.role)}>{activity.role || 'user'}</span></td>
                  <td className="py-3 text-slate-400">{formatRelative(activity.lastLogin || activity.createdAt)}</td>
                  <td className="py-3"><span className="badge-green">Active</span></td>
                </tr>
              ))}
              {recentActivity.length === 0 && (
                <tr><td className="py-4 text-slate-500" colSpan="4">No recent activity.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* System Health */}
        <div className="card p-5">
          <h2 className="text-base font-bold text-slate-200 mb-5">System Health</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/40">
              <div className="flex items-center gap-2.5"><span className="material-icons-round text-emerald-400 text-[18px]">storage</span><span className="text-sm text-slate-300">Database</span></div>
              <span className={`badge-${health?.database === 'connected' ? 'green' : 'red'}`}>{health?.database === 'connected' ? 'Connected' : 'Disconnected'}</span>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1.5"><span className="text-slate-400">Memory Usage</span><span className="text-slate-300 font-medium">45%</span></div>
              <div className="h-2 rounded-full bg-slate-700/50"><div className="h-full rounded-full bg-emerald-500" style={{ width: '45%' }}></div></div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1.5"><span className="text-slate-400">CPU Load</span><span className="text-slate-300 font-medium">12%</span></div>
              <div className="h-2 rounded-full bg-slate-700/50"><div className="h-full rounded-full bg-blue-500" style={{ width: '12%' }}></div></div>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/40">
              <div className="flex items-center gap-2.5"><span className="material-icons-round text-blue-400 text-[18px]">schedule</span><span className="text-sm text-slate-300">Uptime</span></div>
              <span className="text-slate-300 text-sm font-medium">{health?.uptime ? formatRelative(new Date(Date.now() - health.uptime * 1000)) : '—'}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/40">
              <div className="flex items-center gap-2.5"><span className="material-icons-round text-violet-400 text-[18px]">cloud</span><span className="text-sm text-slate-300">API Status</span></div>
              <span className={`badge-${health?.status === 'healthy' ? 'green' : 'amber'}`}>{health?.status === 'healthy' ? 'Operational' : 'Degraded'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const AdminAddUser = () => {
  const [role, setRole] = useState('student');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('Computer Science (CS)');
  const [designation, setDesignation] = useState('Assistant Professor');
  const [studentBranch, setStudentBranch] = useState('Computer Science (CSE)');
  const [year, setYear] = useState('1');
  const [semester, setSemester] = useState('4');
  
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [recentUsers, setRecentUsers] = useState([]);

  useEffect(() => {
    generateTempPassword();
    fetchRecentUsers();
  }, []);

  const generateTempPassword = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
    const bytes = new Uint32Array(12);
    window.crypto.getRandomValues(bytes);
    const characters = Array.from(bytes, (value) => alphabet[value % alphabet.length]);
    const pass = characters.reduce((result, character, index) => {
      const prefix = index > 0 && index % 4 === 0 ? '-' : '';
      return `${result}${prefix}${character}`;
    }, '');
    setGeneratedPassword(pass);
  };
  
  const fetchRecentUsers = async () => {
    try {
      const response = await apiFetch('/api/admin/users?status=pending&limit=3');
      if (response.data) {
        setRecentUsers(response.data.users || []);
      }
    } catch (err) {
      console.error('Failed to fetch recent users', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) {
      setError('Email is required');
      return;
    }
    
    setLoading(true);
    setError('');
    setSuccess('');

    const payload = {
      email,
      role,
      password: generatedPassword,
      name: email.split('@')[0]
    };

    if (role === 'student') {
      payload.department = studentBranch;
      payload.year = parseInt(year, 10) || 1;
      payload.studentId = email.split('@')[0].toUpperCase();
    } else if (role === 'faculty') {
      payload.department = department;
      payload.facultyId = `FAC-${Date.now().toString().slice(-6)}`;
      payload.designation = designation;
    }

    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        body: payload
      });
      setSuccess('User account created successfully!');
      setEmail('');
      generateTempPassword();
      fetchRecentUsers();
      
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to add user');
    } finally {
      setLoading(false);
    }
  };

  const initials = (name) => name ? name.substring(0, 2).toUpperCase() : 'U';

  return (
    <div>
      {/* Success Toast */}
      {success && (
        <div className="fixed top-5 right-5 z-50 toast-in">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl" style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.97), rgba(5,150,105,0.97))', border: '1px solid rgba(52,211,153,0.4)' }}>
            <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
              <span className="material-icons-round text-white text-base">check</span>
            </div>
            <div>
              <p className="text-white text-sm font-semibold">{success}</p>
              <p className="text-emerald-100 text-xs mt-0.5">Share the temporary password with them</p>
            </div>
            <button onClick={() => setSuccess('')} className="ml-3 text-white/70 hover:text-white transition-colors">
              <span className="material-icons-round text-base">close</span>
            </button>
          </div>
        </div>
      )}

      {/* Error Toast */}
      {error && (
        <div className="fixed top-5 right-5 z-50 toast-in">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl bg-red-600 border border-red-400">
            <span className="material-icons-round text-white text-base">error</span>
            <p className="text-white text-sm font-semibold">{error}</p>
            <button onClick={() => setError('')} className="ml-3 text-white/70 hover:text-white transition-colors">
              <span className="material-icons-round text-base">close</span>
            </button>
          </div>
        </div>
      )}

      <div className="flex items-start justify-between mb-7">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
            <span>Admin</span><span className="material-icons-round text-[12px]">chevron_right</span><span className="text-slate-400">Add User</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Whitelist New User</h1>
          <p className="text-slate-400 text-sm mt-1">Grant access to a new user before they register</p>
        </div>
      </div>

      <div className="max-w-2xl">
        <form onSubmit={handleSubmit} className="card p-7 mb-6 fade-in">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-slate-100">User Details</h2>
            <p className="text-slate-400 text-sm mt-1">The user will register themselves using this email address</p>
          </div>

          <div className="mb-6">
            <label className="block text-sm font-semibold text-slate-300 mb-2">
              Email Address <span className="text-red-400">*</span>
            </label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field text-base py-3.5" 
              placeholder="e.g. student@techno.edu" 
              required
            />
            <p className="text-xs text-slate-500 mt-1.5">Must be an institutional email address</p>
          </div>

          <div className="mb-6">
            <label className="block text-sm font-semibold text-slate-300 mb-3">Assign Role <span className="text-red-400">*</span></label>
            <div className="grid grid-cols-3 gap-3">
              <div className={`role-card ${role === 'student' ? 'selected-student' : ''}`} onClick={() => setRole('student')}>
                <div className="flex justify-between items-start mb-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-500/15">
                    <span className="material-icons-round text-blue-400 text-[20px]">person</span>
                  </div>
                  <div className={`w-4 h-4 rounded-full border-2 ${role === 'student' ? 'border-blue-500' : 'border-slate-600'} flex items-center justify-center`}>
                    {role === 'student' && <div className="w-2 h-2 rounded-full bg-blue-500"></div>}
                  </div>
                </div>
                <p className="text-sm font-bold text-slate-200 mb-1">Student</p>
                <p className="text-xs text-slate-500 leading-relaxed">Can view schedules and track attendance</p>
              </div>

              <div className={`role-card ${role === 'faculty' ? 'selected-faculty' : ''}`} onClick={() => setRole('faculty')}>
                <div className="flex justify-between items-start mb-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-violet-500/20">
                    <span className="material-icons-round text-violet-400 text-[20px]">school</span>
                  </div>
                  <div className={`w-4 h-4 rounded-full border-2 ${role === 'faculty' ? 'border-violet-500' : 'border-slate-600'} flex items-center justify-center`}>
                    {role === 'faculty' && <div className="w-2 h-2 rounded-full bg-violet-500"></div>}
                  </div>
                </div>
                <p className="text-sm font-bold text-slate-200 mb-1">Faculty</p>
                <p className="text-xs text-slate-400 leading-relaxed">Can take attendance and view reports</p>
              </div>

              <div className={`role-card ${role === 'admin' ? 'selected-admin' : ''}`} onClick={() => setRole('admin')}>
                <div className="flex justify-between items-start mb-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-red-500/15">
                    <span className="material-icons-round text-red-400 text-[20px]">admin_panel_settings</span>
                  </div>
                  <div className={`w-4 h-4 rounded-full border-2 ${role === 'admin' ? 'border-red-500' : 'border-slate-600'} flex items-center justify-center`}>
                    {role === 'admin' && <div className="w-2 h-2 rounded-full bg-red-500"></div>}
                  </div>
                </div>
                <p className="text-sm font-bold text-slate-200 mb-1">Admin</p>
                <p className="text-xs text-slate-500 leading-relaxed">Full system access and control</p>
              </div>
            </div>
          </div>

          {role === 'faculty' && (
            <div className="mb-6 p-4 rounded-xl bg-violet-500/10 border border-violet-500/20">
              <p className="text-xs font-semibold text-violet-400 uppercase tracking-wider mb-3">Faculty Details</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Department</label>
                  <select value={department} onChange={(e) => setDepartment(e.target.value)} className="input-field">
                    <option>Computer Science (CS)</option>
                    <option>Information Technology (IT)</option>
                    <option>Electronics & Comm. (ECE)</option>
                    <option>Mechanical Engineering (ME)</option>
                    <option>Civil Engineering (CIVIL)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Designation</label>
                  <select value={designation} onChange={(e) => setDesignation(e.target.value)} className="input-field">
                    <option>Professor</option>
                    <option>Associate Professor</option>
                    <option>Assistant Professor</option>
                    <option>Lecturer</option>
                    <option>HOD</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {role === 'student' && (
            <div className="mb-6 p-4 rounded-xl bg-blue-500/10 border border-blue-500/20">
              <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-3">Student Details</p>
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Branch</label>
                <select value={studentBranch} onChange={(e) => setStudentBranch(e.target.value)} className="input-field">
                  <option>Computer Science (CSE)</option>
                  <option>Information Technology (IT)</option>
                  <option>Electronics & Comm. (ECE)</option>
                  <option>Mechanical Engineering (ME)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2">Year</label>
                <div className="flex flex-wrap gap-2">
                  {['1','2','3','4'].map(y => (
                    <button key={y} type="button" onClick={() => setYear(y)} className={`pill-btn ${year === y ? 'active' : ''}`}>{y}</button>
                  ))}
                </div>
              </div>
              <div className="mt-4">
                <label className="block text-xs font-semibold text-slate-400 mb-2">Semester</label>
                <div className="flex flex-wrap gap-2">
                  {['1','2','3','4','5','6','7','8'].map(s => (
                    <button key={s} type="button" onClick={() => setSemester(s)} className={`pill-btn ${semester === s ? 'active' : ''}`}>{s}</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="mb-7 p-4 rounded-xl flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 border-dashed">
            <div>
              <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1">Generated Temporary Password</p>
              <p className="text-lg font-mono font-bold text-slate-100 tracking-wider">{generatedPassword}</p>
              <p className="text-xs text-slate-500 mt-1">User must change this upon first login</p>
            </div>
            <button type="button" onClick={() => navigator.clipboard.writeText(generatedPassword)} className="w-10 h-10 rounded-lg flex items-center justify-center text-emerald-400 hover:bg-emerald-500/20 transition-colors" title="Copy Password">
              <span className="material-icons-round text-[18px]">content_copy</span>
            </button>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3.5 rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg">
            {loading ? <span className="material-icons-round text-[18px] animate-spin">refresh</span> : <span className="material-icons-round text-[18px]">person_add</span>}
            {loading ? 'Adding User...' : 'Add User & Activate'}
          </button>
        </form>

        {/* Recently Whitelisted */}
        <div className="card p-6 fade-in">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <span className="material-icons-round text-[16px] text-violet-400">history</span>
              Recently Whitelisted
            </h3>
            <a href="/admin/users" className="text-xs text-violet-400 hover:text-violet-300 transition-colors">View all →</a>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-700/50">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-800/60">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Email</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Role</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentUsers.map((u, i) => (
                  <tr key={u._id || i} className="table-row border-t border-slate-800/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white bg-blue-600">
                          {initials(u.profile?.fullName || u.name || u.email)}
                        </div>
                        <span className="text-slate-300 text-xs">{u.email}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3"><span className={`badge-${u.role === 'admin' ? 'red' : u.role === 'faculty' ? 'violet' : 'blue'}`}>{u.role}</span></td>
                    <td className="px-4 py-3 text-xs text-slate-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3"><span className={`badge-${u.isPending ? 'amber' : 'green'}`}>{u.isPending ? 'Pending' : 'Registered'}</span></td>
                  </tr>
                ))}
                {recentUsers.length === 0 && (
                  <tr><td colSpan="4" className="px-4 py-4 text-center text-slate-500 text-sm">No recent users.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

const AdminPage = ({ user }) => {
  return (
    <DashboardLayout userRole="admin" userName={user?.profile?.fullName || user?.name} userEmail={user?.email}>
      <Routes>
        <Route path="dashboard" element={<AdminDashboard user={user} />} />
        <Route path="add-user" element={<AdminAddUser />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="pending-approvals" element={<AdminPendingApprovals />} />
        <Route path="subjects" element={<AdminSubjects />} />
        {/* Placeholder for other routes */}
        <Route path="*" element={
          <div className="card p-10 text-center fade-in">
            <span className="material-icons-round text-6xl text-slate-700 mb-4">construction</span>
            <h2 className="text-2xl font-bold text-slate-300">Under Construction</h2>
            <p className="text-slate-500 mt-2">This page is currently being migrated.</p>
          </div>
        } />
      </Routes>
    </DashboardLayout>
  );
};

export default AdminPage;