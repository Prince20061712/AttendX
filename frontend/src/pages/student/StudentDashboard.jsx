import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Calendar as CalendarIcon, Clock, FileText, QrCode, Send, ShieldCheck, X } from 'lucide-react';

export function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveType, setLeaveType] = useState('MEDICAL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const fetchStudentData = async () => {
    setLoading(true);
    setDashboardError('');
    try {
      const [subjectResponse, leaveResponse] = await Promise.all([
        api.get('/student/subjects'),
        api.get('/leave/requests')
      ]);

      if (!subjectResponse.success || !leaveResponse.success) {
        throw new Error(subjectResponse.message || leaveResponse.message || 'Unable to load student dashboard data.');
      }

      const rawSubjects = Array.isArray(subjectResponse.data)
        ? subjectResponse.data
        : subjectResponse.data?.subjects;
      const rawLeaves = Array.isArray(leaveResponse.data)
        ? leaveResponse.data
        : leaveResponse.data?.data;
      if (!Array.isArray(rawSubjects) || !Array.isArray(rawLeaves)) {
        throw new Error('The server returned invalid student dashboard data.');
      }

      setSubjects(rawSubjects.map(subject => ({
        ...subject,
        name: subject.subjectName || subject.name || 'Unnamed subject',
        code: subject.subjectCode || subject.code || '—',
        facultyName: subject.facultyName || subject.faculty?.name || 'Not assigned',
        branchName: subject.branch?.name || subject.branch || '—'
      })));
      setLeaves(rawLeaves);
    } catch (error) {
      setSubjects([]);
      setLeaves([]);
      setDashboardError(error.message || 'Unable to load student dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentData();
  }, []);

  const handleApplyLeave = async event => {
    event.preventDefault();
    if (!startDate || !endDate || reason.trim().length < 5) {
      alert('Enter valid dates and a reason of at least five characters.');
      return;
    }

    try {
      setSubmittingLeave(true);
      const response = await api.post('/leave/requests', {
        type: leaveType,
        startDate,
        endDate,
        reason: reason.trim()
      });
      if (!response.success) {
        throw new Error(response.message || 'Failed to submit leave request.');
      }
      setShowLeaveModal(false);
      setReason('');
      setStartDate('');
      setEndDate('');
      await fetchStudentData();
    } catch (error) {
      alert(error.message || 'Failed to submit leave request.');
    } finally {
      setSubmittingLeave(false);
    }
  };

  const dateLabel = value => value ? new Date(value).toLocaleDateString() : '—';

  return (
    <ChassisLayout
      title={`Welcome${user?.name ? `, ${user.name}` : ' to AttendX'}`}
      subtitle="Review your enrolled subjects and leave requests."
      heroMetrics={[
        {
          label: 'Enrolled Subjects',
          value: loading ? '…' : String(subjects.length),
          sublabel: 'Current subject assignments',
          badge: 'From your enrollment',
          icon: Clock
        },
        {
          label: 'Leave Requests',
          value: loading ? '…' : String(leaves.length),
          sublabel: 'Requests on record',
          badge: 'From your requests',
          icon: CalendarIcon
        },
        {
          label: 'Attendance Summary',
          value: 'Unavailable',
          sublabel: 'Attendance totals are not included in the subjects API response.',
          badge: 'No fabricated totals',
          icon: FileText
        }
      ]}
      actions={
        <div className="flex flex-wrap gap-2">
          <button onClick={() => navigate(user?.faceRegistered ? '/student/scan' : '/student/face-enroll')} className="btn-primary text-xs flex items-center gap-2">
            {user?.faceRegistered ? <QrCode className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            {user?.faceRegistered ? 'Scan attendance' : 'Enroll face'}
          </button>
          <button onClick={() => navigate('/student/attendance-history')} className="btn-secondary text-xs flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Attendance history
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {!user?.faceRegistered && (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-secondary/30 bg-secondary-container p-5">
            <div>
              <h2 className="font-bold text-primary">Face enrollment required</h2>
              <p className="mt-1 text-sm text-on-surface-variant">
                Complete a live face challenge before you can mark attendance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/student/face-enroll')}
              className="btn-primary text-xs"
            >
              Start enrollment
            </button>
          </section>
        )}

        {dashboardError && (
          <div role="alert" className="rounded-2xl border border-error/30 bg-error-container p-4 text-sm text-on-error-container flex flex-wrap items-center justify-between gap-3">
            <span>{dashboardError}</span>
            <button onClick={fetchStudentData} disabled={loading} className="font-bold underline disabled:opacity-60">
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <section className="xl:col-span-2 card-white p-6 shadow-card border border-surface-container-high/60">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-xl font-bold text-primary">My subjects</h2>
                <p className="text-xs text-on-surface-variant mt-1">Current teaching assignments from your enrollment.</p>
              </div>
              <button
                onClick={() => navigate(user?.faceRegistered ? '/student/scan' : '/student/face-enroll')}
                className="btn-secondary text-xs flex items-center gap-2"
              >
                {user?.faceRegistered ? <QrCode className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                {user?.faceRegistered ? 'Check in' : 'Enroll face'}
              </button>
            </div>

            {loading ? (
              <p className="rounded-xl bg-surface-container-low p-6 text-center text-sm text-on-surface-variant">
                Loading your subjects…
              </p>
            ) : subjects.length === 0 ? (
              <p className="rounded-xl bg-surface-container-low p-6 text-center text-sm text-on-surface-variant">
                No subjects are currently assigned to your enrollment.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-xs text-outline border-b border-surface-container-high">
                      <th className="pb-3 pr-4">Subject</th>
                      <th className="pb-3 pr-4">Faculty</th>
                      <th className="pb-3 pr-4">Branch</th>
                      <th className="pb-3">Semester</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-high text-sm">
                    {subjects.map((subject, index) => (
                      <tr key={subject.id || subject._id || `${subject.code}-${index}`}>
                        <td className="py-4 pr-4">
                          <span className="block font-bold text-primary">{subject.code} · {subject.name}</span>
                          {subject.academicSession && (
                            <span className="text-xs text-on-surface-variant">{subject.academicSession}</span>
                          )}
                        </td>
                        <td className="py-4 pr-4 text-on-surface-variant">{subject.facultyName}</td>
                        <td className="py-4 pr-4 text-on-surface-variant">{subject.branchName}</td>
                        <td className="py-4 text-on-surface-variant">{subject.semester || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-5 rounded-xl border border-surface-container-high bg-surface-container-low p-4 text-xs text-on-surface-variant">
              Attendance totals by subject are not currently supplied by the student subjects API.
            </div>
          </section>

          <div className="flex flex-col gap-6">
            <section className="card-white p-6 shadow-card border border-surface-container-high/60">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-primary">Leave requests</h2>
                  <p className="text-xs text-on-surface-variant mt-1">Status and dates for your requests.</p>
                </div>
                <button
                  onClick={() => setShowLeaveModal(true)}
                  className="btn-primary text-xs flex items-center gap-1.5"
                >
                  <FileText className="w-4 h-4" />
                  Apply
                </button>
              </div>

              {loading ? (
                <p className="text-sm text-on-surface-variant">Loading leave requests…</p>
              ) : leaves.length === 0 ? (
                <p className="rounded-xl bg-surface-container-low p-5 text-center text-sm text-on-surface-variant">
                  You have no leave requests on record.
                </p>
              ) : (
                <ul className="space-y-3">
                  {leaves.map(leave => (
                    <li key={leave._id} className="rounded-xl bg-surface-container-low p-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-bold text-primary">{leave.type || 'Leave'}</span>
                        <span className="rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant">
                          {leave.status || 'Status unavailable'}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-on-surface-variant">
                        {dateLabel(leave.startDate)} – {dateLabel(leave.endDate)}
                      </p>
                      <p className="mt-2 text-xs text-on-surface">{leave.reason || 'No reason provided.'}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card-white p-6 shadow-card border border-surface-container-high/60">
              <h2 className="text-lg font-bold text-primary">Attendance records</h2>
              <p className="mt-2 text-sm text-on-surface-variant">
                Your attendance percentage and per-subject totals are not available through the current dashboard API.
              </p>
            </section>
          </div>
        </div>
      </div>

      {showLeaveModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="card-white max-w-lg w-full p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-secondary-container flex items-center justify-center text-primary">
                  <CalendarIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-primary">Submit leave request</h3>
                  <p className="text-xs text-on-surface-variant">Your request will be sent for review.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLeaveModal(false)}
                aria-label="Close leave request"
                className="w-8 h-8 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleApplyLeave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-primary mb-1">Leave type</label>
                <select
                  value={leaveType}
                  onChange={event => setLeaveType(event.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs"
                >
                  <option value="MEDICAL">Medical</option>
                  <option value="DUTY">Institutional duty</option>
                  <option value="PERSONAL">Personal</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-primary mb-1">Start date</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={event => setStartDate(event.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-primary mb-1">End date</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={event => setEndDate(event.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary mb-1">Reason (minimum 5 characters)</label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={reason}
                  onChange={event => setReason(event.target.value)}
                  className="w-full p-3 rounded-xl bg-surface-container-low border border-surface-container-high text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container-high">
                <button type="button" onClick={() => setShowLeaveModal(false)} className="btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={submittingLeave} className="btn-primary text-xs flex items-center gap-2">
                  <Send className="w-3.5 h-3.5" />
                  {submittingLeave ? 'Submitting…' : 'Submit request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ChassisLayout>
  );
}
