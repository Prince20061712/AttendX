import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, RotateCw, XCircle } from 'lucide-react';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { api } from '../../services/api';

export function EmailVerificationPage() {
  const { token } = useParams();
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('Verifying your email link…');

  const verifyEmail = useCallback(async () => {
    setStatus('loading');
    setMessage('Verifying your email link…');
    try {
      const response = await api.get(`/auth/verify-email/${encodeURIComponent(token || '')}`);
      if (!response.success) {
        throw new Error(response.message || 'Email verification failed.');
      }
      setMessage(response.message || 'Your email has been verified.');
      setStatus('success');
    } catch (error) {
      setMessage(error.message || 'This verification link is invalid or has expired.');
      setStatus('error');
    }
  }, [token]);

  useEffect(() => {
    verifyEmail();
  }, [verifyEmail]);

  return (
    <ChassisLayout
      title="Email verification"
      subtitle="Confirm your institutional email address to finish account setup."
    >
      <section className="card-white mx-auto max-w-lg space-y-4 p-7 text-center shadow-card">
        {status === 'success' ? (
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" aria-hidden="true" />
        ) : status === 'error' ? (
          <XCircle className="mx-auto h-10 w-10 text-error" aria-hidden="true" />
        ) : (
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        )}
        <h2 className="text-xl font-bold text-primary">
          {status === 'success' ? 'Email verified' : status === 'error' ? 'Verification failed' : 'Checking link'}
        </h2>
        <p role={status === 'error' ? 'alert' : 'status'} className="text-sm text-on-surface-variant">
          {message}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {status === 'error' && (
            <button type="button" onClick={verifyEmail} className="btn-secondary inline-flex items-center gap-2 text-sm">
              <RotateCw className="h-4 w-4" />
              Retry
            </button>
          )}
          <Link to="/login" className="btn-primary text-sm">
            Go to sign in
          </Link>
        </div>
      </section>
    </ChassisLayout>
  );
}

export default EmailVerificationPage;
