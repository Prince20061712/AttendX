import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: false
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('smart_attendance_token') || 
                  localStorage.getItem('token');
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Log request for debugging
    console.log(`🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`, {
      data: config.data,
      baseURL: config.baseURL
    });
    
    return config;
  },
  (error) => {
    console.error('❌ Request interceptor error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    // Log successful response
    console.log(`✅ API Response: ${response.status} ${response.config.url}`, response.data);
    return response;
  },
  async (error) => {
    // Log error details
    console.error('❌ API Error:', {
      url: error.config?.url,
      method: error.config?.method,
      status: error.response?.status,
      data: error.response?.data,
      message: error.message,
      code: error.code
    });

    // Handle network/CORS errors
    if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error')) {
      console.error('🌐 Network Error: Backend server might be down');
      const networkError = {
        message: 'Cannot connect to server. Please make sure:',
        details: [
          'Backend server is running on port 5001',
          'Check terminal for server errors',
          'Refresh page after starting server'
        ],
        code: 'NETWORK_ERROR',
        status: 0
      };
      return Promise.reject(networkError);
    }

    // Handle 404 errors specifically
    if (error.response?.status === 404) {
      console.error('🔍 Endpoint not found:', error.config?.url);
      const notFoundError = {
        message: `Server endpoint not found: ${error.config?.url}`,
        code: 'ENDPOINT_NOT_FOUND',
        status: 404,
        details: 'The requested API endpoint does not exist'
      };
      return Promise.reject(notFoundError);
    }

    // Handle 400 Bad Request errors
    if (error.response?.status === 400) {
      console.error('🔍 Bad Request:', error.response.data);
      const badRequestError = {
        message: error.response.data?.message || 'Invalid request data',
        code: 'BAD_REQUEST',
        status: 400,
        details: error.response.data,
        validationErrors: error.response.data?.errors
      };
      return Promise.reject(badRequestError);
    }

    // Handle specific HTTP errors
    if (error.response?.status === 401) {
      console.log('🔐 Unauthorized - Clearing auth data');
      clearAuthData();
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login?session=expired';
      }
    }

    // Enhanced error object for consistent handling
    const enhancedError = {
      message: error.response?.data?.message || error.message || 'API request failed',
      status: error.response?.status,
      code: error.response?.data?.code || error.code,
      data: error.response?.data,
      originalError: error
    };

    return Promise.reject(enhancedError);
  }
);

// Helper function to clear authentication data
function clearAuthData() {
  const itemsToRemove = [
    'smart_attendance_token',
    'smart_attendance_user', 
    'smart_attendance_refresh_token',
    'smart_attendance_user_role',
    'smart_attendance_device_fingerprint',
    'token',
    'user',
    'refresh_token'
  ];

  itemsToRemove.forEach(item => {
    localStorage.removeItem(item);
    sessionStorage.removeItem(item);
  });

  // Remove authorization header
  delete api.defaults.headers.common['Authorization'];
}

// Health check function
export const checkServerHealth = async () => {
  try {
    console.log('🔍 Checking server health...');
    const response = await api.get('/api/health');
    console.log('✅ Server health check passed:', response.data);
    return response.data;
  } catch (error) {
    console.error('❌ Server health check failed:', error);
    throw error;
  }
};

// Test server connection
export const testServerConnection = async () => {
  try {
    console.log('🔍 Testing server connection...');
    const response = await api.get('/api/status');
    console.log('✅ Server connection test passed:', response.data);
    return response.data;
  } catch (error) {
    console.error('❌ Server connection test failed:', error);
    throw error;
  }
};

// Test auth endpoint - ADDED THIS MISSING EXPORT
export const testAuthEndpoint = async () => {
  try {
    console.log('🔍 Testing auth endpoint...');
    const response = await api.get('/api/auth/verify');
    console.log('✅ Auth endpoint test passed:', response.data);
    return response.data;
  } catch (error) {
    console.error('❌ Auth endpoint test failed:', error);
    throw error;
  }
};

// Enhanced auth service functions
export const authService = {
  async login(credentials) {
    try {
      console.log('🔐 Attempting login...', { 
        email: credentials.email?.substring(0, 8) + '...',
        role: credentials.role,
        hasPassword: !!credentials.password,
        hasFaceData: !!credentials.faceData
      });

      const response = await api.post('/api/auth/login', credentials);
      
      if (response.data.success && response.data.token) {
        // Store token and user data
        localStorage.setItem('smart_attendance_token', response.data.token);
        localStorage.setItem('smart_attendance_user', JSON.stringify(response.data.user));
        localStorage.setItem('smart_attendance_user_role', response.data.user.role);
        
        // Store refresh token if available
        if (response.data.refreshToken) {
          localStorage.setItem('smart_attendance_refresh_token', response.data.refreshToken);
        }
        
        // Store device fingerprint if available
        if (response.data.deviceFingerprint) {
          localStorage.setItem('smart_attendance_device_fingerprint', response.data.deviceFingerprint);
        }

        // Update axios default headers
        api.defaults.headers.common['Authorization'] = `Bearer ${response.data.token}`;
        
        console.log('✅ Login successful', response.data.user);
      }
      
      return response.data;
    } catch (error) {
      console.error('❌ Login failed:', error);
      throw error;
    }
  },

  async register(userData) {
    try {
      console.log('🔐 Attempting registration...', {
        email: userData.email?.substring(0, 8) + '...',
        role: userData.role
      });

      const response = await api.post('/api/auth/register', userData);
      
      if (response.data.success && response.data.token) {
        // Store token and user data
        localStorage.setItem('smart_attendance_token', response.data.token);
        localStorage.setItem('smart_attendance_user', JSON.stringify(response.data.user));
        localStorage.setItem('smart_attendance_user_role', response.data.user.role);
        
        // Update axios default headers
        api.defaults.headers.common['Authorization'] = `Bearer ${response.data.token}`;
        
        console.log('✅ Registration successful', response.data.user);
      }
      
      return response.data;
    } catch (error) {
      console.error('❌ Registration failed:', error);
      throw error;
    }
  },

  async verifyToken() {
    try {
      console.log('🔐 Verifying token...');
      const response = await api.get('/api/auth/verify');
      console.log('✅ Token verification successful');
      return response.data;
    } catch (error) {
      console.error('❌ Token verification failed:', error);
      throw error;
    }
  },

  async logout() {
    try {
      console.log('🔐 Logging out...');
      const response = await api.post('/api/auth/logout');
      clearAuthData();
      console.log('✅ Logout successful');
      return response.data;
    } catch (error) {
      console.error('❌ Logout API call failed:', error);
      clearAuthData(); // Clear auth data even if API call fails
      throw error;
    }
  },

  getToken() {
    return localStorage.getItem('smart_attendance_token');
  },

  getCurrentUser() {
    const userStr = localStorage.getItem('smart_attendance_user');
    return userStr ? JSON.parse(userStr) : null;
  },

  getUserRole() {
    return localStorage.getItem('smart_attendance_user_role');
  },

  isAuthenticated() {
    const token = this.getToken();
    if (!token) return false;

    try {
      // Basic token expiration check
      const payload = JSON.parse(atob(token.split('.')[1]));
      const isExpired = payload.exp * 1000 < Date.now();
      return !isExpired;
    } catch (error) {
      console.error('❌ Token validation error:', error);
      return false;
    }
  },

  // Get session info for debugging
  getSessionInfo() {
    return {
      isAuthenticated: this.isAuthenticated(),
      user: this.getCurrentUser(),
      role: this.getUserRole(),
      hasToken: !!this.getToken(),
      loginTime: localStorage.getItem('smart_attendance_login_time')
    };
  }
};

// Helper for generic fetch requests
export const apiFetch = async (endpoint, options = {}) => {
  const config = {
    url: endpoint,
    method: options.method || 'GET',
    data: options.body,
  };
  return await api.request(config);
};

// Initialize auth header if token exists on app start
const token = authService.getToken();
if (token) {
  api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  console.log('🔐 Token initialized from storage');
}

export default api;
export { clearAuthData };