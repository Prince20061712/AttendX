import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { StatDisplay } from '../../components/common/StatDisplay';
import { api } from '../../services/api';
import { 
  Users, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Download, 
  Lock, 
  ArrowLeft,
  Search,
  ShieldCheck,
  RefreshCw,
  Edit3,
  X,
  Send
} from 'lucide-react';

export function LiveMonitoring() {
  const { sessionId } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [stats, setStats] = useState({ totalExpected: 0, presentCount: 0, absentCount: 0, attendanceRate: 0 });
  const [roster, setRoster] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [finalizing, setFinalizing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [monitoringError, setMonitoringError] = useState(null);

  // Correction Request Modal
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [selectedStudentRecord, setSelectedStudentRecord] = useState(null);
  const [targetStatus, setTargetStatus] = useState('PRESENT');
  const [correctionReason, setCorrectionReason] = useState('');
  const [submittingCorrection, setSubmittingCorrection] = useState(false);

  const fetchRosterData = async () => {
    try {
      const [summaryRes, firstRosterRes] = await Promise.all([
        api.get(`/faculty/sessions/${sessionId}/monitor`),
        api.get(`/faculty/sessions/${sessionId}/students?page=1&limit=100`)
      ]);

      if (!summaryRes.success || !summaryRes.data?.summary || !firstRosterRes.success || !firstRosterRes.data) {
        throw new Error('The monitoring response was incomplete.');
      }

      const summary = summaryRes.data.summary;
      const rosterData = firstRosterRes.data;
      const students = rosterData.students || [];
      const totalPages = Number(rosterData.pagination?.pages) || 1;

      for (let page = 2; page <= totalPages; page += 1) {
        const pageRes = await api.get(`/faculty/sessions/${sessionId}/students?page=${page}&limit=100`);
        if (!pageRes.success || !pageRes.data) {
          throw new Error('Unable to load the complete student roster.');
        }
        students.push(...(pageRes.data.students || []));
      }

      setSession(summaryRes.data.session);
      setStats({
        totalExpected: summary.expected,
        presentCount: summary.present,
        absentCount: summary.absent,
        attendanceRate: summary.attendancePercentage
      });
      setRoster(students);
      setMonitoringError(null);
    } catch (err) {
      console.error('Failed to load roster:', err);
      setMonitoringError(err.message || 'Failed to load live attendance data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRosterData();
    const interval = setInterval(fetchRosterData, 3000);
    return () => clearInterval(interval);
  }, [sessionId]);

  const handleFinalize = async () => {
    if (!window.confirm('Are you sure you want to finalize this attendance session? All unrecorded students will be marked ABSENT and the session will be permanently locked.')) {
      return;
    }
    try {
      setFinalizing(true);
      const res = await api.post(`/faculty/sessions/${sessionId}/finalize`, {});
      if (res.success) {
        alert('Attendance session successfully finalized!');
        fetchRosterData();
      }
    } catch (err) {
      alert(err.message || 'Finalization failed');
    } finally {
      setFinalizing(false);
    }
  };

  const handleExportCSV = async () => {
    const token = localStorage.getItem('attendx_token');
    if (!token) {
      setMonitoringError('You must be signed in to export attendance.');
      return;
    }

    try {
      setExporting(true);
      const response = await fetch(`/api/v1/faculty/sessions/${sessionId}/export`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.error?.message || `CSV export failed (${response.status}).`);
      }

      const objectUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `attendance_${sessionId}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    } catch (err) {
      alert(err.message || 'Failed to export attendance.');
    } finally {
      setExporting(false);
    }
  };

  const handleCorrectionSubmit = async (e) => {
    e?.preventDefault();
    if (!correctionReason || correctionReason.trim().length < 5) {
      alert('Please provide a justification (at least 5 characters)');
      return;
    }
    try {
      setSubmittingCorrection(true);
      const res = await api.post('/faculty/attendance/corrections', {
        sessionId,
        studentId: selectedStudentRecord.student?._id || selectedStudentRecord._id,
        targetStatus,
        reason: correctionReason
      });

      if (res.success) {
        alert('Attendance correction request submitted to Dean Admin!');
        setShowCorrectionModal(false);
        setCorrectionReason('');
        fetchRosterData();
      }
    } catch (err) {
      alert(err.message || 'Failed to submit correction');
    } finally {
      setSubmittingCorrection(false);
    }
  };

  const filteredRoster = roster.filter(record => {
    const student = record.student || record;
    const name = student.name || student.fullName || student.profile?.fullName || '';
    const roll = student.rollNumber || student.profile?.rollNumber || '';
    const matchesSearch = name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          roll.toLowerCase().includes(searchTerm.toLowerCase());
    
    const status = record.status || (record.markedAt ? 'PRESENT' : 'ABSENT');
    if (filter === 'PRESENT') return matchesSearch && status === 'PRESENT';
    if (filter === 'ABSENT') return matchesSearch && status === 'ABSENT';
    return matchesSearch;
  });

  return (
    <ChassisLayout
      title="Live Attendance Telemetry"
      subtitle={`Session: ${session?.subject?.name || 'Course'} • ${session?.room || 'Lecture Hall'}`}
      actions={
        <div className="flex items-center gap-3">
          <button
            onClick={fetchRosterData}
            className="btn-ghost text-xs"
            title="Poll fresh roster data"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <button
            onClick={() => navigate(`/faculty/sessions/${sessionId}/qr`)}
            className="btn-secondary text-xs flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            Projector View
          </button>
        </div>
      }
    >
      <div className="space-y-8">
        {monitoringError && (
          <div role="alert" className="rounded-2xl bg-error-container px-4 py-3 text-sm text-on-error-container">
            {monitoringError}
          </div>
        )}

        {/* Metric Cushions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatDisplay
            label="Attendance Ratio"
            value={`${stats.attendanceRate}%`}
            color={stats.attendanceRate >= 75 ? 'mint' : 'pink'}
            icon={ShieldCheck}
          />
          <StatDisplay
            label="Present Verified"
            value={stats.presentCount}
            unit={`/ ${stats.totalExpected}`}
            color="lavender"
            icon={CheckCircle}
          />
          <StatDisplay
            label="Pending / Absent"
            value={stats.absentCount}
            color="yellow"
            icon={XCircle}
          />
          <StatDisplay
            label="Session Status"
            value={session?.status || 'ACTIVE'}
            color="blue"
            icon={Clock}
          />
        </div>

        {/* Filter Bar & Search Shelf */}
        <div className="card-white p-5 shadow-card border border-surface-container-high/60 flex flex-wrap items-center justify-between gap-4">
          {/* Pill Filter Tabs */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-on-surface-variant mr-1">Filter:</span>
            {['ALL', 'PRESENT', 'ABSENT'].map(tab => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`py-1.5 px-4 rounded-full text-xs font-semibold transition-all ${
                  filter === tab
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-primary'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Search bar */}
          <div className="flex-1 max-w-sm">
            <div className="relative flex items-center">
              <input
                type="text"
                placeholder="Search student or roll number..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-full bg-surface-container-low text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary border border-surface-container-high"
              />
              <Search className="w-4 h-4 text-outline absolute left-3 pointer-events-none" />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              disabled={exporting}
              className="btn-secondary text-xs flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Exporting...' : 'Export CSV'}
            </button>
            {session?.status !== 'FINALIZED' && (
              <button
                onClick={handleFinalize}
                disabled={finalizing}
                className="btn-primary text-xs flex items-center gap-1.5"
              >
                <Lock className="w-4 h-4" />
                {finalizing ? 'Locking...' : 'Finalize Session'}
              </button>
            )}
          </div>
        </div>

        {/* Live Attendance Table Shelf */}
        <div className="card-white p-6 shadow-card border border-surface-container-high/60 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
            <span className="text-base font-bold text-primary flex items-center gap-2">
              <Users className="w-5 h-5 text-secondary" />
              Classroom Roster Telemetry ({filteredRoster.length} students)
            </span>
            <span className="text-xs font-semibold text-emerald-800 bg-secondary-container px-3 py-1 rounded-full">
              Live Polling (3s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-outline text-xs font-semibold border-b border-surface-container-high pb-3">
                  <th className="pb-3">Student Name</th>
                  <th className="pb-3">Roll Number</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Verified At</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-high text-sm">
                {filteredRoster.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-on-surface-variant font-medium">
                      No matching student records found.
                    </td>
                  </tr>
                ) : (
                  filteredRoster.map((record, idx) => {
                    const student = record.student || record;
                    const status = record.status || (record.markedAt ? 'PRESENT' : 'ABSENT');
                    const isPresent = status === 'PRESENT';

                    return (
                      <tr key={record._id || idx} className="hover:bg-surface-container-low transition-colors">
                        <td className="py-3.5 pr-4">
                          <strong className="text-primary">{student.name || student.fullName || student.profile?.fullName || 'Student'}</strong>
                        </td>
                        <td className="py-3.5 pr-4 text-xs font-mono text-on-surface-variant">
                          {student.rollNumber || student.profile?.rollNumber || 'N/A'}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-semibold ${
                            isPresent 
                              ? 'bg-secondary-container text-on-secondary-fixed' 
                              : 'bg-error-container text-on-error-container'
                          }`}>
                            {status}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-on-surface-variant">
                          {record.markedAt ? new Date(record.markedAt).toLocaleTimeString() : '—'}
                        </td>
                        <td className="py-3.5 text-right">
                          <button
                            onClick={() => {
                              setSelectedStudentRecord(record);
                              setTargetStatus(isPresent ? 'ABSENT' : 'PRESENT');
                              setShowCorrectionModal(true);
                            }}
                            className="px-3 py-1 rounded-full bg-surface-container-low text-primary hover:bg-surface-container text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Correct
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ==================== CORRECTION REQUEST MODAL ==================== */}
      {showCorrectionModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="card-white max-w-md w-full p-6 sm:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-secondary-container flex items-center justify-center text-primary">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-primary">Attendance Correction</h3>
                  <p className="text-xs text-on-surface-variant">Petition Dean Admin for exception status</p>
                </div>
              </div>
              <button
                onClick={() => setShowCorrectionModal(false)}
                className="w-8 h-8 rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface-container flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCorrectionSubmit} className="space-y-4">
              <div className="bg-surface-container-low p-3.5 rounded-2xl text-xs space-y-1">
                <div>Student: <strong className="text-primary">{selectedStudentRecord?.student?.name || selectedStudentRecord?.student?.fullName || selectedStudentRecord?.name || selectedStudentRecord?.fullName || 'Selected Student'}</strong></div>
                <div>Roll Number: <strong className="text-secondary">{selectedStudentRecord?.student?.rollNumber || selectedStudentRecord?.rollNumber || 'N/A'}</strong></div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  Target Attendance Status
                </label>
                <select
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-medium text-on-surface focus:outline-none"
                >
                  <option value="PRESENT">Mark as PRESENT (Verified in Person)</option>
                  <option value="ABSENT">Mark as ABSENT (Proxy Detected / Left Early)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  Justification (Mandatory, Min 5 chars)
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Explain why this status should be manually overridden..."
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  className="w-full p-3 rounded-xl bg-surface-container-low border border-surface-container-high text-xs text-on-surface focus:outline-none placeholder:text-outline"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container-high">
                <button
                  type="button"
                  onClick={() => setShowCorrectionModal(false)}
                  className="btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCorrection}
                  className="btn-primary text-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submittingCorrection ? 'Submitting...' : 'Submit to Dean'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ChassisLayout>
  );
}
