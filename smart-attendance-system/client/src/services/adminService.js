import api from './api';

export const adminService = {
  // Dashboard
  async getDashboardData(period = 'week') {
    try {
      const response = await api.get('/admin/dashboard', { 
        params: { period } 
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch dashboard data');
    }
  },

  // Analytics
  async getAnalytics(period = 'month') {
    try {
      const response = await api.get('/admin/analytics', {
        params: { period }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch analytics');
    }
  },

  // Branches
  async getBranches() {
    try {
      const response = await api.get('/admin/branches');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch branches:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch branches');
    }
  },

  async addBranch(branchData) {
    try {
      const response = await api.post('/admin/branches', branchData);
      return response.data;
    } catch (error) {
      console.error('Failed to add branch:', error);
      throw new Error(error.response?.data?.message || 'Failed to add branch');
    }
  },

  // Subjects
  async getSubjects(filters = {}) {
    try {
      const response = await api.get('/admin/subjects', { 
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
      const response = await api.post('/admin/subjects', subjectData);
      return response.data;
    } catch (error) {
      console.error('Failed to add subject:', error);
      throw new Error(error.response?.data?.message || 'Failed to add subject');
    }
  },

  // Users
  async getUsers(filters = {}) {
    try {
      const response = await api.get('/admin/users', { 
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
      const response = await api.post('/admin/users', userData);
      return response.data;
    } catch (error) {
      console.error('Failed to add user:', error);
      throw new Error(error.response?.data?.message || 'Failed to add user');
    }
  },

  async addBulkUsers(usersData) {
    try {
      const response = await api.post('/admin/users/bulk', usersData);
      return response.data;
    } catch (error) {
      console.error('Failed to add bulk users:', error);
      throw new Error(error.response?.data?.message || 'Failed to add bulk users');
    }
  },

  // Attendance
  async getStudentAttendance(email, filters = {}) {
    try {
      const response = await api.get(`/admin/attendance/student/${email}`, {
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
      const response = await api.get('/admin/attendance/general', {
        params: filters
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch general attendance:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch general attendance');
    }
  },

  // Reports
  async generateReport(reportData) {
    try {
      const response = await api.post('/admin/reports', reportData);
      return response.data;
    } catch (error) {
      console.error('Failed to generate report:', error);
      throw new Error(error.response?.data?.message || 'Failed to generate report');
    }
  }
};

export default adminService;