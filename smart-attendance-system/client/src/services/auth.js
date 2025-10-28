// client/src/services/auth.js
import api from './api';

const API_ENDPOINTS = {
  LOGIN: '/api/auth/login',
  REGISTER: '/api/auth/register',
  VERIFY: '/api/auth/verify',
  LOGOUT: '/api/auth/logout',
  REFRESH_TOKEN: '/api/auth/refresh-token',
  VERIFY_TOKEN: '/api/auth/verify-token',
  REGISTER_FACE: '/api/auth/register-face',
  RESET_PASSWORD: '/api/auth/reset-password',
  CHECK_WHITELIST: '/api/auth/check-whitelist',
  CHECK_FACE_REGISTRATION: '/api/auth/check-face-registration',
};

const STORAGE_KEYS = {
  TOKEN: 'smart_attendance_token',
  REFRESH_TOKEN: 'smart_attendance_refresh_token',
  USER: 'smart_attendance_user',
  USER_ROLE: 'smart_attendance_user_role',
  DEVICE_FINGERPRINT: 'smart_attendance_device_fingerprint',
  LOGIN_TIME: 'smart_attendance_login_time',
  REGISTRATION_TIME: 'smart_attendance_registration_time',
};

// Enhanced Auth Service Class
class AuthService {
  // Check face registration status - FIXED METHOD
  async checkFaceRegistration(email) {
    try {
      console.log('🔍 Checking face registration for:', email);
      const response = await api.get(`/api/auth/check-face-registration`, {
        params: { email }
      });
      return response.data;
    } catch (error) {
      console.error('❌ Face registration check failed:', error);
      // Return default response if endpoint doesn't exist
      return {
        success: true,
        hasFaceRegistered: false,
        message: 'Face registration check not available'
      };
    }
  }

  // Register face
  async registerFace(faceData) {
    try {
      console.log('📸 Registering face...');
      const response = await api.post('/api/auth/register-face', { faceData });
      return response.data;
    } catch (error) {
      console.error('❌ Face registration failed:', error);
      throw error;
    }
  }

  // Login user with multiple authentication methods
  async login(credentials) {
    try {
      console.log('🔐 Starting login process...');
      console.log('📝 Raw credentials:', credentials);

      let email, password, role, faceData;
      
      // Handle both object and parameter-based calls
      if (typeof credentials === 'object' && credentials !== null) {
        email = credentials.email;
        password = credentials.password;
        role = credentials.role;
        faceData = credentials.faceData;
      } else {
        // Backward compatibility with old parameter style
        email = credentials;
        password = arguments[1];
        role = arguments[2];
        faceData = arguments[3];
      }

      // Enhanced validation
      if (!email || typeof email !== 'string') {
        console.error('❌ Invalid email:', email);
        throw new Error('Valid email is required');
      }

      const cleanEmail = email.toString().trim().toLowerCase();
      
      // Basic email validation
      if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
        throw new Error('Please enter a valid email address');
      }

      // Validate role
      const cleanRole = role || 'student';
      const validRoles = ['student', 'faculty', 'admin'];
      if (!validRoles.includes(cleanRole)) {
        throw new Error('Valid role is required (student, faculty, admin)');
      }

      // For admin/faculty, password is required
      if (cleanRole !== 'student' && !password) {
        throw new Error('Password is required for admin and faculty');
      }

      // Prepare login data
      const loginData = {
        email: cleanEmail,
        role: cleanRole
      };

      // Only add password if provided and valid
      if (password && typeof password === 'string' && password.trim().length > 0) {
        loginData.password = password.trim();
      }

      // Only add faceData if provided (for students)
      if (faceData && Array.isArray(faceData)) {
        loginData.faceData = faceData;
      }

      console.log('🔐 Sending login request:', {
        email: cleanEmail.substring(0, 8) + '...',
        role: cleanRole,
        hasPassword: !!loginData.password,
        hasFaceData: !!loginData.faceData
      });

      const response = await api.post(API_ENDPOINTS.LOGIN, loginData);

      if (!response.data.success) {
        throw new Error(response.data.message || 'Login failed');
      }

      const { token, refreshToken, user, deviceFingerprint } = response.data;

      // Store auth data
      this.setTokens(token, refreshToken, deviceFingerprint);
      this.setUser(user);
      
      // Store login timestamp
      localStorage.setItem(STORAGE_KEYS.LOGIN_TIME, new Date().toISOString());

      console.log('✅ Login successful for:', user.email);
      return response.data;

    } catch (error) {
      console.error('🔐 Login failed:', error);
      throw this.handleError(error);
    }
  }

  // Register user
  async register(userData) {
    try {
      console.log('🔐 Starting registration process...');

      // Basic validation
      if (!userData.email || !userData.role) {
        throw new Error('Email and role are required');
      }

      const registrationData = {
        email: userData.email.trim().toLowerCase(),
        role: userData.role,
      };

      // Add optional fields
      if (userData.fullName) registrationData.fullName = userData.fullName.trim();
      if (userData.password) registrationData.password = userData.password;
      if (userData.rollNumber) registrationData.rollNumber = userData.rollNumber.trim();
      if (userData.branch) registrationData.branch = userData.branch.trim();
      if (userData.semester) registrationData.semester = parseInt(userData.semester);
      if (userData.phoneNumber) registrationData.phoneNumber = userData.phoneNumber.trim();
      if (userData.employeeId) registrationData.employeeId = userData.employeeId.trim();
      if (userData.department) registrationData.department = userData.department.trim();
      if (userData.designation) registrationData.designation = userData.designation.trim();

      console.log('🔐 Sending registration request...');
      const response = await api.post(API_ENDPOINTS.REGISTER, registrationData);

      if (!response.data.success) {
        throw new Error(response.data.message || 'Registration failed');
      }

      const { token, refreshToken, user, deviceFingerprint } = response.data;

      // Store auth data
      this.setTokens(token, refreshToken, deviceFingerprint);
      this.setUser(user);
      
      // Store registration timestamp
      localStorage.setItem(STORAGE_KEYS.REGISTRATION_TIME, new Date().toISOString());

      console.log('✅ Registration successful for:', user.email);
      return response.data;

    } catch (error) {
      console.error('🔐 Registration failed:', error);
      throw this.handleError(error);
    }
  }

  // Logout user
  async logout() {
    try {
      const refreshToken = this.getRefreshToken();
      if (refreshToken) {
        await api.post(API_ENDPOINTS.LOGOUT, { refreshToken });
      }
    } catch (error) {
      console.error('Logout API call failed:', error);
    } finally {
      this.clearAuth();
      console.log('✅ User logged out successfully');
    }
  }

  // Refresh token
  async refreshToken() {
    try {
      const refreshToken = this.getRefreshToken();
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await api.post(API_ENDPOINTS.REFRESH_TOKEN, {
        refreshToken
      });

      if (response.data.success) {
        const { token, refreshToken: newRefreshToken, deviceFingerprint } = response.data;
        
        this.setTokens(token, newRefreshToken, deviceFingerprint);
        return token;
      } else {
        throw new Error(response.data.message || 'Token refresh failed');
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
      
      // If refresh fails, clear auth data
      this.clearAuth();
      
      throw this.handleError(error);
    }
  }

  // Verify token
  async verifyToken() {
    try {
      const deviceFingerprint = this.getDeviceFingerprint();
      const response = await api.get(API_ENDPOINTS.VERIFY, {
        headers: deviceFingerprint ? {
          'X-Device-Fingerprint': deviceFingerprint
        } : {}
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Reset password
  async resetPassword(currentPassword, newPassword) {
    try {
      const response = await api.post(API_ENDPOINTS.RESET_PASSWORD, {
        currentPassword,
        newPassword
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Check if email is whitelisted (for registration)
  async checkEmailWhitelist(email) {
    try {
      const response = await api.get(API_ENDPOINTS.CHECK_WHITELIST, {
        params: { email: email.toLowerCase() }
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Token management
  setTokens(token, refreshToken, deviceFingerprint = null) {
    localStorage.setItem(STORAGE_KEYS.TOKEN, token);
    if (refreshToken) {
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
    }
    if (deviceFingerprint) {
      localStorage.setItem(STORAGE_KEYS.DEVICE_FINGERPRINT, deviceFingerprint);
    }

    // Set default authorization header
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  getToken() {
    return localStorage.getItem(STORAGE_KEYS.TOKEN);
  }

  getRefreshToken() {
    return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  }

  getDeviceFingerprint() {
    return localStorage.getItem(STORAGE_KEYS.DEVICE_FINGERPRINT);
  }

  setUser(user) {
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    localStorage.setItem(STORAGE_KEYS.USER_ROLE, user.role);
  }

  getCurrentUser() {
    const userStr = localStorage.getItem(STORAGE_KEYS.USER);
    return userStr ? JSON.parse(userStr) : null;
  }

  getUserRole() {
    return localStorage.getItem(STORAGE_KEYS.USER_ROLE);
  }

  clearAuth() {
    Object.values(STORAGE_KEYS).forEach(key => {
      localStorage.removeItem(key);
    });
    
    // Also clear legacy storage keys for compatibility
    const legacyKeys = ['token', 'refreshToken', 'user', 'userRole', 'deviceFingerprint', 'loginTime', 'registrationTime'];
    legacyKeys.forEach(key => {
      localStorage.removeItem(key);
    });

    delete api.defaults.headers.common['Authorization'];
  }

  isAuthenticated() {
    const token = this.getToken();
    if (!token) return false;

    try {
      // Basic token expiration check (without full validation)
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp * 1000 > Date.now();
    } catch {
      return false;
    }
  }

  getAuthHeader() {
    const token = this.getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  // Get session info
  getSessionInfo() {
    return {
      isAuthenticated: this.isAuthenticated(),
      user: this.getCurrentUser(),
      loginTime: localStorage.getItem(STORAGE_KEYS.LOGIN_TIME),
      clientVersion: process.env.REACT_APP_VERSION
    };
  }

  // Enhanced error handling
  handleError(error) {
    console.error('Auth Service Error:', error);

    if (error.response) {
      // Server responded with error status
      const serverMessage = error.response.data?.message || 'An error occurred';
      const status = error.response.status;
      
      console.log('🔍 Server error details:', {
        status: status,
        message: serverMessage,
        data: error.response.data
      });
      
      return {
        message: serverMessage,
        status: status,
        data: error.response.data,
        code: error.response.data?.code || 'SERVER_ERROR'
      };
    } else if (error.request) {
      // Request made but no response received
      console.error('🌐 Network error - No response received:', error.request);
      return {
        message: 'Cannot connect to server. Please make sure the backend is running on port 5001.',
        status: 0,
        code: 'SERVER_OFFLINE'
      };
    } else {
      // Something else happened
      console.error('❌ Unexpected error:', error.message);
      return {
        message: error.message || 'An unexpected error occurred',
        status: -1,
        code: 'UNKNOWN_ERROR'
      };
    }
  }
}

// Create singleton instance
const authService = new AuthService();

// Add token interceptor to handle automatic refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If error is 401 and we haven't tried to refresh yet
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        await authService.refreshToken();
        
        // Retry the original request with new token
        originalRequest.headers['Authorization'] = `Bearer ${authService.getToken()}`;
        return api(originalRequest);
      } catch (refreshError) {
        // If refresh fails, redirect to login
        authService.clearAuth();
        if (!window.location.pathname.includes('/login')) {
          window.location.href = '/login?session=expired';
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// Initialize auth header if token exists
const token = authService.getToken();
if (token) {
  api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

// Export individual functions for functional usage (compatibility)
export const login = (credentials) => authService.login(credentials);
export const register = (userData) => authService.register(userData);
export const logout = () => authService.logout();
export const clearAuth = () => authService.clearAuth();
export const isAuthenticated = () => authService.isAuthenticated();
export const getCurrentUser = () => authService.getCurrentUser();
export const getToken = () => authService.getToken();
export const verifyToken = () => authService.verifyToken();
export const refreshToken = () => authService.refreshToken();
export const registerFace = (faceData) => authService.registerFace(faceData);
export const resetPassword = (currentPassword, newPassword) => 
  authService.resetPassword(currentPassword, newPassword);
export const checkEmailWhitelist = (email) => authService.checkEmailWhitelist(email);
export const checkFaceRegistration = (email) => authService.checkFaceRegistration(email);

export default authService;