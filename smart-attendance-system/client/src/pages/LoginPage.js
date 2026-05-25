import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import authService from '../services/auth';
import './LoginPage.css';

const LoginPage = ({ onLogin, serverStatus }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message] = useState(location.state?.message || '');


  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };


  const handleLogin = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      setError('Please enter your email and password');
      return;
    }
    setLoading(true);
    setError('');


    try {
      // Don't send a role — let the server infer it from the DB (line 470 in authController)
      const result = await authService.login({
        email: formData.email,
        password: formData.password
        // no 'role' field — server auto-sets from user's actual role
      });

      if (result?.success) {
        if (rememberMe) {
          localStorage.setItem('smart_attendance_remember_me', 'true');
        }
        const user = result.user;
        if (onLogin) onLogin(user);
        const role = user.role;
        if (role === 'admin') navigate('/admin');
        else if (role === 'faculty') navigate('/faculty');
        else navigate('/student');
      }

    } catch (err) {
      const errData = err?.data || err;
      const msg = err?.message || errData?.message || '';
      setError(msg || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="login-page">
      {/* Animated Background */}
      <div className="login-bg">
        <div className="login-blob lb-1" />
        <div className="login-blob lb-2" />
        <div className="login-blob lb-3" />
        <div className="grid-overlay" />
      </div>

      <div className="login-container">
        {/* Left panel — branding */}
        <div className="login-left">
          <div className="brand-logo">🎓</div>
          <h1 className="brand-title">Smart<br />Attendance<br />System</h1>
          <p className="brand-sub">Face-verified. Secure. Real-time.</p>
          <div className="brand-features">
            <div className="brand-feature"><span>🔒</span> Secure JWT Authentication</div>
            <div className="brand-feature"><span>📸</span> Face Recognition Anti-Proxy</div>
            <div className="brand-feature"><span>📊</span> Real-time Attendance Tracking</div>
            <div className="brand-feature"><span>✉️</span> Email Verification Required</div>
          </div>
        </div>

        {/* Right panel — form */}
        <div className="login-right">
          <div className="login-card">
            <div className="login-card-header">
              <h2>Welcome Back</h2>
              <p>Sign in to your account</p>
            </div>

            {/* Server offline warning */}
            {serverStatus === 'offline' && (
              <div className="login-alert alert-warning">
                ⚠️ Server is offline — check that it's running on port 5001
              </div>
            )}

            {/* Success message from other pages */}
            {message && <div className="login-alert alert-success">✅ {message}</div>}

            {/* Standard error */}
            {error && <div className="login-alert alert-error">⚠️ {error}</div>}

            <form onSubmit={handleLogin} className="login-form">
              <div className="login-field">
                <label htmlFor="email">Email Address</label>
                <div className="field-wrapper">
                  <span className="field-icon">✉</span>
                  <input
                    id="email"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="your@email.com"
                    autoComplete="email"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div className="login-field">
                <div className="field-label-row">
                  <label htmlFor="password">Password</label>
                  <Link to="/forgot-password" className="forgot-link">Forgot password?</Link>
                </div>
                <div className="field-wrapper">
                  <span className="field-icon">🔑</span>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                  />
                  <button type="button" className="pwd-toggle" onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <div className="login-options">
                <label className="remember-label">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="remember-check"
                  />
                  <span className="remember-custom" />
                  <span>Remember me for 30 days</span>
                </label>
              </div>

              <button type="submit" className="login-submit-btn" disabled={loading}>
                {loading ? (
                  <><span className="login-spinner" /> Signing in...</>
                ) : 'Sign In →'}
              </button>
            </form>

            <div className="login-footer">
              <p>New to the system? <Link to="/register">Create an account</Link></p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;