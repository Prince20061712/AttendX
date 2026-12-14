import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Mail } from 'lucide-react';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { api } from '../../services/api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = async event => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const response = await api.post('/auth/forgot-password', { email: email.trim() });
      if (!response.success) {
        throw new Error(response.message || 'Unable to request a password reset.');
      }
      setMessage(response.message || 'If this email exists, a reset link has been sent.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to request a password reset.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ChassisLayout
      title="Reset your password"
      subtitle="Request a secure password reset link for your account."
    >
      <div className="mx-auto max-w-md space-y-5">
        {error && (
          <div role="alert" className="flex items-center gap-3 rounded-2xl bg-error-container p-4 text-sm text-on-error-container">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
          </div>
        )}
        {message && (
          <p role="status" className="rounded-2xl border border-secondary/30 bg-secondary-container p-4 text-sm text-on-surface">
            {message}
          </p>
        )}

        <form onSubmit={handleSubmit} className="card-white space-y-5 p-6 shadow-card">
          <label className="block text-sm font-semibold text-primary">
            Institutional email
            <span className="relative mt-2 block">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                className="w-full rounded-xl border border-surface-container-high bg-surface-container-low py-3 pl-10 pr-4 text-sm"
                placeholder="name@university.edu"
              />
            </span>
          </label>
          <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
            {loading ? 'Sending request…' : 'Send reset link'}
          </button>
          <p className="text-center text-sm text-on-surface-variant">
            Remembered your password? <Link to="/login" className="font-bold text-primary underline">Sign in</Link>
          </p>
        </form>
      </div>
    </ChassisLayout>
  );
}

export default ForgotPasswordPage;
