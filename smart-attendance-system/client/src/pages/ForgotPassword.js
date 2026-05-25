import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './AuthPages.css';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const startCooldown = () => {
    let seconds = 60;
    setCooldown(seconds);
    const interval = setInterval(() => {
      seconds -= 1;
      setCooldown(seconds);
      if (seconds <= 0) clearInterval(interval);
    }, 1000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) { setError('Please enter your email address'); return; }
    setLoading(true);
    setError('');
    try {
      await axios.post('http://localhost:5001/api/auth/forgot-password', { email });
      setSent(true);
      startCooldown();
    } catch (err) {
      if (err.response?.status === 429) {
        setError('Please wait 60 seconds before requesting another reset email.');
        startCooldown();
      } else {
        setError(err.response?.data?.message || 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setLoading(true);
    try {
      await axios.post('http://localhost:5001/api/auth/forgot-password', { email });
      startCooldown();
    } catch {
      setError('Failed to resend. Try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-bg">
        <div className="auth-blob ab-1" />
        <div className="auth-blob ab-2" />
      </div>
      <div className="auth-card">
        {!sent ? (
          <>
            <div className="auth-icon">🔑</div>
            <h1>Forgot Password?</h1>
            <p className="auth-sub">Enter your email address and we'll send you a link to reset your password.</p>

            {error && <div className="auth-alert alert-error">{error}</div>}

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="auth-field">
                <label>Email Address</label>
                <div className="auth-input-wrap">
                  <span className="auth-field-icon">✉</span>
                  <input
                    type="email"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setError(''); }}
                    placeholder="your@email.com"
                    required
                    autoFocus
                  />
                </div>
              </div>

              <button type="submit" className="auth-btn" disabled={loading || cooldown > 0}>
                {loading ? <span className="auth-spinner" /> : cooldown > 0 ? `Wait ${cooldown}s` : 'Send Reset Link'}
              </button>
            </form>

            <Link to="/login" className="auth-back-link">← Back to Login</Link>
          </>
        ) : (
          <div className="auth-success">
            <div className="auth-success-icon">📧</div>
            <h1>Check Your Email</h1>
            <p>We've sent a password reset link to:</p>
            <div className="auth-email-badge">{email}</div>
            <p className="auth-note">The link expires in 1 hour. Check your spam folder if you don't see it.</p>
            <div className="auth-success-actions">
              <button
                className="auth-btn-secondary"
                onClick={handleResend}
                disabled={loading || cooldown > 0}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Email'}
              </button>
              <Link to="/login" className="auth-btn">Back to Login</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ForgotPassword;
