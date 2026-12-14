import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Download, RefreshCw } from 'lucide-react';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { api } from '../../services/api';

export function FacultySessionHistory() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportingId, setExportingId] = useState('');
  const [error, setError] = useState('');

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/faculty/attendance/sessions/history?status=FINALIZED&limit=100');
      if (!response.success || !Array.isArray(response.data)) {
        throw new Error(response.message || 'Unable to load finalized sessions.');
      }
      setSessions(response.data);
    } catch (requestError) {
      setSessions([]);
      setError(requestError.message || 'Unable to load session history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const exportSession = async session => {
    setExportingId(String(session._id));
    setError('');
    try {
      const token = localStorage.getItem('attendx_token');
      const response = await fetch(`/api/v1/faculty/sessions/${session._id}/export`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.message || `Export failed with status ${response.status}`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `attendance_${session._id}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(requestError.message || 'Unable to export attendance.');
    } finally {
      setExportingId('');
    }
  };

  return (
    <ChassisLayout
      title="Session history & reports"
      subtitle="Review finalized attendance sessions and download their verified rosters."
      actions={
        <button type="button" onClick={loadSessions} disabled={loading} className="btn-secondary inline-flex items-center gap-2 text-xs disabled:opacity-60">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      }
    >
      {error && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-error-container p-4 text-sm text-on-error-container">
          <span className="inline-flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
          <button type="button" onClick={loadSessions} className="font-bold underline">Retry</button>
        </div>
      )}
      <section className="card-white overflow-hidden shadow-card">
        {loading ? (
          <p role="status" className="p-8 text-center text-sm text-on-surface-variant">Loading finalized sessions…</p>
        ) : sessions.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-surface-container-low text-xs text-outline">
                <tr><th className="px-5 py-3">Subject</th><th className="px-5 py-3">Branch</th><th className="px-5 py-3">Started</th><th className="px-5 py-3">Ended</th><th className="px-5 py-3">Session</th><th className="px-5 py-3">Report</th></tr>
              </thead>
              <tbody className="divide-y divide-surface-container-high">
                {sessions.map(session => (
                  <tr key={session._id}>
                    <td className="px-5 py-4 font-semibold text-primary">{session.subject?.name || 'Class session'}<span className="block text-xs text-on-surface-variant">{session.subject?.code || '—'}</span></td>
                    <td className="px-5 py-4">{session.branch?.name || '—'}</td>
                    <td className="px-5 py-4 text-xs">{session.startedAt ? new Date(session.startedAt).toLocaleString() : '—'}</td>
                    <td className="px-5 py-4 text-xs">{session.endedAt ? new Date(session.endedAt).toLocaleString() : '—'}</td>
                    <td className="px-5 py-4">{session.status}</td>
                    <td className="px-5 py-4">
                      <button type="button" onClick={() => exportSession(session)} disabled={Boolean(exportingId)} className="btn-secondary inline-flex items-center gap-2 text-xs disabled:opacity-60">
                        <Download className="h-4 w-4" />{exportingId === String(session._id) ? 'Preparing…' : 'Export CSV'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="p-8 text-center text-sm text-on-surface-variant">No finalized sessions are available yet.</p>}
      </section>
    </ChassisLayout>
  );
}

export default FacultySessionHistory;
