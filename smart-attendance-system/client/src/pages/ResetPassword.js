import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import './AuthPages.css';

const getStrength = (pwd) => {
  let s = 0;
  if (pwd.length >= 8) s++;
  if (/[A-Z]/.test(pwd)) s++;
  if (/[0-9]/.test(pwd)) s++;
  if (/[^A-Za-z0-9]/.test(pwd)) s++;
  if (pwd.length >= 12) s++;
  return s;
};
const strengthLabel = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
const strengthColor = ['', '#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981'];

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [strength, setStrength] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [tokenInvalid, setTokenInvalid] = useState(false);

  const handlePwdChange = (e) => {
    setPassword(e.target.value);
    setStrength(getStrength(e.target.value));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password || !confirm) { setError('Both fields are required'); return; }
    if (password !== confirm) { setError('Passwords do not match'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }

    setLoading(true);
    setError('');
    try {
      await axios.post(`http://localhost:5001/api/auth/reset-password/${token}`, { password });
      setSuccess(true);
      setTimeout(() => navigate('/login', { state: { message: 'Password reset successful! Please login.' } }), 3000);
    } catch (err) {
      const data = err.response?.data;
      if (data?.code === 'INVALID_TOKEN') setTokenInvalid(true);
      else setError(data?.message || 'Reset failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (tokenInvalid) return (
    <div className="auth-page">
      <div className="auth-bg"><div className="auth-blob ab-1" /><div className="auth-blob ab-2" /></div>
      <div className="auth-card">
        <div className="auth-icon">⛔</div>
        <h1>Link Expired</h1>
        <p className="auth-sub">This password reset link is invalid or has expired. Please request a new one.</p>
        <Link to="/forgot-password" className="auth-btn" style={{display:'inline-block',textAlign:'center',marginTop:'8px'}}>Request New Link</Link>
      </div>
    </div>
  );

  if (success) return (
    <div className="auth-page">
      <div className="auth-bg"><div className="auth-blob ab-1" /><div className="auth-blob ab-2" /></div>
      <div className="auth-card">
        <div className="auth-success-icon" style={{fontSize:'64px',marginBottom:'20px'}}>✅</div>
        <h1>Password Reset!</h1>
        <p className="auth-sub">Your password has been reset successfully. Redirecting to login...</p>
        <div className="auth-spinner" style={{margin:'20px auto', display:'block'}} />
      </div>
    </div>
  );

  return (
    <div className="auth-page">
      <div className="auth-bg">
        <div className="auth-blob ab-1" />
        <div className="auth-blob ab-2" />
      </div>
      <div className="auth-card">
        <div className="auth-icon">🔐</div>
        <h1>Reset Password</h1>
        <p className="auth-sub">Enter your new password below.</p>

        {error && <div className="auth-alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="auth-field">
            <label>New Password</label>
            <div className="auth-input-wrap">
              <span className="auth-field-icon">🔑</span>
              <input
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={handlePwdChange}
                placeholder="Min. 6 characters"
                required
                autoFocus
              />
              <button type="button" className="auth-toggle-pwd" onClick={() => setShowPwd(!showPwd)}>
                {showPwd ? '🙈' : '👁️'}
              </button>
            </div>
            {password && (
              <div className="auth-strength">
                <div className="auth-strength-bar" style={{ width: `${(strength / 5) * 100}%`, background: strengthColor[strength] }} />
                <span style={{ color: strengthColor[strength], fontSize: '11px', fontWeight: 600 }}>{strengthLabel[strength]}</span>
              </div>
            )}
          </div>

          <div className="auth-field">
            <label>Confirm New Password</label>
            <div className="auth-input-wrap">
              <span className="auth-field-icon">🔑</span>
              <input
                type="password"
                value={confirm}
                onChange={e => { setConfirm(e.target.value); setError(''); }}
                placeholder="Repeat your password"
                required
                className={confirm && password !== confirm ? 'input-mismatch' : ''}
              />
            </div>
            {confirm && password !== confirm && <p className="auth-field-error">Passwords do not match</p>}
          </div>

          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? <span className="auth-spinner" /> : 'Reset Password'}
          </button>
        </form>
        <Link to="/login" className="auth-back-link">← Back to Login</Link>
      </div>
    </div>
  );
};

export default ResetPassword;
