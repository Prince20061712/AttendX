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
  CHECK_LOGIN_TYPE: '/api/auth/check-login-type',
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
  // Check user login type
  async checkUserLoginType(email) {
    try {
      console.log('🔍 Checking user login type for:', email);
      const response = await api.post('/api/auth/check-login-type', { email });
      return response.data;
    } catch (error) {
      console.error('❌ User login type check failed:', error);
      return {
        success: true,
        loginType: 'unknown',
        hasFaceRegistered: false,
        hasPassword: false,
        message: 'Login type check not available'
      };
    }
  }

  // Check face registration status
  async checkFaceRegistration(email) {
    try {
      console.log('🔍 Checking face registration for:', email);
      const response = await api.post('/api/auth/check-face-registration', { email });
      return response.data;
    } catch (error) {
      console.error('❌ Face registration check failed:', error);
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
      const response = await api.post('/api/auth/register-face', faceData);
      return response.data;
    } catch (error) {
      console.error('❌ Face registration failed:', error);
      throw error;
    }
  }

  // Login user with multiple authentication methods - FIXED
  async login(credentials) {
    try {
      console.log('🔐 Starting login process...');

      let email, password, role, faceData;
      
      if (typeof credentials === 'object' && credentials !== null) {
        email = credentials.email;
        password = credentials.password;
        role = credentials.role;
        faceData = credentials.faceData;
      } else {
        email = credentials;
        password = arguments[1];
        role = arguments[2];
        faceData = arguments[3];
      }

      // Enhanced validation
      if (!email || typeof email !== 'string') {
        throw new Error('Valid email is required');
      }

      const cleanEmail = email.toString().trim().toLowerCase();
      
      if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
        throw new Error('Please enter a valid email address');
      }

      const cleanRole = role || 'student';
      const validRoles = ['student', 'faculty', 'admin'];
      if (!validRoles.includes(cleanRole)) {
        throw new Error('Valid role is required (student, faculty, admin)');
      }

      // For admin/faculty, password is required
      if (cleanRole !== 'student' && !password) {
        throw new Error('Password is required for admin and faculty');
      }

      // For students, either password OR faceData is required
      if (cleanRole === 'student' && !password && !faceData) {
        throw new Error('Student login requires either password or face recognition');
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
        email: cleanEmail,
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

  // Direct password login for students
  async studentPasswordLogin(email, password) {
    try {
      console.log('🔐 Student password login for:', email);
      
      const result = await this.login({
        email: email,
        password: password,
        role: 'student'
      });
      
      return result;
    } catch (error) {
      console.error('❌ Student password login failed:', error);
      throw error;
    }
  }

  // Direct face login for students
  async studentFaceLogin(email, faceData) {
    try {
      console.log('📸 Student face login for:', email);
      
      const result = await this.login({
        email: email,
        faceData: faceData,
        role: 'student'
      });
      
      return result;
    } catch (error) {
      console.error('❌ Student face login failed:', error);
      throw error;
    }
  }

  // Register user
  async register(userData) {
    try {
      console.log('🔐 Starting registration process...');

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

      this.setTokens(token, refreshToken, deviceFingerprint);
      this.setUser(user);
      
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

  // Check if email is whitelisted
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
      const serverMessage = error.response.data?.message || 'An error occurred';
      const status = error.response.status;
      
      return {
        message: serverMessage,
        status: status,
        data: error.response.data,
        code: error.response.data?.code || 'SERVER_ERROR'
      };
    } else if (error.request) {
      return {
        message: 'Cannot connect to server. Please make sure the backend is running on port 5001.',
        status: 0,
        code: 'SERVER_OFFLINE'
      };
    } else {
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

// Add token interceptor
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        await authService.refreshToken();
        originalRequest.headers['Authorization'] = `Bearer ${authService.getToken()}`;
        return api(originalRequest);
      } catch (refreshError) {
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

// Export individual functions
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
export const checkUserLoginType = (email) => authService.checkUserLoginType(email);
export const studentPasswordLogin = (email, password) => authService.studentPasswordLogin(email, password);
export const studentFaceLogin = (email, faceData) => authService.studentFaceLogin(email, faceData);

export default authService;