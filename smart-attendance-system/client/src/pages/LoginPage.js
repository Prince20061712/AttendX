// client/src/pages/LoginPage.js
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Login from '../components/auth/Login';
import authService from '../services/auth';

const LoginPage = (props) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (credentials) => {
    try {
      setLoading(true);
      setError('');
      
      console.log('📧 Login attempt:', { 
        email: credentials.email, 
        role: credentials.role 
      });

      const response = await authService.login(credentials);
      
      if (response.success) {
        console.log('✅ Login successful, redirecting...');
        
        // Store auth data
        localStorage.setItem('token', response.token);
        localStorage.setItem('user', JSON.stringify(response.user));
        
        // Call parent's onLogin to update App state
        if (props.onLogin) {
          props.onLogin(response.user);
        }
        
        // Redirect based on user role
        const redirectPath = `/${response.user.role}/dashboard`;
        console.log('🔄 Redirecting to:', redirectPath);
        navigate(redirectPath);
        
      } else {
        throw new Error(response.message || 'Login failed');
      }
    } catch (error) {
      console.error('❌ Login error:', error);
      setError(error.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <Login 
        onLogin={handleLogin}
        loading={loading}
        error={error}
      />
    </div>
  );
};

export default LoginPage;