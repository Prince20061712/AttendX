// client/src/services/adminService.js
import api from './api';

// Mock data for development fallback
const mockDashboardData = {
  totalUsers: 150,
  totalFaculty: 15,
  totalSubjects: 25,
  todayAttendance: 45,
  attendanceRate: 85,
  overview: {
    totalStudents: 120,
    totalFaculty: 12,
    totalAdmins: 3,
    totalSubjects: 25,
    todayPresent: 45,
    todayTotal: 50,
    averageAttendance: 85
  }
};

export const adminService = {
  // Dashboard - ✅ FIXED: Correct endpoint with /api/admin/
  async getDashboardData(period = 'week') {
    try {
      console.log('📊 Fetching dashboard data from:', `/api/admin/dashboard?period=${period}`);
      const response = await api.get('/api/admin/dashboard', { 
        params: { period } 
      });
      console.log('✅ Dashboard API response:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Failed to fetch dashboard data from API:', error);
      console.log('🔄 Using mock data for development');
      // Return mock data for development
      return { success: true, data: mockDashboardData };
    }
  },

  // Analytics - ✅ FIXED: Correct endpoint
  async getAnalytics(period = 'month') {
    try {
      const response = await api.get('/api/admin/analytics', {
        params: { period }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch analytics');
    }
  },

  // Branches - ✅ FIXED: Correct endpoint
  async getBranches() {
    try {
      const response = await api.get('/api/admin/branches');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch branches:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch branches');
    }
  },

  async addBranch(branchData) {
    try {
      const response = await api.post('/api/admin/branches', branchData);
      return response.data;
    } catch (error) {
      console.error('Failed to add branch:', error);
      throw new Error(error.response?.data?.message || 'Failed to add branch');
    }
  },

  // Subjects - ✅ FIXED: Correct endpoint
  async getSubjects(filters = {}) {
    try {
      const response = await api.get('/api/admin/subjects', { 
        params: filters 
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch subjects:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch subjects');
    }
  },

  async addSubject(subjectData) {
    try {
      const response = await api.post('/api/admin/subjects', subjectData);
      return response.data;
    } catch (error) {
      console.error('Failed to add subject:', error);
      throw new Error(error.response?.data?.message || 'Failed to add subject');
    }
  },

  // Users - ✅ FIXED: Correct endpoint
  async getUsers(filters = {}) {
    try {
      const response = await api.get('/api/admin/users', { 
        params: filters 
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch users:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch users');
    }
  },

  // ✅ FIXED: Properly defined addUser method
  async addUser(userData) {
    try {
      console.log('📝 Adding user with data:', userData);
      
      // Format the data based on role
      const formattedData = {
        name: userData.name,
        email: userData.email,
        role: userData.role,
        password: userData.password || 'defaultPassword123', // Provide a default password
        department: userData.department || userData.branch
      };

      // Add role-specific fields
      if (userData.role === 'student') {
        formattedData.studentId = userData.studentId;
        formattedData.year = userData.year;
      } else if (userData.role === 'faculty') {
        formattedData.facultyId = userData.facultyId || `FAC${Date.now()}`;
      }

      const response = await api.post('/api/admin/users', formattedData);
      console.log('✅ User added successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Failed to add user:', error);
      throw error;
    }
  },

  // ✅ FIXED: Properly defined addBulkUsers method
  async addBulkUsers(bulkData) {
    try {
      console.log('📝 Adding bulk users:', bulkData);
      
      const formattedData = bulkData.users.map(user => ({
        email: user.email,
        role: user.role,
        name: user.email.split('@')[0], // Generate name from email
        password: 'defaultPassword123',
        department: user.department || 'Computer Science' // Use provided department or default
      }));

      const response = await api.post('/api/admin/users/bulk', {
        users: formattedData,
        role: bulkData.role
      });
      return response.data;
    } catch (error) {
      console.error('Failed to add bulk users:', error);
      throw error;
    }
  },

  // Attendance - ✅ FIXED: Correct endpoint
  async getStudentAttendance(email, filters = {}) {
    try {
      const response = await api.get(`/api/admin/attendance/student/${email}`, {
        params: filters
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch student attendance:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch student attendance');
    }
  },

  async getGeneralAttendance(filters = {}) {
    try {
      const response = await api.get('/api/admin/attendance/general', {
        params: filters
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch general attendance:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch general attendance');
    }
  },

  // Reports - ✅ FIXED: Correct endpoint
  async generateReport(reportData) {
    try {
      const response = await api.post('/api/admin/reports', reportData);
      return response.data;
    } catch (error) {
      console.error('Failed to generate report:', error);
      throw new Error(error.response?.data?.message || 'Failed to generate report');
    }
  },

  // New method for dashboard stats
  async getDashboardStats() {
    try {
      const data = await this.getDashboardData();
      return data.data || data;
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
      return mockDashboardData;
    }
  },

  // Additional user management methods
  async updateUser(userId, userData) {
    try {
      const response = await api.put(`/api/admin/users/${userId}`, userData);
      return response.data;
    } catch (error) {
      console.error('Failed to update user:', error);
      throw new Error(error.response?.data?.message || 'Failed to update user');
    }
  },

  async deleteUser(userId) {
    try {
      const response = await api.delete(`/api/admin/users/${userId}`);
      return response.data;
    } catch (error) {
      console.error('Failed to delete user:', error);
      throw new Error(error.response?.data?.message || 'Failed to delete user');
    }
  },

  // System settings
  async updateSettings(settingsData) {
    try {
      const response = await api.put('/api/admin/settings', settingsData);
      return response.data;
    } catch (error) {
      console.error('Failed to update settings:', error);
      throw new Error(error.response?.data?.message || 'Failed to update settings');
    }
  },

  // Get system settings
  async getSettings() {
    try {
      const response = await api.get('/api/admin/settings');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch settings:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch settings');
    }
  }
};

export default adminService;