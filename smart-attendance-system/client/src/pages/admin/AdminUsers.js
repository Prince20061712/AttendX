import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 });

  useEffect(() => {
    fetchUsers();
  }, [pagination.page, roleFilter, statusFilter, searchTerm]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: pagination.page,
        limit: pagination.limit,
        role: roleFilter,
        status: statusFilter,
        search: searchTerm
      }).toString();
      
      const response = await apiFetch(`/api/admin/users?${query}`);
      if (response.data) {
        setUsers(response.data.users || []);
        setPagination(prev => ({
          ...prev,
          total: response.data.pagination?.total || 0,
          page: response.data.pagination?.page || 1
        }));
      }
    } catch (err) {
      console.error('Failed to fetch users', err);
    } finally {
      setLoading(false);
    }
  };

  const initials = (name) => name ? name.substring(0, 2).toUpperCase() : 'U';

  const getRoleBadge = (role) => {
    if (role === 'faculty') return 'badge-violet';
    if (role === 'admin') return 'badge-red';
    return 'badge-blue';
  };

  const getStatusBadge = (status, isPending) => {
    if (isPending) return <span className="badge-amber">Pending</span>;
    if (status === 'locked') return <span className="badge-red">Locked</span>;
    if (status === 'inactive') return <span className="badge-red">Inactive</span>;
    return <span className="badge-green">Active</span>;
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-7 fade-in">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
            <span>Admin</span><span className="material-icons-round text-[12px]">chevron_right</span><span className="text-slate-400">All Users</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">User Management</h1>
          <p className="text-slate-500 text-sm mt-1">{pagination.total} total accounts</p>
        </div>
        <a href="/admin/add-user" className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:-translate-y-0.5" style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', boxShadow: '0 4px 15px rgba(124,58,237,.3)' }}>
          <span className="material-icons-round text-[18px]">person_add</span> Add User
        </a>
      </div>

      {/* Filters */}
      <div className="card p-4 mb-5 flex items-center gap-3 flex-wrap fade-in">
        <div className="flex-1 min-w-[200px] relative">
          <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-[18px]">search</span>
          <input 
            type="text"
            className="input-field w-full pl-9" 
            placeholder="Search by name, email, roll number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select className="input-field w-40" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          <option value="">All Roles</option>
          <option value="student">Student</option>
          <option value="faculty">Faculty</option>
          <option value="admin">Admin</option>
        </select>
        <select className="input-field w-40" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="locked">Locked</option>
        </select>
        <button className="flex items-center gap-2 px-3 py-2 text-sm text-slate-400 border border-slate-700 rounded-xl hover:border-slate-500 transition-colors">
          <span className="material-icons-round text-[16px]">filter_list</span> More Filters
        </button>
      </div>

      {/* Table */}
      <div className="card overflow-hidden fade-in">
        <table className="w-full">
          <thead className="border-b border-slate-700/50">
            <tr className="text-xs text-slate-500">
              <th className="text-left p-4 font-semibold w-12"><input type="checkbox" className="rounded" /></th>
              <th className="text-left p-4 font-semibold">USER</th>
              <th className="text-left p-4 font-semibold">ROLE</th>
              <th className="text-left p-4 font-semibold">ID / ROLL NO</th>
              <th className="text-left p-4 font-semibold">STATUS</th>
              <th className="text-left p-4 font-semibold">LAST LOGIN</th>
              <th className="text-left p-4 font-semibold">FACE</th>
              <th className="text-left p-4 font-semibold">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="text-sm divide-y divide-slate-700/30">
            {loading ? (
              <tr><td colSpan="8" className="p-8 text-center text-slate-400">Loading users...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan="8" className="p-8 text-center text-slate-400">No users found.</td></tr>
            ) : (
              users.map(u => (
                <tr key={u._id} className="table-row">
                  <td className="p-4"><input type="checkbox" className="rounded" /></td>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold bg-blue-500/20 text-blue-400">
                        {initials(u.profile?.fullName || u.name || u.email)}
                      </div>
                      <div>
                        <div className="text-slate-200 font-medium">{u.profile?.fullName || u.name || u.email.split('@')[0]}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4"><span className={getRoleBadge(u.role)}>{u.role}</span></td>
                  <td className="p-4 text-slate-400 font-mono text-xs">{u.studentId || u.facultyId || '—'}</td>
                  <td className="p-4">{getStatusBadge(u.status, u.isPending)}</td>
                  <td className="p-4 text-slate-400">{u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : 'Never'}</td>
                  <td className="p-4">
                    {u.faceDataRegistered ? (
                      <span className="material-icons-round text-emerald-400 text-[18px]">check_circle</span>
                    ) : (
                      <span className="material-icons-round text-slate-600 text-[18px]">remove_circle</span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-1">
                      <button className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors" title="View"><span className="material-icons-round text-[16px]">visibility</span></button>
                      <button className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-violet-400 hover:bg-violet-500/10 transition-colors" title="Edit"><span className="material-icons-round text-[16px]">edit</span></button>
                      <button className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors" title="Block"><span className="material-icons-round text-[16px]">block</span></button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        <div className="flex items-center justify-between p-4 border-t border-slate-700/50">
          <span className="text-sm text-slate-500">
            Showing {users.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0}–
            {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} users
          </span>
          <div className="flex items-center gap-2">
            <button 
              disabled={pagination.page === 1}
              onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 border border-slate-700 hover:border-slate-500 transition-colors disabled:opacity-50"
            >
              <span className="material-icons-round text-[16px]">chevron_left</span>
            </button>
            <button className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm font-semibold" style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
              {pagination.page}
            </button>
            <button 
              disabled={pagination.page * pagination.limit >= pagination.total}
              onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 border border-slate-700 hover:border-slate-500 transition-colors disabled:opacity-50"
            >
              <span className="material-icons-round text-[16px]">chevron_right</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;
