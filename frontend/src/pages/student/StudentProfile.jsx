import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, Fingerprint, RotateCw, ShieldAlert, Smartphone } from 'lucide-react';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { api } from '../../services/api';

export function StudentProfile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingFace, setDeletingFace] = useState(false);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/student/profile');
      if (!response.success || !response.data) {
        throw new Error(response.message || 'Unable to load your profile.');
      }
      setProfile(response.data);
    } catch (requestError) {
      setProfile(null);
      setError(requestError.message || 'Unable to load your profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteFaceEnrollment = useCallback(async () => {
    if (!window.confirm('Delete your stored facial descriptor? You will need to enroll again before using face attendance.')) {
      return;
    }
    setDeletingFace(true);
    setError('');
    try {
      const response = await api.delete('/student/face-enrollment');
      if (!response.success) {
        throw new Error(response.message || 'Unable to delete face enrollment.');
      }
      await fetchProfile();
    } catch (requestError) {
      setError(requestError.message || 'Unable to delete face enrollment.');
    } finally {
      setDeletingFace(false);
    }
  }, [fetchProfile]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  return (
    <ChassisLayout
      title="Student profile & devices"
      subtitle="Review your institutional profile, face enrollment, and approved devices."
      actions={
        <button type="button" onClick={fetchProfile} disabled={loading} className="btn-secondary inline-flex items-center gap-2 text-xs disabled:opacity-60">
          <RotateCw className="h-4 w-4" />
          Refresh
        </button>
      }
    >
      <div className="mx-auto max-w-3xl space-y-5">
        {error && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl bg-error-container p-4 text-sm text-on-error-container">
            <span>{error}</span>
            <button type="button" onClick={fetchProfile} disabled={loading} className="font-bold underline">Retry</button>
          </div>
        )}

        {loading ? (
          <p role="status" className="card-white p-8 text-center text-sm text-on-surface-variant">
            Loading profile…
          </p>
        ) : profile ? (
          <>
            <section className="card-white p-6 shadow-card">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary-container text-primary">
                  <Fingerprint className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-primary">{profile.name || 'Student'}</h2>
                  <p className="text-sm text-on-surface-variant">{profile.email}</p>
                </div>
              </div>
              <dl className="mt-6 grid gap-4 border-t border-surface-container-high pt-5 sm:grid-cols-2">
                {[
                  ['Roll number', profile.rollNumber],
                  ['Branch', profile.branch],
                  ['Semester', profile.semester],
                  ['Department', profile.department],
                  ['Phone', profile.phone]
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-outline">{label}</dt>
                    <dd className="mt-1 text-sm font-medium text-on-surface">{value || 'Not provided'}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="card-white p-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Camera className="h-5 w-5 text-primary" />
                  <div>
                    <h2 className="font-bold text-primary">Face enrollment</h2>
                    <p className="text-xs text-on-surface-variant">Required for attendance scanning.</p>
                  </div>
                </div>
                {profile.faceRegistered ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4" />
                      Registered
                    </span>
                    <button
                      type="button"
                      onClick={deleteFaceEnrollment}
                      disabled={deletingFace}
                      className="btn-ghost text-xs text-error disabled:opacity-60"
                    >
                      {deletingFace ? 'Deleting…' : 'Delete'}
                    </button>
                  </div>
                ) : (
                  <Link to="/student/face-enroll" className="btn-primary text-xs">Enroll face</Link>
                )}
              </div>
            </section>

            <section className="card-white p-6 shadow-card">
              <div className="flex items-center gap-3">
                <Smartphone className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="font-bold text-primary">Approved devices</h2>
                  <p className="text-xs text-on-surface-variant">Only approved devices can be used when device trust is enabled.</p>
                </div>
              </div>
              {profile.trustedDevices?.length ? (
                <ul className="mt-4 divide-y divide-surface-container-high">
                  {profile.trustedDevices.map((device, index) => (
                    <li key={`${device.fingerprintSuffix}-${index}`} className="flex flex-wrap items-center justify-between gap-3 py-4">
                      <div>
                        <p className="font-semibold text-primary">{device.deviceName || 'Authorized device'}</p>
                        <p className="mt-1 font-mono text-xs text-on-surface-variant">
                          Device ID ending · {device.fingerprintSuffix || '—'}
                        </p>
                        <p className="mt-1 text-xs text-on-surface-variant">
                          Last used: {device.lastUsedAt ? new Date(device.lastUsedAt).toLocaleString() : 'Not recorded'}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">Approved</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 flex items-center gap-2 rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  No approved devices are registered for your account.
                </p>
              )}
            </section>
          </>
        ) : null}
      </div>
    </ChassisLayout>
  );
}

export default StudentProfile;
