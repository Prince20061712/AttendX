import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';

const AdminPendingApprovals = () => {
  const [pendingUsers, setPendingUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchPendingUsers();
  }, []);

  const fetchPendingUsers = async () => {
    setLoading(true);
    try {
      const response = await apiFetch('/api/admin/users?status=pending');
      if (response.data) {
        setPendingUsers(response.data.users || []);
      }
    } catch (err) {
      console.error('Failed to fetch pending users', err);
      setError('Failed to fetch pending users');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (userId) => {
    try {
      await apiFetch(`/api/admin/users/${userId}/status`, {
        method: 'PUT',
        body: { status: 'active', isPending: false }
      });
      setSuccess('User approved successfully');
      setPendingUsers(prev => prev.filter(u => u._id !== userId));
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to approve user');
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleReject = async (userId) => {
    try {
      await apiFetch(`/api/admin/users/${userId}/status`, {
        method: 'PUT',
        body: { status: 'inactive', isPending: false }
      });
      setSuccess('User rejected');
      setPendingUsers(prev => prev.filter(u => u._id !== userId));
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to reject user');
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleApproveAll = async () => {
    if (pendingUsers.length === 0) return;
    try {
      for (const user of pendingUsers) {
        await apiFetch(`/api/admin/users/${user._id}/status`, {
          method: 'PUT',
          body: { status: 'active', isPending: false }
        });
      }
      setSuccess('All pending users approved successfully');
      setPendingUsers([]);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to approve some users. Please try again.');
      fetchPendingUsers();
    }
  };

  const initials = (name) => name ? name.substring(0, 2).toUpperCase() : 'U';

  const getRoleGradient = (role) => {
    if (role === 'student') return 'linear-gradient(135deg,#3b82f6,#6366f1)';
    if (role === 'faculty') return 'linear-gradient(135deg,#7c3aed,#a855f7)';
    return 'linear-gradient(135deg,#f59e0b,#ef4444)';
  };

  return (
    <div>
      {/* Toasts */}
      {success && (
        <div className="fixed top-5 right-5 z-50 toast-in">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl" style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.97), rgba(5,150,105,0.97))', border: '1px solid rgba(52,211,153,0.4)' }}>
            <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
              <span className="material-icons-round text-white text-base">check</span>
            </div>
            <p className="text-white text-sm font-semibold">{success}</p>
            <button onClick={() => setSuccess('')} className="ml-3 text-white/70 hover:text-white"><span className="material-icons-round text-base">close</span></button>
          </div>
        </div>
      )}
      {error && (
        <div className="fixed top-5 right-5 z-50 toast-in">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl bg-red-600 border border-red-400">
            <span className="material-icons-round text-white text-base">error</span>
            <p className="text-white text-sm font-semibold">{error}</p>
            <button onClick={() => setError('')} className="ml-3 text-white/70 hover:text-white"><span className="material-icons-round text-base">close</span></button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between mb-7 fade-in">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
            <span>Admin</span><span className="material-icons-round text-[12px]">chevron_right</span><span className="text-slate-400">Pending Approvals</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-100">Pending Approvals</h1>
            {pendingUsers.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-sm font-semibold" style={{ background: 'rgba(245,158,11,0.15)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.3)' }}>
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                <span>{pendingUsers.length} awaiting</span>
              </span>
            )}
          </div>
          <p className="text-slate-400 text-sm mt-1">Review and approve users who have completed registration</p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={handleApproveAll}
            disabled={pendingUsers.length === 0}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/10 transition-colors disabled:opacity-50 disabled:hover:bg-transparent"
          >
            <span className="material-icons-round text-[16px]">done_all</span> Approve All
          </button>
        </div>
      </div>

      {/* Notification bar */}
      <div className="flex items-center gap-3 px-5 py-3 rounded-xl mb-7 fade-in" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}>
        <span className="material-icons-round text-amber-400 text-[18px]">info</span>
        <p className="text-sm text-amber-200/80">These users have completed self-registration using their whitelisted emails and are awaiting admin approval.</p>
      </div>

      {/* Approval Cards Grid */}
      {loading ? (
        <div className="text-center py-10 text-slate-400 fade-in">Loading pending approvals...</div>
      ) : pendingUsers.length === 0 ? (
        <div className="text-center py-16 card fade-in">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 mx-auto flex items-center justify-center mb-4">
            <span className="material-icons-round text-emerald-400 text-3xl">check_circle</span>
          </div>
          <h2 className="text-xl font-bold text-slate-200">All Caught Up!</h2>
          <p className="text-slate-500 mt-2">There are no pending user approvals at the moment.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
          {pendingUsers.map((user, index) => {
            const name = user.profile?.fullName || user.name || user.email.split('@')[0];
            const dateStr = new Date(user.createdAt).toLocaleDateString();
            
            return (
              <div key={user._id} className="approval-card p-5 fade-in" style={{ animationDelay: `${index * 0.1}s` }}>
                <div className="flex items-center justify-between mb-4">
                  <span className={`badge-${user.role === 'faculty' ? 'violet' : 'blue'} text-xs capitalize`}>{user.role}</span>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <span className="material-icons-round text-[12px]">schedule</span>
                    {dateStr}
                  </span>
                </div>

                <div className="flex flex-col items-center text-center mb-5">
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold text-white mb-3 shadow-lg" style={{ background: getRoleGradient(user.role) }}>
                    {initials(name)}
                  </div>
                  <h3 className="text-lg font-bold text-slate-100">{name}</h3>
                  <p className="text-sm text-slate-400 mt-0.5">{user.email}</p>
                </div>

                <div className="space-y-2 mb-4 p-3 rounded-xl" style={{ background: 'rgba(15,23,42,0.5)' }}>
                  {user.role === 'student' ? (
                    <>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 flex items-center gap-1"><span className="material-icons-round text-[12px]">badge</span> Roll No.</span>
                        <span className="text-slate-300 font-semibold">{user.studentId || '—'}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs border-t border-slate-800/50 pt-2">
                        <span className="text-slate-500 flex items-center gap-1"><span class="material-icons-round text-[12px]">account_tree</span> Branch</span>
                        <span className="text-slate-300 font-semibold">{user.department || '—'}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs border-t border-slate-800/50 pt-2">
                        <span className="text-slate-500 flex items-center gap-1"><span className="material-icons-round text-[12px]">school</span> Year</span>
                        <span className="text-slate-300 font-semibold">Year {user.year || '—'}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 flex items-center gap-1"><span className="material-icons-round text-[12px]">badge</span> Emp. ID</span>
                        <span className="text-slate-300 font-semibold">{user.facultyId || '—'}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs border-t border-slate-800/50 pt-2">
                        <span className="text-slate-500 flex items-center gap-1"><span className="material-icons-round text-[12px]">domain</span> Department</span>
                        <span className="text-slate-300 font-semibold">{user.department || '—'}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs border-t border-slate-800/50 pt-2">
                        <span className="text-slate-500 flex items-center gap-1"><span className="material-icons-round text-[12px]">work</span> Designation</span>
                        <span className="text-slate-300 font-semibold">{user.designation || '—'}</span>
                      </div>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 mb-4 px-2">
                  <span className="material-icons-round text-emerald-400 text-[14px]">verified</span>
                  <span className="text-xs text-emerald-400 font-medium">Registered via whitelist</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => handleApprove(user._id)} className="btn-approve">
                    <span className="material-icons-round text-[16px]">check_circle</span> Approve
                  </button>
                  <button onClick={() => handleReject(user._id)} className="btn-reject">
                    <span className="material-icons-round text-[16px]">cancel</span> Reject
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Note */}
      <div className="flex items-center gap-3 px-5 py-4 rounded-xl fade-in" style={{ background: 'rgba(30,41,59,0.4)', border: '1px solid rgba(148,163,184,0.08)' }}>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(16,185,129,0.1)' }}>
          <span className="material-icons-round text-emerald-400 text-[18px]">flash_on</span>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-300">Instant Access on Approval</p>
          <p className="text-xs text-slate-500 mt-0.5">Once approved, users can log in immediately with their registered credentials. Rejected users will be notified by email.</p>
        </div>
      </div>
    </div>
  );
};

export default AdminPendingApprovals;
