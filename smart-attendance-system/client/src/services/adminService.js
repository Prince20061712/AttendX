import api from './api';

// Cache configuration
const CACHE_CONFIG = {
  DEFAULT_TTL: 5 * 60 * 1000, // 5 minutes
  USER_LIST_TTL: 2 * 60 * 1000, // 2 minutes for user lists
  BRANCH_TTL: 10 * 60 * 1000, // 10 minutes for branches
  SEARCH_TTL: 60 * 1000, // 1 minute for search results
  MAX_CACHE_SIZE: 100,
};

class CacheManager {
  constructor() {
    this.cache = new Map();
    this.maxSize = CACHE_CONFIG.MAX_CACHE_SIZE;
  }

  set(key, data, ttl = CACHE_CONFIG.DEFAULT_TTL) {
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(key, {
      data,
      expiry: Date.now() + ttl,
    });
  }

  get(key) {
    const item = this.cache.get(key);
    if (!item) return null;

    if (Date.now() > item.expiry) {
      this.cache.delete(key);
      return null;
    }

    return item.data;
  }

  delete(key) {
    return this.cache.delete(key);
  }

  clear() {
    this.cache.clear();
  }

  clearPattern(pattern) {
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
      }
    }
  }

  getSize() {
    return this.cache.size;
  }

  getKeys() {
    return Array.from(this.cache.keys());
  }
}

class AdminService {
  constructor() {
    this.baseURL = '/api/admin';
    this.cache = new CacheManager();
    this.requestQueue = new Map();
    this.retryConfig = {
      maxRetries: 3,
      retryDelay: 1000,
    };
  }

  // Request deduplication helper
  async deduplicatedRequest(key, requestFn) {
    if (this.requestQueue.has(key)) {
      return this.requestQueue.get(key);
    }

    const promise = requestFn().finally(() => {
      this.requestQueue.delete(key);
    });

    this.requestQueue.set(key, promise);
    return promise;
  }

  // Retry helper with exponential backoff
  async retryRequest(requestFn, retries = this.retryConfig.maxRetries) {
    try {
      return await requestFn();
    } catch (error) {
      if (retries > 0 && this.shouldRetry(error)) {
        const delay = this.retryConfig.retryDelay * Math.pow(2, this.retryConfig.maxRetries - retries);
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.retryRequest(requestFn, retries - 1);
      }
      throw error;
    }
  }

  shouldRetry(error) {
    // Retry on network errors or 5xx status codes
    return !error.response || (error.response.status >= 500 && error.response.status < 600);
  }

  // Cache key generator
  generateCacheKey(endpoint, params = {}) {
    const sortedParams = Object.keys(params)
      .sort()
      .map(key => `${key}=${JSON.stringify(params[key])}`)
      .join('&');
    
    return `${endpoint}${sortedParams ? `?${sortedParams}` : ''}`;
  }

  // Enhanced Dashboard Services
  async getDashboardData(period = 'week', useCache = true) {
    const cacheKey = this.generateCacheKey(`${this.baseURL}/dashboard`, { period });

    if (useCache) {
      const cached = this.cache.get(cacheKey);
      if (cached) return cached;
    }

    return this.deduplicatedRequest(cacheKey, async () => {
      try {
        const response = await this.retryRequest(() => 
          api.get(`${this.baseURL}/dashboard`, { params: { period } })
        );
        const data = response.data;
        
        if (useCache) {
          this.cache.set(cacheKey, data);
        }
        
        return data;
      } catch (error) {
        throw this.handleError(error);
      }
    });
  }

  async getAnalytics(period = 'month', metrics = [], useCache = true) {
    const cacheKey = this.generateCacheKey(`${this.baseURL}/analytics`, { period, metrics });

    if (useCache) {
      const cached = this.cache.get(cacheKey);
      if (cached) return cached;
    }

    try {
      const response = await api.get(`${this.baseURL}/analytics`, {
        params: { period, metrics: metrics.join(',') }
      });
      
      const data = response.data;
      
      if (useCache) {
        this.cache.set(cacheKey, data);
      }
      
      return data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Enhanced User Management with pagination and filtering
  async getUsers(filters = {}, options = { useCache: true }) {
    const cacheKey = this.generateCacheKey(`${this.baseURL}/users`, filters);

    if (options.useCache) {
      const cached = this.cache.get(cacheKey);
      if (cached) return cached;
    }

    try {
      const response = await this.retryRequest(() =>
        api.get(`${this.baseURL}/users`, { 
          params: {
            page: filters.page || 1,
            limit: filters.limit || 50,
            sortBy: filters.sortBy || 'createdAt',
            order: filters.order || 'desc',
            ...filters
          }
        })
      );
      
      const data = response.data;
      
      if (options.useCache) {
        this.cache.set(cacheKey, data, CACHE_CONFIG.USER_LIST_TTL);
      }
      
      return data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Enhanced user registration with validation
  async addUser(userData, options = { sendWelcomeEmail: true, autoApprove: true }) {
    try {
      // Validate required fields
      this.validateUserData(userData);

      const profileFromUser = userData.profile || {};

      // Prepare data for API
      const apiData = {
        email: userData.email.toLowerCase().trim(),
        password: userData.password || this.generateTempPassword(),
        role: userData.role,
        profile: {
          fullName: (userData.name || profileFromUser.fullName || userData.email.split('@')[0])?.trim(),
          department: (userData.department || profileFromUser.department)?.trim(),
          ...profileFromUser
        },
        options
      };

      // Remove undefined values from profile
      Object.keys(apiData.profile).forEach(key => {
        if (apiData.profile[key] === undefined) {
          delete apiData.profile[key];
        }
      });

      // Role-specific fields
      if (userData.role === 'student') {
        if (!userData.rollNumber && !profileFromUser.rollNumber) {
          throw new Error('Roll number is required for students');
        }
        apiData.rollNumber = (userData.rollNumber || profileFromUser.rollNumber)?.toString();
        apiData.profile.rollNumber = apiData.rollNumber;
        apiData.profile.branch = (userData.branch || profileFromUser.branch)?.trim();
        apiData.profile.semester = parseInt(userData.semester || profileFromUser.semester || 1);
        apiData.profile.year = parseInt(userData.year || profileFromUser.year || 1);
      } else if (userData.role === 'faculty') {
        apiData.employeeId = profileFromUser.employeeId || `EMP${Date.now().toString().slice(-6)}`;
        apiData.profile.employeeId = apiData.employeeId;
        apiData.profile.designation = (profileFromUser.designation || 'Professor')?.trim();
        apiData.profile.department = (userData.department || profileFromUser.department)?.trim();
      }

      const response = await api.post(`${this.baseURL}/users`, apiData);
      
      // Clear user-related cache
      this.cache.clearPattern(`${this.baseURL}/users`);
      
      return {
        ...response.data,
        temporaryPassword: userData.password ? undefined : apiData.password
      };
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Update user
  async updateUser(userId, userData) {
    try {
      const response = await api.put(`${this.baseURL}/users/${userId}`, userData);
      
      // Clear user-related cache
      this.cache.clearPattern(`${this.baseURL}/users`);
      
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Delete user
  async deleteUser(userId) {
    try {
      const response = await api.delete(`${this.baseURL}/users/${userId}`);
      
      // Clear user-related cache
      this.cache.clearPattern(`${this.baseURL}/users`);
      
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Enhanced bulk user import with progress tracking
  async addBulkUsers(bulkData, options = {}) {
    const results = {
      successful: [],
      failed: [],
      total: bulkData.length
    };

    // Validate all data first
    for (let i = 0; i < bulkData.length; i++) {
      try {
        this.validateUserData(bulkData[i]);
      } catch (error) {
        results.failed.push({
          email: bulkData[i].email,
          error: error.message,
          index: i,
          type: 'validation'
        });
      }
    }

    // If validation failures, return early
    if (results.failed.length > 0 && options.stopOnFirstError) {
      return results;
    }

    // Process valid entries
    const validEntries = bulkData.filter((_, index) => 
      !results.failed.some(failed => failed.index === index)
    );

    for (let i = 0; i < validEntries.length; i++) {
      try {
        const userData = validEntries[i];
        const result = await this.addUser(userData, options);
        
        results.successful.push({
          email: userData.email,
          data: result,
          index: bulkData.indexOf(userData)
        });

        // Call progress callback if provided
        if (options.onProgress) {
          options.onProgress({
            processed: i + 1,
            total: validEntries.length,
            current: userData.email,
            successful: results.successful.length,
            failed: results.failed.length
          });
        }

        // Small delay to prevent overwhelming the server
        if (options.delayBetweenRequests) {
          await new Promise(resolve => setTimeout(resolve, options.delayBetweenRequests));
        }
      } catch (error) {
        const originalIndex = bulkData.indexOf(validEntries[i]);
        results.failed.push({
          email: validEntries[i].email,
          error: error.message,
          index: originalIndex,
          type: 'processing'
        });

        // Stop on first error if configured
        if (options.stopOnFirstError) {
          break;
        }
      }
    }

    // Clear cache after bulk operation
    this.cache.clearPattern(`${this.baseURL}/users`);

    return results;
  }

  // Enhanced user search with multiple criteria
  async searchUsers(query, filters = {}) {
    const cacheKey = this.generateCacheKey(`${this.baseURL}/users/search`, { query, ...filters });

    try {
      const response = await api.get(`${this.baseURL}/users/search`, {
        params: {
          query,
          limit: filters.limit || 20,
          role: filters.role,
          department: filters.department,
          ...filters
        }
      });

      const data = response.data;
      this.cache.set(cacheKey, data, CACHE_CONFIG.SEARCH_TTL);
      
      return data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Batch operations for users
  async batchUpdateUsers(userIds, updateData) {
    try {
      const response = await api.patch(`${this.baseURL}/users/batch`, {
        userIds,
        updateData
      });

      this.cache.clearPattern(`${this.baseURL}/users`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async batchDeleteUsers(userIds) {
    try {
      const response = await api.post(`${this.baseURL}/users/batch-delete`, { userIds });

      this.cache.clearPattern(`${this.baseURL}/users`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Enhanced Subject Management
  async getSubjects(filters = {}, options = { useCache: true }) {
    const cacheKey = this.generateCacheKey(`${this.baseURL}/subjects`, filters);

    if (options.useCache) {
      const cached = this.cache.get(cacheKey);
      if (cached) return cached;
    }

    try {
      const response = await api.get(`${this.baseURL}/subjects`, { 
        params: {
          page: filters.page || 1,
          limit: filters.limit || 100,
          ...filters
        }
      });
      
      const data = response.data;
      
      if (options.useCache) {
        this.cache.set(cacheKey, data);
      }
      
      return data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async addSubject(subjectData) {
    try {
      const response = await api.post(`${this.baseURL}/subjects`, subjectData);
      
      // Clear subject-related cache
      this.cache.clearPattern(`${this.baseURL}/subjects`);
      
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Enhanced Faculty Assignment with conflict detection
  async assignSubjectToFaculty(assignmentData, options = { checkConflicts: true }) {
    try {
      if (options.checkConflicts) {
        const conflicts = await this.checkAssignmentConflicts(assignmentData);
        if (conflicts.length > 0) {
          const conflictError = new Error(`Assignment conflicts detected: ${conflicts.join(', ')}`);
          conflictError.conflicts = conflicts;
          conflictError.code = 'ASSIGNMENT_CONFLICT';
          throw conflictError;
        }
      }

      const response = await api.post(`${this.baseURL}/faculty/assign-subject`, {
        ...assignmentData,
        startDate: assignmentData.startDate || new Date().toISOString().split('T')[0],
        status: 'active'
      });

      // Clear relevant caches
      this.cache.clearPattern(`${this.baseURL}/faculty`);
      this.cache.clearPattern(`${this.baseURL}/subjects`);
      this.cache.clearPattern(`${this.baseURL}/assignments`);

      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async checkAssignmentConflicts(assignmentData) {
    try {
      const response = await api.post(`${this.baseURL}/faculty/check-conflicts`, assignmentData);
      return response.data.conflicts || [];
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Faculty Assignment Management
  async getFacultyAssignments(filters = {}) {
    const cacheKey = this.generateCacheKey(`${this.baseURL}/faculty-assignments`, filters);

    try {
      const cached = this.cache.get(cacheKey);
      if (cached) return cached;

      const response = await api.get(`${this.baseURL}/faculty-assignments`, { 
        params: filters 
      });
      
      const data = response.data;
      this.cache.set(cacheKey, data, CACHE_CONFIG.USER_LIST_TTL);
      
      return data;
    } catch (error) {
      console.error('Get faculty assignments error:', error);
      // Return empty structure as fallback
      return { assignments: [], total: 0, page: 1, totalPages: 0 };
    }
  }

  async removeFacultyAssignment(assignmentId) {
    try {
      const response = await api.delete(`${this.baseURL}/faculty-assignments/${assignmentId}`);
      
      // Clear relevant caches
      this.cache.clearPattern(`${this.baseURL}/faculty`);
      this.cache.clearPattern(`${this.baseURL}/assignments`);
      
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Branch Management
  async getBranches() {
    const cacheKey = this.generateCacheKey(`${this.baseURL}/branches`);

    try {
      const cached = this.cache.get(cacheKey);
      if (cached) return cached;

      const response = await api.get(`${this.baseURL}/branches`);
      const data = response.data;
      
      this.cache.set(cacheKey, data, CACHE_CONFIG.BRANCH_TTL);
      
      return data;
    } catch (error) {
      console.error('Get branches error:', error);
      // Return default branches as fallback
      return [
        { _id: 'cs', name: 'Computer Science', department: 'Computer Science' },
        { _id: 'it', name: 'Information Technology', department: 'Information Technology' },
        { _id: 'ai', name: 'Artificial Intelligence', department: 'Computer Science' },
        { _id: 'ds', name: 'Data Science', department: 'Data Science' }
      ];
    }
  }

  async addBranch(branchData) {
    try {
      const response = await api.post(`${this.baseURL}/branches`, branchData);
      
      // Clear branch-related cache
      this.cache.clearPattern(`${this.baseURL}/branches`);
      
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Attendance Management
  async getStudentAttendance(email, filters = {}) {
    try {
      const response = await api.get(`${this.baseURL}/attendance/student/${email}`, {
        params: filters
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async getGeneralAttendance(filters = {}) {
    try {
      const response = await api.get(`${this.baseURL}/attendance/general`, { 
        params: filters 
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Reports Management
  async generateReport(reportData) {
    try {
      const response = await api.post(`${this.baseURL}/reports/generate`, reportData);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Export functionality
  async exportData(type, filters = {}) {
    try {
      const response = await api.post(`${this.baseURL}/export`, {
        type,
        filters,
        format: 'csv'
      }, {
        responseType: 'blob'
      });

      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // System health check
  async getSystemHealth() {
    try {
      const response = await api.get(`${this.baseURL}/system/health`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Backup and restore operations
  async createBackup(backupData = {}) {
    try {
      const response = await api.post(`${this.baseURL}/backup`, backupData);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async getBackups() {
    try {
      const response = await api.get(`${this.baseURL}/backups`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Utility methods
  validateUserData(userData) {
    const required = ['email', 'role'];
    const missing = required.filter(field => !userData[field]);
    
    if (missing.length > 0) {
      throw new Error(`Missing required fields: ${missing.join(', ')}`);
    }

    if (!this.isValidEmail(userData.email)) {
      throw new Error('Invalid email format');
    }

    if (userData.role === 'student' && !userData.rollNumber && !userData.profile?.rollNumber) {
      throw new Error('Roll number is required for students');
    }

    // Validate password strength if provided
    if (userData.password && !this.isValidPassword(userData.password)) {
      throw new Error('Password must be at least 8 characters long and contain letters and numbers');
    }
  }

  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  isValidPassword(password) {
    return password.length >= 8 && /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
  }

  generateTempPassword() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%';
    let password = '';
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
  }

  // Cache management methods
  clearCache(pattern = null) {
    if (pattern) {
      this.cache.clearPattern(pattern);
    } else {
      this.cache.clear();
    }
  }

  getCacheStats() {
    return {
      size: this.cache.getSize(),
      keys: this.cache.getKeys()
    };
  }

  // Enhanced error handling with logging
  handleError(error) {
    const errorInfo = {
      message: 'An unexpected error occurred',
      status: -1,
      code: 'UNKNOWN_ERROR',
      timestamp: new Date().toISOString()
    };

    if (error.response) {
      errorInfo.message = error.response.data?.message || 'Request failed';
      errorInfo.status = error.response.status;
      errorInfo.code = error.response.data?.code || `HTTP_${error.response.status}`;
      errorInfo.data = error.response.data;
    } else if (error.request) {
      errorInfo.message = 'Network error. Please check your connection.';
      errorInfo.status = 0;
      errorInfo.code = 'NETWORK_ERROR';
    } else {
      errorInfo.message = error.message || 'An unexpected error occurred';
      errorInfo.code = error.code || 'CLIENT_ERROR';
    }

    // Log error for monitoring
    console.error('AdminService Error:', errorInfo);

    // Create a proper Error object with the formatted message
    const formattedError = new Error(errorInfo.message);
    formattedError.status = errorInfo.status;
    formattedError.code = errorInfo.code;
    formattedError.timestamp = errorInfo.timestamp;
    formattedError.originalError = error;

    // Add additional context for specific error types
    if (error.conflicts) {
      formattedError.conflicts = error.conflicts;
    }

    return formattedError;
  }
}

// Create singleton instance
const adminService = new AdminService();

export default adminService;