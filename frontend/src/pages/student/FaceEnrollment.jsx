import React, { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { FaceCapture } from '../../components/student/FaceCapture';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

export function FaceEnrollment() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [consentVerified, setConsentVerified] = useState(false);
  const [registered, setRegistered] = useState(Boolean(user?.faceRegistered));

  const handleCapture = useCallback(async ({ descriptor, livenessVerified }) => {
    setSaving(true);
    setError('');

    try {
      const response = await api.post('/auth/register-face', {
        faceData: descriptor,
        livenessVerified,
        consentVerified
      });
      if (!response.success) {
        throw new Error(response.message || 'Face enrollment was not accepted.');
      }

      const updatedUser = { ...user, faceRegistered: true };
      setUser(updatedUser);
      localStorage.setItem('attendx_user', JSON.stringify(updatedUser));
      setRegistered(true);
    } catch (requestError) {
      setError(requestError.message || 'Unable to save face enrollment.');
    } finally {
      setSaving(false);
    }
  }, [consentVerified, setUser, user]);

  return (
    <ChassisLayout
      title="Face enrollment"
      subtitle="Enroll a live face descriptor for biometric attendance verification."
    >
      <div className="mx-auto max-w-2xl space-y-5">
        {registered ? (
          <section className="card-white space-y-4 p-6 text-center shadow-card">
            <h2 className="text-xl font-bold text-primary">Face enrollment complete</h2>
            <p className="text-sm text-on-surface-variant">
              Your live face descriptor is registered. You can now use attendance scanning.
            </p>
            <button type="button" onClick={() => navigate('/student/scan')} className="btn-primary">
              Continue to attendance
            </button>
          </section>
        ) : (
          <section className="card-white space-y-5 p-6 shadow-card">
            <div>
              <h2 className="text-xl font-bold text-primary">Complete the live face challenge</h2>
              <p className="mt-2 text-sm text-on-surface-variant">
                Allow camera access, keep only your face in view, and blink once. Five live samples are
                averaged in this browser; raw camera frames are not uploaded.
              </p>
              <label className="mt-4 flex items-start gap-3 rounded-xl border border-surface-container-high p-3 text-sm text-on-surface">
                <input
                  type="checkbox"
                  checked={consentVerified}
                  onChange={(event) => setConsentVerified(event.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I consent to AttendX storing my facial descriptor for attendance verification.
                  I understand camera frames are processed locally and are not uploaded, my descriptor
                  is retained for up to 365 days by default, and I can withdraw consent and delete it
                  from Profile &amp; Devices.
                </span>
              </label>
            </div>

            {error && (
              <div role="alert" className="rounded-xl bg-error-container p-3 text-sm text-on-error-container">
                {error}
              </div>
            )}

            <FaceCapture disabled={saving || !consentVerified} onComplete={handleCapture} />

            {saving && (
              <p role="status" className="text-sm text-on-surface-variant">
                Saving your face enrollment…
              </p>
            )}

            <div className="flex justify-end">
              <button type="button" onClick={() => navigate('/student')} className="btn-ghost text-sm">
                Back to dashboard
              </button>
            </div>
          </section>
        )}
      </div>
    </ChassisLayout>
  );
}

export default FaceEnrollment;
