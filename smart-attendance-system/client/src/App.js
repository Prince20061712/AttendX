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



// Route protection component
const ProtectedRoute = ({ children, requiredRole }) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        if (!authService.isAuthenticated()) {
          setIsAuthorized(false);
          setAuthChecked(true);
          return;
        }

        const response = await authService.verifyToken();
        const userData = response.user;
        
        if (requiredRole && userData.role !== requiredRole) {
          setIsAuthorized(false);
        } else {
          setIsAuthorized(true);
        }
      } catch (error) {
        console.error('Auth check failed:', error);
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

  return isAuthorized ? children : <Navigate to="/login" replace />;
};

// Public route component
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

        await authService.verifyToken();
        setIsAuthenticated(true);
      } catch (error) {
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
        <p>Checking authentication...</p>
      </div>
    );
  }

  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
};

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        if (authService.isAuthenticated()) {
          const response = await authService.verifyToken();
          setUser(response.user);
        }
      } catch (error) {
        console.error('App initialization failed:', error);
        authService.clearAuth();
      } finally {
        setLoading(false);
      }
    };

    initializeApp();
  }, []);

  const handleLogin = (userData) => {
    setUser(userData);
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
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
          {/* Public Routes */}
          <Route 
            path="/login" 
            element={
              <PublicRoute>
                <LoginPage onLogin={handleLogin} />
              </PublicRoute>
            } 
          />

          {/* Protected Routes */}
          <Route 
            path="/admin/*" 
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminPage user={user} onLogout={handleLogout} />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/faculty/*" 
            element={
              <ProtectedRoute requiredRole="faculty">
                <FacultyPage user={user} onLogout={handleLogout} />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/student/*" 
            element={
              <ProtectedRoute requiredRole="student">
                <StudentPage user={user} onLogout={handleLogout} />
              </ProtectedRoute>
            } 
          />

          {/* Dashboard redirect based on role */}
          <Route 
            path="/dashboard" 
            element={
              user ? (
                <Navigate to={`/${user.role}`} replace />
              ) : (
                <Navigate to="/login" replace />
              )
            } 
          />

          {/* Default Route */}
          <Route 
            path="/" 
            element={
              <Navigate to={user ? `/dashboard` : '/login'} replace />
            } 
          />

          {/* 404 Page */}
          <Route 
            path="*" 
            element={
              <div className="not-found">
                <h2>404 - Page Not Found</h2>
                <p>The page you're looking for doesn't exist.</p>
                <Navigate to="/" replace />
              </div>
            } 
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;