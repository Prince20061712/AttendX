import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, getOrCreateDeviceFingerprint } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('attendx_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('attendx_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get('/auth/me');
        if (res.success && res.data) {
          setUser(res.data);
          localStorage.setItem('attendx_user', JSON.stringify(res.data));
        }
      } catch (err) {
        if (err.status === 401) {
          logout();
        }
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, [token]);

  const login = async (email, password) => {
    const fingerprint = getOrCreateDeviceFingerprint();
    const res = await api.post('/auth/login', {
      email,
      password,
      deviceFingerprint: fingerprint
    });

    if (res.success && res.data?.token) {
      const authToken = res.data.token;
      const userData = res.data.user;
      setToken(authToken);
      setUser(userData);
      localStorage.setItem('attendx_token', authToken);
      localStorage.setItem('attendx_user', JSON.stringify(userData));
      return userData;
    }
    throw new Error(res.message || 'Authentication failed');
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout', {}).catch(() => {});
    } finally {
      setToken(null);
      setUser(null);
      localStorage.removeItem('attendx_token');
      localStorage.removeItem('attendx_user');
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      role: user?.role || null,
      isAuthenticated: Boolean(token && user),
      loading,
      login,
      logout,
      setUser
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

