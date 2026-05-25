import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

// Import components
import LoginPage from './pages/LoginPage';
import Register from './pages/Register';
import AdminPage from './pages/AdminPage';
import FacultyPage from './pages/FacultyPage';
import StudentPage from './pages/StudentPage';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';
import { authService, checkServerHealth, testAuthEndpoint } from './services/api';

// Loading Spinner Component
const LoadingSpinner = ({ size = 'medium' }) => (
  <div className={`spinner spinner-${size}`}>
    <div className="spinner-circle"></div>
  </div>
);

// Protected Route Component - FIXED VERSION
const ProtectedRoute = ({ children, requiredRole }) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        console.log('🔐 ProtectedRoute: Checking authentication...');

        if (!authService.isAuthenticated()) {
          console.log('❌ ProtectedRoute: No token found');
          setIsAuthorized(false);
          setAuthChecked(true);
          return;
        }

        // Get user from localStorage first (faster)
        const storedUser = authService.getCurrentUser();
        console.log('🔐 ProtectedRoute: Stored user:', storedUser);

        if (storedUser) {
          // Check if role matches
          const roleMatches = !requiredRole || storedUser.role === requiredRole;
          console.log(`🔐 ProtectedRoute: Role check - required: ${requiredRole}, user: ${storedUser.role}, matches: ${roleMatches}`);

          if (roleMatches) {
            setUser(storedUser);
            setIsAuthorized(true);
            setAuthChecked(true);
            return;
          }
        }

        // If role doesn't match or no stored user, try server verification
        try {
          console.log('🔐 ProtectedRoute: Verifying token with server...');
          const verification = await authService.verifyToken();
          console.log('🔐 ProtectedRoute: Server verification response:', verification);

          if (verification.success && verification.user) {
            const roleMatches = !requiredRole || verification.user.role === requiredRole;
            console.log(`🔐 ProtectedRoute: Server role check - matches: ${roleMatches}`);

            if (roleMatches) {
              setUser(verification.user);
              setIsAuthorized(true);
            } else {
              console.log('❌ ProtectedRoute: Role mismatch');
              setIsAuthorized(false);
            }
          } else {
            console.log('❌ ProtectedRoute: Token verification failed');
            authService.logout();
            setIsAuthorized(false);
          }
        } catch (verifyError) {
          console.error('❌ ProtectedRoute: Token verification error:', verifyError);
          authService.logout();
          setIsAuthorized(false);
        }
      } catch (error) {
        console.error('🔐 ProtectedRoute: Auth check failed:', error);
        authService.logout();
        setIsAuthorized(false);
      } finally {
        setAuthChecked(true);
        console.log('🔐 ProtectedRoute: Auth check completed - authorized:', isAuthorized);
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
    console.log('🔐 ProtectedRoute: Not authorized, redirecting to login');
    return <Navigate to="/login" replace />;
  }

  console.log('🔐 ProtectedRoute: Authorized, rendering children');
  return React.cloneElement(children, { user });
};

// Public Route Component - FIXED VERSION
const PublicRoute = ({ children }) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        console.log('🔐 PublicRoute: Checking if user is already authenticated...');

        if (!authService.isAuthenticated()) {
          console.log('🔐 PublicRoute: No authentication found');
          setIsAuthenticated(false);
          setAuthChecked(true);
          return;
        }

        // Get user from localStorage first
        const storedUser = authService.getCurrentUser();
        console.log('🔐 PublicRoute: Found stored user:', storedUser);

        if (storedUser) {
          setUser(storedUser);
          setIsAuthenticated(true);
          setAuthChecked(true);
          return;
        }

        // Fallback to server verification
        try {
          console.log('🔐 PublicRoute: Verifying token with server...');
          const verification = await authService.verifyToken();
          console.log('🔐 PublicRoute: Server verification response:', verification);

          if (verification.success && verification.user) {
            setUser(verification.user);
            setIsAuthenticated(true);
          } else {
            console.log('🔐 PublicRoute: Token invalid, clearing auth');
            authService.logout();
            setIsAuthenticated(false);
          }
        } catch (verifyError) {
          console.log('🔐 PublicRoute: Token verification failed, clearing auth');
          authService.logout();
          setIsAuthenticated(false);
        }
      } catch (error) {
        console.error('🔐 PublicRoute: Auth check failed:', error);
        authService.logout();
        setIsAuthenticated(false);
      } finally {
        setAuthChecked(true);
        console.log('🔐 PublicRoute: Auth check completed - authenticated:', isAuthenticated);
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

  if (isAuthenticated && user) {
    console.log('🔐 PublicRoute: User authenticated, redirecting to:', `/${user.role}/dashboard`);
    return <Navigate to={`/${user.role}/dashboard`} replace />;
  }

  console.log('🔐 PublicRoute: No authentication, showing login page');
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

        // Check existing authentication - SIMPLIFIED VERSION
        if (authService.isAuthenticated()) {
          try {
            const storedUser = authService.getCurrentUser();
            console.log('👤 App initialized with stored user:', storedUser);

            if (storedUser) {
              setUser(storedUser);
            } else {
              // Try server verification as fallback
              const verification = await authService.verifyToken();
              if (verification.success && verification.user) {
                console.log('👤 App initialized with verified user:', verification.user);
                setUser(verification.user);
              } else {
                console.log('👤 Token verification failed, clearing auth');
                authService.logout();
              }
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
        console.log('🚀 App initialization completed');
      }
    };

    initializeApp();
  }, []);

  const handleLogin = (userData) => {
    console.log('✅ Login successful in App:', userData);
    setUser(userData);

    // Force immediate redirect
    setTimeout(() => {
      console.log('🔄 App: Force redirecting to:', `/${userData.role}/dashboard`);
      window.location.href = `/${userData.role}/dashboard`;
    }, 100);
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

          {/* Public Route - Register Page */}
          <Route
            path="/register"
            element={
              <PublicRoute>
                <Register
                  onRegisterSuccess={handleLogin}
                  onSwitchToLogin={() => window.location.href = '/login'}
                />
              </PublicRoute>
            }
          />

          {/* Public Route - Forgot Password */}
          <Route path="/forgot-password" element={<ForgotPassword />} />

          {/* Public Route - Reset Password */}
          <Route path="/reset-password/:token" element={<ResetPassword />} />

          {/* Public Route - Verify Email */}
          <Route path="/verify-email/:token" element={<VerifyEmail />} />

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

          {/* Dashboard Redirect Routes */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminPage user={user} onLogout={handleLogout} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/dashboard"
            element={
              <ProtectedRoute requiredRole="faculty">
                <FacultyPage user={user} onLogout={handleLogout} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/dashboard"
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
                <h2>404 - Pagee Not Found</h2>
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
                {user && (
                  <button
                    onClick={() => window.location.href = `/${user.role}/dashboard`}
                    style={{
                      padding: '10px 20px',
                      backgroundColor: '#4caf50',
                      color: 'white',
                      border: 'none',
                      borderRadius: '5px',
                      cursor: 'pointer',
                      margin: '5px'
                    }}
                  >
                    Go to Dashboard
                  </button>
                )}
              </div>
            }
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;