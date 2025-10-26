import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Login from '../components/auth/Login';
import authService from '../services/auth';
import './LoginPage.css';

const LoginPage = (props) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [systemStatus, setSystemStatus] = useState('All systems operational');
  const navigate = useNavigate();

  useEffect(() => {
    // Simulate system status check
    const checkSystemStatus = () => {
      setSystemStatus('All systems operational');
    };
    
    checkSystemStatus();
  }, []);

  const handleLogin = async (credentials) => {
    try {
      setLoading(true);
      setError('');

      const response = await authService.login(credentials);
      
      if (response && response.success) {
        const token = authService.getToken();
        const user = authService.getCurrentUser();
        
        if (token && user) {
          if (props.onLogin) {
            props.onLogin(user);
          }
          
          const redirectPath = `/${user.role}`;
          navigate(redirectPath, { replace: true });
          
        } else {
          throw new Error('Authentication data not stored properly');
        }
        
      } else {
        throw new Error(response?.message || 'Login failed');
      }
    } catch (error) {
      setError(error.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      {/* Animated background particles */}
      <div className="login-particles">
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
        <div className="particle"></div>
      </div>

      {/* Brand header */}
      <div className="login-brand">
        <div className="brand-logo"></div>
        <div className="brand-text">Smart Attendance</div>
        <div className="brand-tagline">Enterprise Access Portal</div>
      </div>

      {/* System status */}
      <div className="login-status">
        <div className="status-indicator">
          <div className="status-dot"></div>
          <span>{systemStatus}</span>
        </div>
      </div>

      {/* Main content */}
      <div className="login-content">
        <Login 
          onLogin={handleLogin}
          loading={loading}
          error={error}
        />
      </div>

      {/* Security badge */}
      <div className="security-badge">
        <span className="security-icon">🔒</span>
        <span>256-bit SSL Encryption</span>
      </div>

      {/* Loading overlay */}
      {loading && (
        <div className="login-loading">
          <div className="loading-spinner"></div>
          <div className="loading-text">Authenticating...</div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;