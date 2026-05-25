import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import './AuthPages.css';

const VerifyEmail = () => {
  const { token } = useParams();
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [message, setMessage] = useState('');

  useEffect(() => {
    const verify = async () => {
      try {
        const res = await axios.get(`http://localhost:5001/api/auth/verify-email/${token}`);
        if (res.data.success) setStatus('success');
        else { setStatus('error'); setMessage(res.data.message); }
      } catch (err) {
        setStatus('error');
        setMessage(err.response?.data?.message || 'Verification failed. The link may be invalid or expired.');
      }
    };
    if (token) verify();
  }, [token]);

  return (
    <div className="auth-page">
      <div className="auth-bg">
        <div className="auth-blob ab-1" />
        <div className="auth-blob ab-2" />
      </div>
      <div className="auth-card">
        {status === 'loading' && (
          <>
            <div className="auth-icon" style={{fontSize:'48px'}}>✉️</div>
            <h1>Verifying Email</h1>
            <p className="auth-sub">Please wait while we verify your email address...</p>
            <div className="verify-loading">
              <div className="verify-spinner" />
            </div>
          </>
        )}

        {status === 'success' && (
          <div className="auth-success">
            <div className="auth-success-icon verify-success-icon">✓</div>
            <h1>Email Verified!</h1>
            <p className="auth-sub">Your email has been verified successfully. You can now log in to your account.</p>
            <Link to="/login" className="auth-btn" style={{display:'inline-block',textAlign:'center',marginTop:'20px'}}>
              Go to Login →
            </Link>
          </div>
        )}

        {status === 'error' && (
          <>
            <div className="auth-icon" style={{fontSize:'48px'}}>❌</div>
            <h1>Verification Failed</h1>
            <p className="auth-sub">{message || 'This verification link is invalid or has expired.'}</p>
            <div className="auth-success-actions" style={{marginTop:'24px'}}>
              <Link to="/login" className="auth-btn-secondary-link">Back to Login</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default VerifyEmail;
