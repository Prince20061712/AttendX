import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

// Import components
import LoginPage from './pages/LoginPage';
import AdminPage from './pages/AdminPage';
import FacultyPage from './pages/FacultyPage';
import StudentPage from './pages/StudentPage';
import { authService, checkServerHealth, testAuthEndpoint } from './services/api';

// Loading Spinner Component
const LoadingSpinner = ({ size = 'medium' }) => (
  <div className={`spinner spinner-${size}`}>
    <div className="spinner-circle"></div>
  </div>
);

// Protected Route Component
const ProtectedRoute = ({ children, requiredRole }) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        if (!authService.isAuthenticated()) {
          setIsAuthorized(false);
          setAuthChecked(true);
          return;
        }

        // Verify token with server
        try {
          const verification = await authService.verifyToken();
          if (!verification.success) {
            throw new Error('Token verification failed');
          }
          setUser(verification.user);
          setIsAuthorized(!requiredRole || verification.user.role === requiredRole);
        } catch (verifyError) {
          console.error('❌ Token verification failed:', verifyError);
          authService.logout();
          setIsAuthorized(false);
        }
      } catch (error) {
        console.error('🔐 Auth check failed:', error);
        authService.logout();
        setIsAuthorized(false);
      } finally {
        setAuthChecked(true);
      }
    };

    checkAuth();
  }, [requiredRole]);

  if (!authChecked) {
    return (
      <div className="app-loading">
        <LoadingSpinner size="large" />
        <p>Checking authentication...</p>
      </div>
    );
  }

  if (!isAuthorized) {
    return <Navigate to="/login" replace />;
  }

  return React.cloneElement(children, { user });
};

// Public Route Component
const PublicRoute = ({ children }) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        if (!authService.isAuthenticated()) {
          setIsAuthenticated(false);
          setAuthChecked(true);
          return;
        }

        try {
          const verification = await authService.verifyToken();
          if (!verification.success) {
            throw new Error('Token verification failed');
          }
          setIsAuthenticated(true);
        } catch (verifyError) {
          console.log('❌ Token invalid, clearing auth');
          authService.logout();
          setIsAuthenticated(false);
        }
      } catch (error) {
        console.error('❌ Public route auth check failed:', error);
        authService.logout();
        setIsAuthenticated(false);
      } finally {
        setAuthChecked(true);
      }
    };

    checkAuth();
  }, []);

  if (!authChecked) {
    return (
      <div className="app-loading">
        <LoadingSpinner size="large" />
        <p>Checking session...</p>
      </div>
    );
  }

  if (isAuthenticated) {
    const user = authService.getCurrentUser();
    return <Navigate to={`/${user.role}/dashboard`} replace />;
  }

  return children;
};

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [serverStatus, setServerStatus] = useState('checking');
  const [serverMessage, setServerMessage] = useState('');

  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('🚀 Initializing Smart Attendance System...');
        
        // Check server health with multiple endpoints
        try {
          const health = await checkServerHealth();
          setServerStatus('online');
          setServerMessage('Server is running correctly');
          console.log('✅ Server is online:', health);
        } catch (healthError) {
          // Try alternative endpoints
          try {
            await testAuthEndpoint();
            setServerStatus('online');
            setServerMessage('Server is running (auth endpoint working)');
          } catch (authError) {
            setServerStatus('offline');
            
            if (healthError.code === 'ENDPOINT_NOT_FOUND') {
              setServerMessage('Server is running but health endpoint not found');
            } else if (healthError.code === 'NETWORK_ERROR') {
              setServerMessage('Cannot connect to server. Make sure it\'s running on port 5001');
            } else {
              setServerMessage('Server connection failed: ' + healthError.message);
            }
            
            console.error('❌ Server is offline:', healthError.message);
          }
        }

        // Check existing authentication
        if (authService.isAuthenticated()) {
          try {
            const verification = await authService.verifyToken();
            if (verification.success) {
              const userData = authService.getCurrentUser();
              console.log('👤 App initialized with user:', userData);
              setUser(userData);
            } else {
              authService.logout();
            }
          } catch (verifyError) {
            console.error('❌ Token verification error:', verifyError);
            authService.logout();
          }
        } else {
          console.log('👤 No authenticated user found');
        }
      } catch (error) {
        console.error('❌ App initialization failed:', error);
        authService.logout();
      } finally {
        setLoading(false);
      }
    };

    initializeApp();
  }, []);

  const handleLogin = (userData) => {
    console.log('✅ Login successful in App:', userData);
    setUser(userData);
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.error('❌ Logout error:', error);
    } finally {
      setUser(null);
      window.location.href = '/login';
    }
  };

  if (loading) {
    return (
      <div className="app-loading">
        <LoadingSpinner size="large" />
        <p>Initializing Smart Attendance System...</p>
        <p style={{ color: '#666', fontSize: '14px', marginTop: '10px' }}>
          Checking server connection...
        </p>
      </div>
    );
  }

  return (
    <Router>
      <div className="App">
        {/* Server Status Warning */}
        {serverStatus !== 'online' && (
          <div style={{
            background: '#fee2e2',
            border: '1px solid #fecaca',
            color: '#dc2626',
            padding: '12px',
            textAlign: 'center',
            fontSize: '14px'
          }}>
            <strong>⚠️ Server Connection Issue</strong>
            <p style={{ margin: '5px 0 0 0' }}>{serverMessage}</p>
            <div style={{ marginTop: '8px', fontSize: '12px' }}>
              <strong>Quick fix:</strong> Run <code>npm start</code> in your server directory
            </div>
          </div>
        )}

        <Routes>
          {/* Public Route - Login Page */}
          <Route 
            path="/login" 
            element={
              <PublicRoute>
                <LoginPage onLogin={handleLogin} serverStatus={serverStatus} />
              </PublicRoute>
            } 
          />

          {/* Protected Admin Routes */}
          <Route 
            path="/admin/*" 
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminPage user={user} onLogout={handleLogout} />
              </ProtectedRoute>
            } 
          />

          {/* Protected Faculty Routes */}
          <Route 
            path="/faculty/*" 
            element={
              <ProtectedRoute requiredRole="faculty">
                <FacultyPage user={user} onLogout={handleLogout} />
              </ProtectedRoute>
            } 
          />

          {/* Protected Student Routes */}
          <Route 
            path="/student/*" 
            element={
              <ProtectedRoute requiredRole="student">
                <StudentPage user={user} onLogout={handleLogout} />
              </ProtectedRoute>
            } 
          />

          {/* Default Route */}
          <Route 
            path="/" 
            element={<Navigate to="/login" replace />} 
          />

          {/* Quick Access Routes */}
          <Route 
            path="/dashboard" 
            element={
              user ? (
                <Navigate to={`/${user.role}/dashboard`} replace />
              ) : (
                <Navigate to="/login" replace />
              )
            } 
          />

          {/* 404 Page */}
          <Route 
            path="*" 
            element={
              <div style={{ 
                padding: '50px', 
                textAlign: 'center',
                fontFamily: 'Arial, sans-serif'
              }}>
                <h2>404 - Page Not Found</h2>
                <p>The page you're looking for doesn't exist.</p>
                <button 
                  onClick={() => window.location.href = '/login'}
                  style={{
                    padding: '10px 20px',
                    backgroundColor: '#1976d2',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    margin: '5px'
                  }}
                >
                  Go to Login
                </button>
              </div>
            } 
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;