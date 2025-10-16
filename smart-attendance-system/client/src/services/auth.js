import api from './api';

// API endpoint configuration
// services/auth.js - Update endpoints
const API_ENDPOINTS = {
  LOGIN: '/api/auth/login',           // Add /api prefix
  REGISTER: '/api/auth/register',     // Add /api prefix
  VERIFY: '/api/auth/verify',         // Add /api prefix
  LOGOUT: '/api/auth/logout',         // Add /api prefix
  REFRESH_TOKEN: '/api/auth/refresh-token', // Add /api prefix
};

// Storage keys
const STORAGE_KEYS = {
  TOKEN: 'smart_attendance_token',
  REFRESH_TOKEN: 'smart_attendance_refresh_token',
  USER: 'smart_attendance_user',
};

// Utility functions
const Storage = {
  get: (key) => {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      console.error(`Error reading ${key} from storage:`, error);
      return null;
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      console.error(`Error storing ${key} in storage:`, error);
    }
  },
  remove: (key) => {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error(`Error removing ${key} from storage:`, error);
    }
  },
  getJSON: (key) => {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : null;
    } catch (error) {
      console.error(`Error parsing ${key} from storage:`, error);
      return null;
    }
  },
  setJSON: (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Error storing ${key} in storage:`, error);
    }
  }
};

const AuthUtils = {
  // Validate credentials before sending
  validateCredentials: (credentials, isLogin = true) => {
    if (!credentials.email || !credentials.email.trim()) {
      throw new Error('Email is required');
    }
    
    if (!credentials.role) {
      throw new Error('Role is required');
    }

    if (isLogin) {
      // For login: password required for admin/faculty
      if (credentials.role !== 'student' && !credentials.password) {
        throw new Error('Password is required for admin and faculty roles');
      }
    } else {
      // For registration: additional validations
      if (!credentials.fullName || !credentials.fullName.trim()) {
        throw new Error('Full name is required');
      }
    }
  },

  // Build login payload - SIMPLIFIED
  buildLoginPayload: (credentials) => {
    const payload = {
      email: credentials.email.trim().toLowerCase(),
      role: credentials.role,
    };

    // Only add password if provided (for admin/faculty)
    if (credentials.password) {
      payload.password = credentials.password;
    }

    // Only add faceData if provided (for students)
    if (credentials.faceData) {
      payload.faceData = credentials.faceData;
    }

    return payload;
  },

  // Build registration payload - SIMPLIFIED
  buildRegistrationPayload: (userData) => {
    const payload = {
      fullName: userData.fullName.trim(),
      email: userData.email.trim().toLowerCase(),
      role: userData.role,
    };

    // Add password if provided
    if (userData.password) {
      payload.password = userData.password;
    }

    // Student-specific fields
    if (userData.role === 'student') {
      if (userData.rollNumber) payload.rollNumber = userData.rollNumber.trim();
      if (userData.branch) payload.branch = userData.branch.trim();
      if (userData.semester) payload.semester = parseInt(userData.semester);
    }

    // Optional fields
    if (userData.phoneNumber) payload.phoneNumber = userData.phoneNumber.trim();
    if (userData.dateOfBirth) payload.dateOfBirth = userData.dateOfBirth;

    return payload;
  },

  // Handle API response
  handleAuthResponse: (response) => {
    if (!response.data || !response.data.success) {
      throw new Error(response.data?.message || 'Authentication failed');
    }

    const { token, refreshToken, user } = response.data;

    if (!token || !user) {
      throw new Error('Invalid response from server');
    }

    // Store auth data
    Storage.set(STORAGE_KEYS.TOKEN, token);
    Storage.setJSON(STORAGE_KEYS.USER, user);
    
    if (refreshToken) {
      Storage.set(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
    }

    // Set default authorization header
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;

    console.log('✅ Authentication successful for:', user.email);
    return response.data;
  },

  // Extract error message
  getErrorMessage: (error) => {
    if (error.response?.data?.message) {
      return error.response.data.message;
    } else if (error.response?.data?.errors) {
      return error.response.data.errors.join(', ');
    } else if (error.code === 'NETWORK_ERROR' || error.message === 'Network Error') {
      return 'Unable to connect to server. Please check your internet connection.';
    } else if (error.message) {
      return error.message;
    } else {
      return 'An unexpected error occurred';
    }
  }
};

// Main auth functions
export const login = async (credentials) => {
  try {
    console.log('🔐 [AUTH] Starting login process...');

    // Validate input
    AuthUtils.validateCredentials(credentials, true);
    
    // Build payload
    const loginData = AuthUtils.buildLoginPayload(credentials);
    
    console.log('🔐 [AUTH] Sending login request:', {
      endpoint: API_ENDPOINTS.LOGIN,
      data: { ...loginData, password: '***' } // Hide password in logs
    });

    // Make API call
    const response = await api.post(API_ENDPOINTS.LOGIN, loginData);
    
    console.log('🔐 [AUTH] Login response received');
    return AuthUtils.handleAuthResponse(response);
    
  } catch (error) {
    console.error('🔐 [AUTH] Login failed:', {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data
    });
    
    const errorMessage = AuthUtils.getErrorMessage(error);
    throw new Error(errorMessage);
  }
};

export const register = async (userData) => {
  try {
    console.log('🔐 [AUTH] Starting registration process...');

    // Validate input
    AuthUtils.validateCredentials(userData, false);
    
    // Build payload
    const registrationData = AuthUtils.buildRegistrationPayload(userData);
    
    console.log('🔐 [AUTH] Sending registration request:', {
      endpoint: API_ENDPOINTS.REGISTER,
      data: { ...registrationData, password: '***' } // Hide password in logs
    });

    // Make API call
    const response = await api.post(API_ENDPOINTS.REGISTER, registrationData);
    
    console.log('🔐 [AUTH] Registration response received');
    return AuthUtils.handleAuthResponse(response);
    
  } catch (error) {
    console.error('🔐 [AUTH] Registration failed:', {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data
    });
    
    const errorMessage = AuthUtils.getErrorMessage(error);
    throw new Error(errorMessage);
  }
};

export const verifyToken = async () => {
  try {
    const token = Storage.get(STORAGE_KEYS.TOKEN);
    if (!token) {
      throw new Error('No authentication token found');
    }

    const response = await api.get(API_ENDPOINTS.VERIFY);
    return response.data;
  } catch (error) {
    console.error('❌ Token verification failed:', error);
    clearAuth();
    throw new Error('Session expired. Please login again.');
  }
};

export const logout = async () => {
  try {
    // Only try to call logout endpoint if we have a token
    const token = Storage.get(STORAGE_KEYS.TOKEN);
    if (token) {
      await api.post(API_ENDPOINTS.LOGOUT);
    }
  } catch (error) {
    console.error('🔐 [AUTH] Logout API call failed:', error);
    // Continue with local cleanup even if API call fails
  } finally {
    clearAuth();
    console.log('✅ User logged out successfully');
  }
};

export const refreshToken = async () => {
  try {
    const refreshToken = Storage.get(STORAGE_KEYS.REFRESH_TOKEN);
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await api.post(API_ENDPOINTS.REFRESH_TOKEN, { refreshToken });
    
    if (response.data.success) {
      Storage.set(STORAGE_KEYS.TOKEN, response.data.token);
      
      if (response.data.refreshToken) {
        Storage.set(STORAGE_KEYS.REFRESH_TOKEN, response.data.refreshToken);
      }
      
      api.defaults.headers.common['Authorization'] = `Bearer ${response.data.token}`;
      return response.data;
    }

    throw new Error('Token refresh failed');
  } catch (error) {
    console.error('❌ Token refresh failed:', error);
    clearAuth();
    throw new Error('Session expired. Please login again.');
  }
};

// Utility functions
export const clearAuth = () => {
  Object.values(STORAGE_KEYS).forEach(key => {
    Storage.remove(key);
  });
  delete api.defaults.headers.common['Authorization'];
  console.log('✅ Authentication data cleared');
};

export const isAuthenticated = () => {
  const token = Storage.get(STORAGE_KEYS.TOKEN);
  const user = Storage.get(STORAGE_KEYS.USER);
  return !!(token && user);
};

export const getCurrentUser = () => {
  return Storage.getJSON(STORAGE_KEYS.USER);
};

export const getToken = () => {
  return Storage.get(STORAGE_KEYS.TOKEN);
};

export const hasRole = (role) => {
  const user = getCurrentUser();
  return user?.role === role;
};

export const isAdmin = () => hasRole('admin');
export const isFaculty = () => hasRole('faculty');
export const isStudent = () => hasRole('student');

// Debug function to test connection
export const testAuthConnection = async () => {
  try {
    console.log('🔍 Testing auth connection...');
    
    // Test health endpoint
    const healthResponse = await api.get('/api/health');
    console.log('✅ Health check:', healthResponse.data);
    
    return {
      success: true,
      health: healthResponse.data,
      endpoints: Object.keys(API_ENDPOINTS)
    };
  } catch (error) {
    console.error('❌ Auth connection test failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Auto-set auth header on module load if token exists
const initializeAuth = () => {
  const token = getToken();
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    console.log('✅ Auth token initialized from storage');
  }
};

// Initialize when module loads
initializeAuth();

// Main auth service object
const authService = {
  login,
  register,
  logout,
  verifyToken,
  refreshToken,
  clearAuth,
  isAuthenticated,
  getCurrentUser,
  getToken,
  hasRole,
  isAdmin,
  isFaculty,
  isStudent,
  testAuthConnection,
};

export default authService;