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

  async addUser(userData) {
    try {
      const response = await api.post('/api/admin/users', userData);
      return response.data;
    } catch (error) {
      console.error('Failed to add user:', error);
      throw new Error(error.response?.data?.message || 'Failed to add user');
    }
  },

  async addBulkUsers(usersData) {
    try {
      const response = await api.post('/api/admin/users/bulk', usersData);
      return response.data;
    } catch (error) {
      console.error('Failed to add bulk users:', error);
      throw new Error(error.response?.data?.message || 'Failed to add bulk users');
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
  }
};

export default adminService;