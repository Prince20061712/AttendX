import React, { useState } from 'react';
import Login from '../components/auth/Login';
import authService from '../services/auth';

const LoginPage = ({ onLogin }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (credentials) => {
    setLoading(true);
    setError('');

    try {
      const result = await authService.login(credentials);
      
      if (result.success) {
        onLogin(result.user);
      } else {
        setError(result.message || 'Login failed');
      }
    } catch (error) {
      setError(error.message || 'An error occurred during login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <Login onLogin={handleLogin} loading={loading} error={error} />
    </div>
  );
};

export default LoginPage;