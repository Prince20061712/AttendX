import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, Lock, CheckCircle2 } from 'lucide-react';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { api } from '../../services/api';

export function ResetPasswordPage() {
  const { token } = useParams();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post(`/auth/reset-password/${encodeURIComponent(token || '')}`, { password });
      if (!response.success) {
        throw new Error(response.message || 'Password reset failed.');
      }
      setComplete(true);
    } catch (requestError) {
      setError(requestError.message || 'This reset link is invalid or has expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ChassisLayout
      title="Choose a new password"
      subtitle="Use a strong password of at least eight characters."
    >
      <div className="mx-auto max-w-md space-y-5">
        {error && (
          <div role="alert" className="flex items-center gap-3 rounded-2xl bg-error-container p-4 text-sm text-on-error-container">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
          </div>
        )}

        {complete ? (
          <section className="card-white space-y-4 p-7 text-center shadow-card">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" />
            <h2 className="text-xl font-bold text-primary">Password updated</h2>
            <p role="status" className="text-sm text-on-surface-variant">
              Your password was reset successfully. You can now sign in.
            </p>
            <Link to="/login" className="btn-primary inline-block">Go to sign in</Link>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="card-white space-y-5 p-6 shadow-card">
            <label className="block text-sm font-semibold text-primary">
              New password
              <span className="relative mt-2 block">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-surface-container-high bg-surface-container-low py-3 pl-10 pr-4 text-sm"
                />
              </span>
            </label>
            <label className="block text-sm font-semibold text-primary">
              Confirm new password
              <span className="relative mt-2 block">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={event => setConfirmPassword(event.target.value)}
                  className="w-full rounded-xl border border-surface-container-high bg-surface-container-low py-3 pl-10 pr-4 text-sm"
                />
              </span>
            </label>
            <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
              {loading ? 'Updating password…' : 'Set new password'}
            </button>
            <p className="text-center text-sm text-on-surface-variant">
              Need another link? <Link to="/forgot-password" className="font-bold text-primary underline">Request a reset</Link>
            </p>
          </form>
        )}
      </div>
    </ChassisLayout>
  );
}

export default ResetPasswordPage;
