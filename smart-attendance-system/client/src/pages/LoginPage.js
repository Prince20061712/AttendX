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

      // FIXED: Wait for the login response
      const response = await authService.login(credentials);
      
      console.log('🔑 Login response in LoginPage:', response);
      
      if (response && response.success) {
        console.log('✅ Login successful, preparing redirect...');
        
        // Verify data is stored
        const token = authService.getToken();
        const user = authService.getCurrentUser();
        
        console.log('📦 Verification - Token:', token ? 'YES' : 'NO');
        console.log('📦 Verification - User:', user ? 'YES' : 'NO');
        console.log('👤 User role:', user?.role);
        
        if (token && user) {
          // Call parent's onLogin to update App state
          if (props.onLogin) {
            console.log('📞 Calling onLogin callback');
            props.onLogin(user);
          }
          
          const redirectPath = `/${user.role}`;
          console.log('🔄 Redirecting to:', redirectPath);
          
          // Use navigate for React Router redirect
          navigate(redirectPath, { replace: true });
          
        } else {
          throw new Error('Authentication data not stored properly');
        }
        
      } else {
        throw new Error(response?.message || 'Login failed - no success flag');
      }
    } catch (error) {
      console.error('❌ Login error in LoginPage:', error);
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
      
      {/* Emergency debug section */}
      <div style={{ 
        textAlign: 'center', 
        marginTop: '30px', 
        padding: '20px',
        border: '2px dashed #dc3545',
        borderRadius: '10px',
        background: '#fff5f5'
      }}>
        <h4>🚨 Debug Panel</h4>
        
        <button 
          onClick={() => {
            console.log('🧪 Testing localStorage...');
            const token = localStorage.getItem('smart_attendance_token');
            const user = localStorage.getItem('smart_attendance_user');
            console.log('Token:', token);
            console.log('User:', user);
            alert(`Token: ${token ? 'YES' : 'NO'}\nUser: ${user ? 'YES' : 'NO'}`);
          }}
          style={{
            margin: '5px',
            padding: '8px 16px',
            background: '#17a2b8',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          Test Storage
        </button>
        
        <button 
          onClick={() => {
            // Force admin login for testing
            localStorage.setItem('smart_attendance_token', 'test-admin-token-123');
            localStorage.setItem('smart_attendance_user', JSON.stringify({
              id: 'test-admin-id',
              email: 'princegupta09372@gmail.com',
              role: 'admin',
              profile: { fullName: 'System Administrator' }
            }));
            console.log('🔄 Force redirecting to /admin');
            window.location.href = '/admin';
          }}
          style={{
            margin: '5px',
            padding: '8px 16px',
            background: '#dc3545',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          Force Go to Admin
        </button>
        
        <button 
          onClick={() => {
            localStorage.clear();
            console.log('🧹 Storage cleared');
            alert('LocalStorage cleared!');
          }}
          style={{
            margin: '5px',
            padding: '8px 16px',
            background: '#6c757d',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          Clear Storage
        </button>
      </div>
    </div>
  );
};

export default LoginPage;