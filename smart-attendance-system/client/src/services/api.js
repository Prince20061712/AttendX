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
    if (process.env.NODE_ENV === 'development') {
      console.log(`🚀 API Request: ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`, {
        data: config.data,
        headers: config.headers
      });
    }
    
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
    if (process.env.NODE_ENV === 'development') {
      console.log(`✅ API Response: ${response.status} ${response.config.url}`);
    }
    return response;
  },
  async (error) => {
    // Log error details
    console.error('❌ API Error:', {
      url: error.config?.url,
      method: error.config?.method,
      status: error.response?.status,
      message: error.response?.data?.message || error.message,
      code: error.code
    });

    // Handle network/CORS errors
    if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error')) {
      console.error('🌐 Network Error: Backend server might be down');
      return Promise.reject({
        message: 'Cannot connect to server. Please make sure:',
        details: [
          'Backend server is running on port 5001',
          'Check terminal for server errors',
          'Refresh page after starting server'
        ],
        code: 'NETWORK_ERROR'
      });
    }

    // Handle 404 errors specifically
    if (error.response?.status === 404) {
      console.error('🔍 Endpoint not found:', error.config?.url);
      return Promise.reject({
        message: `Server endpoint not found: ${error.config?.url}`,
        code: 'ENDPOINT_NOT_FOUND',
        details: 'The requested API endpoint does not exist'
      });
    }

    // Handle specific HTTP errors
    if (error.response?.status === 401) {
      console.log('🔐 Unauthorized - Clearing auth data');
      clearAuthData();
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login?session=expired';
      }
    }

    return Promise.reject(error);
  }
);

// Helper function to clear authentication data
function clearAuthData() {
  const itemsToRemove = [
    'smart_attendance_token',
    'smart_attendance_user', 
    'smart_attendance_refresh_token',
    'token',
    'user',
    'refresh_token'
  ];

  itemsToRemove.forEach(item => {
    localStorage.removeItem(item);
    sessionStorage.removeItem(item);
  });
}

// Health check function - FIXED: Use correct endpoint
export const checkServerHealth = async () => {
  try {
    const response = await api.get('/api/health'); // ✅ Fixed endpoint
    return response.data;
  } catch (error) {
    console.error('❌ Server health check failed:', error);
    throw error;
  }
};

// Test server connection
export const testServerConnection = async () => {
  try {
    const response = await api.get('/api/status'); // ✅ Fixed endpoint
    return response.data;
  } catch (error) {
    console.error('❌ Server connection test failed:', error);
    throw error;
  }
};

// Test auth endpoint
export const testAuthEndpoint = async () => {
  try {
    const response = await api.get('/api/auth/test'); // ✅ Fixed endpoint
    return response.data;
  } catch (error) {
    console.error('❌ Auth endpoint test failed:', error);
    throw error;
  }
};

// Auth service functions
export const authService = {
  async login(email, password) {
    try {
      console.log('🔐 Attempting login...', { email });
      const response = await api.post('/api/auth/login', { email, password }); // ✅ Fixed endpoint
      
      if (response.data.success && response.data.token) {
        localStorage.setItem('smart_attendance_token', response.data.token);
        localStorage.setItem('smart_attendance_user', JSON.stringify(response.data.user));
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
      const response = await api.post('/api/auth/register', userData); // ✅ Fixed endpoint
      
      if (response.data.success && response.data.token) {
        localStorage.setItem('smart_attendance_token', response.data.token);
        localStorage.setItem('smart_attendance_user', JSON.stringify(response.data.user));
      }
      
      return response.data;
    } catch (error) {
      console.error('❌ Registration failed:', error);
      throw error;
    }
  },

  async verifyToken() {
    try {
      const response = await api.post('/api/auth/verify-token'); // ✅ Fixed endpoint
      return response.data;
    } catch (error) {
      console.error('❌ Token verification failed:', error);
      throw error;
    }
  },

  logout() {
    clearAuthData();
    return api.post('/api/auth/logout'); // ✅ Fixed endpoint
  },

  getToken() {
    return localStorage.getItem('smart_attendance_token');
  },

  getCurrentUser() {
    const userStr = localStorage.getItem('smart_attendance_user');
    return userStr ? JSON.parse(userStr) : null;
  },

  isAuthenticated() {
    const token = this.getToken();
    return !!token;
  }
};

export default api;
export { clearAuthData };