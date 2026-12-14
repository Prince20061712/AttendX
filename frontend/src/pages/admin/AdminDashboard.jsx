import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { StatDisplay, DialButton } from '../../components/common/StatDisplay';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { 
  Users, 
  Layers, 
  ShieldCheck, 
  Activity, 
  FileText, 
  RefreshCw,
  Send,
  Calendar,
  Check,
  X,
  AlertTriangle,
  Radio,
  CheckCircle2
} from 'lucide-react';

export function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [branchStats, setBranchStats] = useState([]);
  const [weeklyTrend, setWeeklyTrend] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dispatching, setDispatching] = useState(false);
  const [dashboardError, setDashboardError] = useState('');

  const fetchAdminStats = async () => {
    setLoading(true);
    setDashboardError('');
    try {
      const [dashRes, corrRes, leaveRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/attendance/corrections?status=PENDING'),
        api.get('/leave/requests?status=PENDING')
      ]);

      if (!dashRes.success || !dashRes.data?.stats) {
        throw new Error(dashRes.message || 'Dashboard data is unavailable.');
      }
      if (!corrRes.success || !leaveRes.success) {
        throw new Error(corrRes.message || leaveRes.message || 'Unable to load pending requests.');
      }

      const getList = response => {
        const list = Array.isArray(response.data) ? response.data : response.data?.data;
        if (!Array.isArray(list)) {
          throw new Error('The server returned an invalid dashboard list.');
        }
        return list;
      };

      setStats(dashRes.data.stats);
      setBranchStats(Array.isArray(dashRes.data.branchStats) ? dashRes.data.branchStats : []);
      setWeeklyTrend(Array.isArray(dashRes.data.weeklyTrend) ? dashRes.data.weeklyTrend : []);
      setRecentActivities(Array.isArray(dashRes.data.recentActivities) ? dashRes.data.recentActivities : []);
      setCorrections(getList(corrRes));
      setLeaves(getList(leaveRes));
    } catch (err) {
      setStats(null);
      setBranchStats([]);
      setWeeklyTrend([]);
      setRecentActivities([]);
      setCorrections([]);
      setLeaves([]);
      setDashboardError(err.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminStats();
  }, []);

  const handleReviewCorrection = async (id, status) => {
    try {
      const res = await api.patch(`/attendance/corrections/${id}`, {
        status,
        adminNotes: `Reviewed and ${status.toLowerCase()} by Dean Admin`
      });
      if (res.success) {
        alert(`Correction request ${status.toLowerCase()} successfully`);
        fetchAdminStats();
      }
    } catch (err) {
      alert(err.message || 'Failed to review correction');
    }
  };

  const handleReviewLeave = async (id, status) => {
    try {
      const res = await api.patch(`/leave/requests/${id}`, {
        status,
        remarks: `Reviewed and ${status.toLowerCase()} by Dean Admin`
      });
      if (res.success) {
        alert(`Leave application ${status.toLowerCase()} successfully`);
        fetchAdminStats();
      }
    } catch (err) {
      alert(err.message || 'Failed to review leave application');
    }
  };

  const handleDispatchWarnings = async () => {
    if (!window.confirm('Dispatch automated attendance deficit advisories to all students below 75%?')) {
      return;
    }
    try {
      setDispatching(true);
      const res = await api.post('/reports/defaulters/send-warnings', { threshold: 75 });
      alert(res.message || 'Warnings dispatched successfully');
    } catch (err) {
      alert(err.message || 'Failed to dispatch warning emails');
    } finally {
      setDispatching(false);
    }
  };

  return (
    <ChassisLayout
      title="Administrative Command"
      subtitle={`Operator: ${user?.name || 'Dean Administrator'} • Institutional Telemetry & Policy Control`}
      heroMetrics={[
        {
          label: 'Enrolled Users',
          value: loading ? '…' : String(stats?.totalUsers ?? 0),
          sublabel: `${stats?.totalStudents ?? 0} Students • ${stats?.totalFaculty ?? 0} Faculty`,
          badge: 'Active accounts',
          icon: Users
        },
        {
          label: 'Active Broadcasts',
          value: loading ? '…' : String(stats?.activeSessions ?? 0),
          sublabel: 'Currently active attendance sessions',
          badge: 'Live session count',
          icon: Radio
        },
        {
          label: 'Attendance Rate',
          value: loading ? '…' : `${stats?.attendanceRate ?? 0}%`,
          sublabel: `${stats?.expectedAttendance ?? 0} expected marks in active sessions`,
          badge: 'Active sessions',
          icon: Activity
        }
      ]}
      actions={
        <div className="flex items-center gap-3">
          <button
            onClick={handleDispatchWarnings}
            disabled={dispatching}
            className="btn-primary text-xs flex items-center gap-1.5"
            title="Dispatch attendance warning advisories to students below 75%"
          >
            <Send className="w-4 h-4" />
            {dispatching ? 'Dispatching...' : 'Dispatch Warnings (<75%)'}
          </button>
          <button
            onClick={fetchAdminStats}
            disabled={loading}
            className="btn-secondary text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" />
            {loading ? 'Refreshing...' : 'Refresh Telemetry'}
          </button>
        </div>
      }
    >
      <div className="space-y-8">
        {dashboardError && (
          <div role="alert" className="rounded-2xl border border-error/30 bg-error-container p-4 text-sm text-on-error-container flex flex-wrap items-center justify-between gap-3">
            <span>{dashboardError}</span>
            <button onClick={fetchAdminStats} disabled={loading} className="font-bold underline disabled:opacity-60">
              Retry
            </button>
          </div>
        )}

        {/* Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatDisplay
            label="Enrolled Users"
            value={loading ? '…' : (stats?.totalUsers ?? 0)}
            unit="Accounts"
            icon={Users}
          />
          <StatDisplay
            label="Active Broadcasts"
            value={loading ? '…' : (stats?.activeSessions ?? 0)}
            unit="Rooms"
            icon={Activity}
          />
          <StatDisplay
            label="Attendance Marks Today"
            value={loading ? '…' : (stats?.todayAttendance ?? 0)}
            unit="Records"
            icon={CheckCircle2}
          />
          <StatDisplay
            label="Active Branches"
            value={loading ? '…' : (stats?.totalBranches ?? 0)}
            unit="Branches"
            icon={Layers}
          />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <section className="card-white p-6 shadow-card border border-surface-container-high/60">
            <h3 className="font-bold text-primary">Attendance records this week</h3>
            <p className="text-xs text-on-surface-variant mt-1">Records by marked date (UTC)</p>
            {weeklyTrend.length === 0 ? (
              <p className="mt-6 text-sm text-on-surface-variant">No attendance records for this period.</p>
            ) : (
              <div className="mt-5 space-y-3">
                {weeklyTrend.map(day => {
                  const peak = Math.max(1, ...weeklyTrend.map(item => item.attendance));
                  return (
                    <div key={day.date} className="grid grid-cols-[2.5rem_1fr_2rem] items-center gap-3 text-xs">
                      <span className="text-on-surface-variant">{day.day}</span>
                      <div className="h-2 rounded-full bg-surface-container-high overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${(day.attendance / peak) * 100}%` }} />
                      </div>
                      <span className="text-right font-semibold text-primary">{day.attendance}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card-white p-6 shadow-card border border-surface-container-high/60">
            <h3 className="font-bold text-primary">Branch comparison</h3>
            <p className="text-xs text-on-surface-variant mt-1">Attendance in currently active sessions</p>
            {branchStats.length === 0 ? (
              <p className="mt-6 text-sm text-on-surface-variant">No active branches or session data.</p>
            ) : (
              <div className="mt-5 space-y-4">
                {branchStats.map(branch => (
                  <div key={branch.code || branch.branch}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-primary">{branch.branch}</span>
                      <span className="text-on-surface-variant">{branch.attendancePercentage}% · {branch.studentCount} students</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-surface-container-high overflow-hidden">
                      <div className="h-full rounded-full bg-secondary" style={{ width: `${Math.min(100, branch.attendancePercentage)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card-white p-6 shadow-card border border-surface-container-high/60">
            <h3 className="font-bold text-primary">Recent activity</h3>
            <p className="text-xs text-on-surface-variant mt-1">Latest audit log entries</p>
            {recentActivities.length === 0 ? (
              <p className="mt-6 text-sm text-on-surface-variant">No recent activity has been recorded.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {recentActivities.map(activity => (
                  <li key={activity.id} className="border-b border-surface-container-high pb-3 last:border-0">
                    <p className="text-xs font-semibold text-primary">{activity.action}</p>
                    <p className="text-xs text-on-surface-variant">{activity.actor} · {activity.entityType || 'System'}</p>
                    <time className="text-[11px] text-outline" dateTime={activity.time}>
                      {activity.time ? new Date(activity.time).toLocaleString() : ''}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Administration Modules Tray */}
        <div className="card-white p-6 sm:p-8 shadow-card border border-surface-container-high/60 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
            <div>
              <h3 className="text-xl font-bold text-primary">Administrative Modules</h3>
              <p className="text-xs text-on-surface-variant font-medium mt-0.5">
                Role-based privileged governance & institutional data management
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-secondary-container text-on-secondary-fixed">
              RBAC Privileged
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Module 1: Users */}
            <div className="bg-surface-container-low p-6 rounded-2xl border border-surface-container-high/60 flex flex-col justify-between hover:border-primary/40 transition-colors">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-secondary bg-secondary-container px-2.5 py-0.5 rounded-full">
                    Module 01
                  </span>
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <h4 className="text-base font-bold text-primary mt-3">User Governance</h4>
                <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed font-medium">
                  Manage whitelist accounts, approve student and faculty registrations, and inspect hardware device bindings.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-surface-container-high flex justify-between items-center text-xs font-semibold text-primary">
                <span className="flex items-center gap-1.5 text-emerald-700">
                  <span className="w-2 h-2 rounded-full bg-emerald-600"></span> Active
                </span>
                <span>{loading ? '…' : (stats?.totalUsers ?? 0)} Total</span>
              </div>
            </div>

            {/* Module 2: Academic Hierarchy */}
            <div className="bg-surface-container-low p-6 rounded-2xl border border-surface-container-high/60 flex flex-col justify-between hover:border-primary/40 transition-colors">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-secondary bg-secondary-container px-2.5 py-0.5 rounded-full">
                    Module 02
                  </span>
                  <Layers className="w-5 h-5 text-primary" />
                </div>
                <h4 className="text-base font-bold text-primary mt-3">Academic Hierarchy</h4>
                <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed font-medium">
                  Configure departments, branches, curriculum subjects, and faculty teaching assignment rosters.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-surface-container-high flex justify-between items-center text-xs font-semibold text-primary">
                <span className="flex items-center gap-1.5 text-secondary">
                  <span className="w-2 h-2 rounded-full bg-secondary"></span> Synchronized
                </span>
                <span>{loading ? '…' : (stats?.totalDepartments ?? 0)} Active departments</span>
              </div>
            </div>

            {/* Module 3: Security & Audit */}
            <div className="bg-surface-container-low p-6 rounded-2xl border border-surface-container-high/60 flex flex-col justify-between hover:border-primary/40 transition-colors">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-secondary bg-secondary-container px-2.5 py-0.5 rounded-full">
                    Module 03
                  </span>
                  <ShieldCheck className="w-5 h-5 text-primary" />
                </div>
                <h4 className="text-base font-bold text-primary mt-3">Audit Ledger</h4>
                <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed font-medium">
                  Inspect immutable tamper-evident logs, anti-proxy violation alerts, and token revocation audit trails.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-surface-container-high flex justify-between items-center text-xs font-semibold text-primary">
                <span className="text-on-surface-variant">Latest audit events</span>
                <span>{recentActivities.length}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Pending Approvals & Exception Overrides Deck */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pending Attendance Corrections */}
          <div className="card-white p-6 shadow-card border border-surface-container-high/60 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center text-primary">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-primary">Correction Requests</h3>
                  <p className="text-[11px] text-on-surface-variant font-medium">Faculty-initiated adjustments</p>
                </div>
              </div>
              <span className="bg-secondary-container text-on-secondary-fixed px-2.5 py-0.5 rounded-full text-xs font-semibold">
                {corrections.length} Pending
              </span>
            </div>

            <div className="space-y-3">
              {corrections.length === 0 ? (
                <div className="p-8 text-center bg-surface-container-low rounded-2xl text-on-surface-variant text-xs font-medium">
                  No pending correction requests at this time.
                </div>
              ) : (
                corrections.map(c => (
                  <div 
                    key={c._id} 
                    className="bg-surface-container-low p-4 rounded-2xl space-y-2.5 border border-surface-container-high"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <strong className="text-primary text-sm">{c.student?.name}</strong>{' '}
                        <span className="text-on-surface-variant font-medium">({c.student?.rollNumber || 'N/A'})</span>
                      </div>
                      <span className="bg-secondary-container text-on-secondary-fixed px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                        Change to {c.targetStatus}
                      </span>
                    </div>

                    <p className="text-xs text-on-surface-variant italic bg-white/70 p-2.5 rounded-xl border border-surface-container-high">
                      "{c.reason}"
                    </p>

                    <div className="flex items-center justify-between pt-2 border-t border-surface-container-high text-xs">
                      <span className="text-[11px] text-on-surface-variant font-medium">
                        By: <strong className="text-primary">{c.requestedBy?.name || 'Faculty'}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleReviewCorrection(c._id, 'APPROVED')}
                          className="btn-primary px-3 py-1 text-xs font-semibold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => handleReviewCorrection(c._id, 'REJECTED')}
                          className="px-3 py-1 rounded-full bg-error-container text-on-error-container hover:opacity-90 text-xs font-semibold flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Pending Leave Requests */}
          <div className="card-white p-6 shadow-card border border-surface-container-high/60 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center text-primary">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-primary">Medical & Duty Leaves</h3>
                  <p className="text-[11px] text-on-surface-variant font-medium">Student excuse petitions</p>
                </div>
              </div>
              <span className="bg-secondary-container text-on-secondary-fixed px-2.5 py-0.5 rounded-full text-xs font-semibold">
                {leaves.length} Pending
              </span>
            </div>

            <div className="space-y-3">
              {leaves.length === 0 ? (
                <div className="p-8 text-center bg-surface-container-low rounded-2xl text-on-surface-variant text-xs font-medium">
                  No pending student leave applications.
                </div>
              ) : (
                leaves.map(l => (
                  <div 
                    key={l._id} 
                    className="bg-surface-container-low p-4 rounded-2xl space-y-2.5 border border-surface-container-high"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <strong className="text-primary text-sm">{l.student?.name}</strong>{' '}
                        <span className="text-on-surface-variant font-medium">({l.student?.rollNumber || 'N/A'})</span>
                      </div>
                      <span className="bg-secondary-container text-on-secondary-fixed px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                        {l.type}
                      </span>
                    </div>

                    <div className="text-[11px] font-semibold text-on-surface-variant">
                      {new Date(l.startDate).toLocaleDateString()} &rarr; {new Date(l.endDate).toLocaleDateString()}
                    </div>

                    <p className="text-xs text-on-surface-variant italic bg-white/70 p-2.5 rounded-xl border border-surface-container-high">
                      "{l.reason}"
                    </p>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container-high">
                      <button
                        onClick={() => handleReviewLeave(l._id, 'APPROVED')}
                        className="btn-primary px-3 py-1 text-xs font-semibold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve & Excuse
                      </button>
                      <button
                        onClick={() => handleReviewLeave(l._id, 'REJECTED')}
                        className="px-3 py-1 rounded-full bg-error-container text-on-error-container hover:opacity-90 text-xs font-semibold flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

      </div>
    </ChassisLayout>
  );
}
