// client/src/App.js
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

// Import components
import LoginPage from './pages/LoginPage';
import AdminPage from './pages/AdminPage';
import FacultyPage from './pages/FacultyPage';
import StudentPage from './pages/StudentPage';
import authService from './services/auth';
import { LoadingSpinner } from './components/common/LoadingSpinner';

// Enhanced Route protection component
const ProtectedRoute = ({ children, requiredRole }) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        console.log('🛡️ Checking authentication for route:', requiredRole);
        
        if (!authService.isAuthenticated()) {
          console.log('❌ No authentication token found');
          setIsAuthorized(false);
          setAuthChecked(true);
          return;
        }

        const userData = authService.getCurrentUser();
        console.log('👤 Current user:', userData);
        
        if (!userData) {
          console.log('❌ No user data found');
          setIsAuthorized(false);
          setAuthChecked(true);
          return;
        }

        setUser(userData);

        if (requiredRole && userData.role !== requiredRole) {
          console.log(`❌ Role mismatch. Required: ${requiredRole}, User: ${userData.role}`);
          setIsAuthorized(false);
        } else {
          console.log('✅ Authorization successful');
          setIsAuthorized(true);
        }
      } catch (error) {
        console.error('🔐 Auth check failed:', error);
        authService.clearAuth();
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
    console.log('🚫 Redirecting to login from ProtectedRoute');
    return <Navigate to="/login" replace />;
  }

  return React.cloneElement(children, { user });
};

// Enhanced Public route component
const PublicRoute = ({ children }) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        console.log('🔍 Checking if user is already authenticated...');
        
        if (!authService.isAuthenticated()) {
          console.log('✅ No existing authentication');
          setIsAuthenticated(false);
          setAuthChecked(true);
          return;
        }

        const userData = authService.getCurrentUser();
        console.log('👤 Found authenticated user:', userData);
        
        if (userData) {
          setUser(userData);
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
        }
      } catch (error) {
        console.error('❌ Public route auth check failed:', error);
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

  if (isAuthenticated && user) {
    console.log(`🔄 Redirecting authenticated ${user.role} to dashboard`);
    return <Navigate to={`/${user.role}/dashboard`} replace />;
  }

  return children;
};

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('🚀 Initializing application...');
        
        if (authService.isAuthenticated()) {
          const userData = authService.getCurrentUser();
          console.log('👤 App initialized with user:', userData);
          setUser(userData);
        } else {
          console.log('👤 No user found on app initialization');
        }
      } catch (error) {
        console.error('❌ App initialization failed:', error);
        authService.clearAuth();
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
      console.log('👋 Logging out...');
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
      </div>
    );
  }

  return (
    <Router>
      <div className="App">
        <Routes>
          {/* Public Route - Login Page */}
          <Route 
            path="/login" 
            element={
              <PublicRoute>
                <LoginPage onLogin={handleLogin} />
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

          {/* Role-based quick redirects */}
          <Route 
            path="/admin" 
            element={<Navigate to="/admin/dashboard" replace />} 
          />
          <Route 
            path="/faculty" 
            element={<Navigate to="/faculty/dashboard" replace />} 
          />
          <Route 
            path="/student" 
            element={<Navigate to="/student/dashboard" replace />} 
          />

          {/* Default Route */}
          <Route 
            path="/" 
            element={<Navigate to="/login" replace />} 
          />

          {/* 404 Page */}
          <Route 
            path="*" 
            element={
              <div className="not-found" style={{ 
                padding: '50px', 
                textAlign: 'center',
                fontFamily: 'Arial, sans-serif'
              }}>
                <h2>404 - Page Not Found</h2>
                <p>The page you're looking for doesn't exist.</p>
                <button 
                  onClick={() => window.location.href = '/'}
                  style={{
                    padding: '10px 20px',
                    backgroundColor: '#1976d2',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer'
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