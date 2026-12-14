import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, FileText, X } from 'lucide-react';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { api } from '../../services/api';

const STATUS_FILTERS = ['ALL', 'PRESENT', 'ABSENT', 'EXCUSED'];

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—';
}

function verificationLabels(record) {
  const methods = record.verificationMethod || {};
  const labels = ['qr', 'face', 'gps']
    .filter(method => methods[method])
    .map(method => method.toUpperCase());
  if (!labels.length && record.source === 'MANUAL') labels.push('MANUAL');
  return labels.length ? labels : ['—'];
}

export function StudentAttendanceHistory() {
  const [history, setHistory] = useState([]);
  const [historyPagination, setHistoryPagination] = useState({ hasMore: false, total: 0 });
  const [corrections, setCorrections] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [historyLimit, setHistoryLimit] = useState(100);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [targetStatus, setTargetStatus] = useState('PRESENT');
  const [reason, setReason] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [historyResponse, correctionResponse] = await Promise.all([
        api.get(`/student/attendance/history?status=${statusFilter}&limit=${historyLimit}`),
        api.get('/attendance/corrections')
      ]);
      const records = historyResponse.data;
      const requests = correctionResponse.data;
      if (!historyResponse.success || !Array.isArray(records) || !correctionResponse.success || !Array.isArray(requests)) {
        throw new Error(historyResponse.message || correctionResponse.message || 'The server returned invalid attendance history.');
      }
      setHistory(records);
      setHistoryPagination(historyResponse.pagination || { hasMore: false, total: records.length });
      setCorrections(requests);
    } catch (requestError) {
      setHistory([]);
      setHistoryPagination({ hasMore: false, total: 0 });
      setCorrections([]);
      setError(requestError.message || 'Unable to load attendance history.');
    } finally {
      setLoading(false);
    }
  }, [historyLimit, statusFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const pendingSessions = useMemo(() => new Set(
    corrections
      .filter(correction => correction.status === 'PENDING')
      .map(correction => String(correction.session?._id || correction.session))
  ), [corrections]);

  const openCorrectionForm = record => {
    setSelectedRecord(record);
    setTargetStatus(record.status === 'PRESENT' ? 'EXCUSED' : 'PRESENT');
    setReason('');
    setNotice('');
    setError('');
  };

  const submitCorrection = async event => {
    event.preventDefault();
    if (!selectedRecord || reason.trim().length < 5) {
      setError('Enter a reason of at least five characters.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const response = await api.post('/attendance/corrections', {
        sessionId: selectedRecord.sessionId,
        targetStatus,
        reason: reason.trim()
      });
      if (!response.success) {
        throw new Error(response.message || 'Unable to submit your correction request.');
      }
      setSelectedRecord(null);
      setNotice('Correction request submitted for review.');
      await fetchData();
    } catch (requestError) {
      setError(requestError.message || 'Unable to submit your correction request.');
    } finally {
      setSaving(false);
    }
  };

  const dateLabel = value => value ? new Date(value).toLocaleDateString() : '—';

  return (
    <ChassisLayout
      title="Attendance history"
      subtitle="Review session-by-session attendance and request corrections to your records."
      heroMetrics={[
        { label: 'Records shown', value: loading ? '…' : String(history.length), sublabel: 'Based on selected filter', badge: statusFilter, icon: FileText },
        { label: 'Pending requests', value: loading ? '…' : String(corrections.filter(item => item.status === 'PENDING').length), sublabel: 'Awaiting administrative review', badge: 'From correction requests', icon: Clock }
      ]}
      actions={
        <button type="button" onClick={fetchData} disabled={loading} className="btn-secondary text-xs disabled:opacity-60">
          Refresh history
        </button>
      }
    >
      <div className="space-y-6">
        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-error-container p-4 text-sm text-on-error-container">
            <span className="inline-flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
            <button type="button" onClick={fetchData} disabled={loading} className="font-bold underline">Retry</button>
          </div>
        )}
        {notice && (
          <p role="status" className="inline-flex items-center gap-2 rounded-2xl border border-secondary/30 bg-secondary-container p-4 text-sm text-on-surface">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            {notice}
          </p>
        )}

        <section className="card-white overflow-hidden shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-container-high p-5">
            <div>
              <h2 className="text-lg font-bold text-primary">Session records</h2>
              <p className="mt-1 text-xs text-on-surface-variant">Absences are shown for finalized sessions in your enrollment.</p>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-primary">
              Status
              <select
                value={statusFilter}
                onChange={event => {
                  setHistoryLimit(100);
                  setStatusFilter(event.target.value);
                }}
                className="rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2 text-sm"
              >
                {STATUS_FILTERS.map(status => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
          </div>

          {loading ? (
            <p className="p-8 text-center text-sm text-on-surface-variant">Loading attendance history…</p>
          ) : history.length === 0 ? (
            <p className="p-8 text-center text-sm text-on-surface-variant">No attendance records match this filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-surface-container-low text-xs text-outline">
                  <tr>
                    <th className="px-5 py-3">Session</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Marked at</th>
                    <th className="px-5 py-3">Verification</th>
                    <th className="px-5 py-3">Correction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container-high text-sm">
                  {history.map(record => {
                    const hasPending = pendingSessions.has(String(record.sessionId));
                    const title = record.subject?.name || 'Class session';
                    return (
                      <tr key={record.id || record.sessionId}>
                        <td className="px-5 py-4">
                          <span className="block font-semibold text-primary">{title}</span>
                          <span className="text-xs text-on-surface-variant">
                            {record.subject?.code || '—'}{record.room ? ` · ${record.room}` : ''}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-on-surface-variant">{dateLabel(record.sessionDate)}</td>
                        <td className="px-5 py-4">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                            record.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-800'
                              : record.status === 'EXCUSED' ? 'bg-secondary-container text-primary'
                                : 'bg-error-container text-on-error-container'
                          }`}>
                            {record.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-xs text-on-surface-variant">{formatDate(record.markedAt)}</td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1">
                            {verificationLabels(record).map(method => (
                              <span key={method} className="rounded-full bg-surface-container-low px-2 py-1 text-[10px] font-semibold text-on-surface-variant">
                                {method}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          {hasPending ? (
                            <span className="text-xs font-semibold text-on-surface-variant">Request pending</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openCorrectionForm(record)}
                              className="text-xs font-bold text-primary underline"
                            >
                              Request correction
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {!loading && historyPagination.hasMore && (
            <div className="border-t border-surface-container-high p-4 text-center">
              <button type="button" onClick={() => setHistoryLimit(value => value + 100)} className="font-bold text-primary underline">
                Load more ({historyPagination.total - history.length} remaining)
              </button>
            </div>
          )}
        </section>

        <section className="card-white p-5 shadow-card">
          <h2 className="text-lg font-bold text-primary">My correction requests</h2>
          {corrections.length === 0 ? (
            <p className="mt-3 rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">
              You have not submitted any correction requests.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-surface-container-high">
              {corrections.map(correction => (
                <li key={correction._id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                  <div>
                    <p className="font-semibold text-primary">
                      {correction.session?.subject?.name || 'Attendance session'} · requested {correction.targetStatus}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      {dateLabel(correction.session?.startedAt || correction.createdAt)} · {correction.reason}
                    </p>
                    {correction.adminNotes && (
                      <p className="mt-1 text-xs text-on-surface-variant">Review note: {correction.adminNotes}</p>
                    )}
                  </div>
                  <span className="rounded-full bg-surface-container-low px-3 py-1 text-xs font-bold text-on-surface-variant">
                    {correction.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="correction-title" className="card-white w-full max-w-lg space-y-5 p-6 shadow-hero">
            <div className="flex items-center justify-between">
              <div>
                <h2 id="correction-title" className="text-lg font-bold text-primary">Request attendance correction</h2>
                <p className="mt-1 text-xs text-on-surface-variant">
                  {selectedRecord.subject?.name || 'Class session'} · {dateLabel(selectedRecord.sessionDate)}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedRecord(null)} aria-label="Close dialog" className="rounded-full p-2 hover:bg-surface-container-low">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={submitCorrection} className="space-y-4">
              <label className="block text-sm font-semibold text-primary">
                Requested status
                <select
                  value={targetStatus}
                  onChange={event => setTargetStatus(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2.5 text-sm"
                >
                  {['PRESENT', 'ABSENT', 'EXCUSED'].map(status => <option key={status} value={status}>{status}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold text-primary">
                Reason (at least five characters)
                <textarea
                  required
                  minLength={5}
                  rows={4}
                  value={reason}
                  onChange={event => setReason(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-surface-container-high bg-surface-container-low p-3 text-sm"
                />
              </label>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setSelectedRecord(null)} className="btn-ghost text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-60">
                  {saving ? 'Submitting…' : 'Submit request'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </ChassisLayout>
  );
}

export default StudentAttendanceHistory;
