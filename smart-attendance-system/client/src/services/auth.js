// client/src/services/auth.js
import api from './api';

const API_ENDPOINTS = {
  LOGIN: '/api/auth/login',
  REGISTER: '/api/auth/register',
  VERIFY: '/api/auth/verify',
  LOGOUT: '/api/auth/logout',
  REFRESH_TOKEN: '/api/auth/refresh-token',
};

const STORAGE_KEYS = {
  TOKEN: 'smart_attendance_token',
  REFRESH_TOKEN: 'smart_attendance_refresh_token',
  USER: 'smart_attendance_user',
};

// Enhanced auth service
export const login = async (credentials) => {
  try {
    console.log('🔐 Starting login process...');

    // Basic validation
    if (!credentials.email || !credentials.role) {
      throw new Error('Email and role are required');
    }

    // For admin/faculty, password is required
    if (credentials.role !== 'student' && !credentials.password) {
      throw new Error('Password is required for admin and faculty');
    }

    const loginData = {
      email: credentials.email.trim().toLowerCase(),
      role: credentials.role,
    };

    // Only add password if provided
    if (credentials.password) {
      loginData.password = credentials.password;
    }

    // Only add faceData if provided (for students)
    if (credentials.faceData) {
      loginData.faceData = credentials.faceData;
    }

    console.log('🔐 Sending login request...');
    const response = await api.post(API_ENDPOINTS.LOGIN, loginData);

    if (!response.data.success) {
      throw new Error(response.data.message || 'Login failed');
    }

    const { token, refreshToken, user } = response.data;

    // Store auth data
    localStorage.setItem(STORAGE_KEYS.TOKEN, token);
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    
    if (refreshToken) {
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
    }

    // Set default authorization header
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;

    console.log('✅ Login successful for:', user.email);
    return response.data;

  } catch (error) {
    console.error('🔐 Login failed:', error);
    
    let errorMessage = 'Login failed';
    if (error.response?.data?.message) {
      errorMessage = error.response.data.message;
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    throw new Error(errorMessage);
  }
};

export const register = async (userData) => {
  try {
    console.log('🔐 Starting registration process...');

    // Basic validation
    if (!userData.email || !userData.role || !userData.fullName) {
      throw new Error('Email, role, and full name are required');
    }

    const registrationData = {
      fullName: userData.fullName.trim(),
      email: userData.email.trim().toLowerCase(),
      role: userData.role,
      password: userData.password,
    };

    // Student-specific fields
    if (userData.role === 'student') {
      if (userData.rollNumber) registrationData.rollNumber = userData.rollNumber.trim();
      if (userData.branch) registrationData.branch = userData.branch.trim();
      if (userData.semester) registrationData.semester = parseInt(userData.semester);
    }

    // Optional fields
    if (userData.phoneNumber) registrationData.phoneNumber = userData.phoneNumber.trim();

    console.log('🔐 Sending registration request...');
    const response = await api.post(API_ENDPOINTS.REGISTER, registrationData);

    if (!response.data.success) {
      throw new Error(response.data.message || 'Registration failed');
    }

    const { token, refreshToken, user } = response.data;

    // Store auth data
    localStorage.setItem(STORAGE_KEYS.TOKEN, token);
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    
    if (refreshToken) {
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
    }

    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;

    console.log('✅ Registration successful for:', user.email);
    return response.data;

  } catch (error) {
    console.error('🔐 Registration failed:', error);
    
    let errorMessage = 'Registration failed';
    if (error.response?.data?.message) {
      errorMessage = error.response.data.message;
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    throw new Error(errorMessage);
  }
};

export const logout = async () => {
  try {
    const token = getToken();
    if (token) {
      await api.post(API_ENDPOINTS.LOGOUT);
    }
  } catch (error) {
    console.error('Logout API call failed:', error);
  } finally {
    clearAuth();
    console.log('✅ User logged out successfully');
  }
};

export const clearAuth = () => {
  Object.values(STORAGE_KEYS).forEach(key => {
    localStorage.removeItem(key);
  });
  delete api.defaults.headers.common['Authorization'];
};

export const isAuthenticated = () => {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  const user = localStorage.getItem(STORAGE_KEYS.USER);
  return !!(token && user);
};

export const getCurrentUser = () => {
  const userStr = localStorage.getItem(STORAGE_KEYS.USER);
  return userStr ? JSON.parse(userStr) : null;
};

export const getToken = () => {
  return localStorage.getItem(STORAGE_KEYS.TOKEN);
};

export const verifyToken = async () => {
  try {
    const token = getToken();
    if (!token) {
      return { success: false, message: 'No token found' };
    }

    const response = await api.get(API_ENDPOINTS.VERIFY);
    return response.data;
  } catch (error) {
    console.error('Token verification failed:', error);
    
    // If token is invalid, clear auth data
    if (error.response?.status === 401) {
      clearAuth();
    }
    
    return { 
      success: false, 
      message: error.response?.data?.message || 'Token verification failed' 
    };
  }
};

export const refreshToken = async () => {
  try {
    const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await api.post(API_ENDPOINTS.REFRESH_TOKEN, {
      refreshToken
    });

    if (response.data.success) {
      const { token, refreshToken: newRefreshToken } = response.data;
      
      localStorage.setItem(STORAGE_KEYS.TOKEN, token);
      if (newRefreshToken) {
        localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, newRefreshToken);
      }
      
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      
      return response.data;
    } else {
      throw new Error(response.data.message || 'Token refresh failed');
    }
  } catch (error) {
    console.error('Token refresh failed:', error);
    
    // If refresh fails, clear auth data
    clearAuth();
    
    throw new Error(error.response?.data?.message || 'Token refresh failed');
  }
};

// Token interceptor to handle automatic refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If error is 401 and we haven't tried to refresh yet
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        await refreshToken();
        
        // Retry the original request with new token
        originalRequest.headers['Authorization'] = `Bearer ${getToken()}`;
        return api(originalRequest);
      } catch (refreshError) {
        // If refresh fails, redirect to login
        clearAuth();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// Initialize auth header if token exists
const token = getToken();
if (token) {
  api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

const authService = {
  login,
  register,
  logout,
  clearAuth,
  isAuthenticated,
  getCurrentUser,
  getToken,
  verifyToken,
  refreshToken,
};

export default authService;