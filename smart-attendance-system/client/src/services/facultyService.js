import api from './api';

const facultyService = {
  // Get dashboard statistics
  async getDashboardStats() {
    try {
      const response = await api.get('/api/faculty/dashboard');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch faculty dashboard stats:', error);
      throw error;
    }
  },

  // Get faculty subjects
  async getSubjects() {
    try {
      const response = await api.get('/api/faculty/subjects');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch subjects:', error);
      throw error;
    }
  },

  // Get available subjects (not assigned to faculty)
  async getAvailableSubjects() {
    try {
      const response = await api.get('/api/faculty/subjects/available');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch available subjects:', error);
      throw error;
    }
  },

  // Get students for a specific subject/class
  async getStudents(subjectId, branch, semester) {
    try {
      const params = {};
      if (subjectId) params.subjectId = subjectId;
      if (branch) params.branch = branch;
      if (semester) params.semester = semester;
      
      const response = await api.get('/api/faculty/students', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch students:', error);
      throw error;
    }
  },

  // Generate QR code
  async generateQRCode(subjectId, duration = 15) {
    try {
      const response = await api.post('/api/faculty/generate-qr', {
        subjectId,
        duration
      });
      return response.data;
    } catch (error) {
      console.error('Failed to generate QR code:', error);
      throw error;
    }
  },

  // Get active QR codes
  async getActiveQRCodes() {
    try {
      const response = await api.get('/api/faculty/qr-codes/active');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch active QR codes:', error);
      throw error;
    }
  },

  // Stop QR code
  async stopQRCode(qrId) {
    try {
      const response = await api.put(`/api/faculty/qr-codes/${qrId}/stop`);
      return response.data;
    } catch (error) {
      console.error('Failed to stop QR code:', error);
      throw error;
    }
  },

  // Get attendance records with filters
  async getAttendance(subjectId, startDate, endDate) {
    try {
      const params = {};
      if (subjectId) params.subjectId = subjectId;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      
      const response = await api.get('/api/faculty/attendance', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
      throw error;
    }
  },

  // Get attendance history with pagination
  async getAttendanceHistory(page = 1, limit = 20) {
    try {
      const response = await api.get('/api/faculty/attendance/history', {
        params: { page, limit }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch attendance history:', error);
      throw error;
    }
  },

  // Mark manual attendance
  async markManualAttendance(studentEmail, subjectId, date = new Date()) {
    try {
      const response = await api.post('/api/faculty/mark-manual', {
        studentEmail,
        subjectId,
        date
      });
      return response.data;
    } catch (error) {
      console.error('Failed to mark manual attendance:', error);
      throw error;
    }
  },

  // Add student manually (with reason)
  async addStudentManualAttendance(studentEmail, subjectId, reason = '') {
    try {
      const response = await api.post('/api/faculty/students/manual-attendance', {
        studentEmail,
        subjectId,
        reason
      });
      return response.data;
    } catch (error) {
      console.error('Failed to add student manually:', error);
      throw error;
    }
  },

  // Get class attendance by session
  async getClassAttendance(sessionId) {
    try {
      const response = await api.get(`/api/faculty/attendance/class/${sessionId}`);
      return response.data;
    } catch (error) {
      console.error('Failed to fetch class attendance:', error);
      throw error;
    }
  },

  // Get faculty profile
  async getProfile() {
    try {
      const response = await api.get('/api/faculty/profile');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch faculty profile:', error);
      throw error;
    }
  },

  // Update faculty profile
  async updateProfile(profileData) {
    try {
      const response = await api.put('/api/faculty/profile', profileData);
      return response.data;
    } catch (error) {
      console.error('Failed to update faculty profile:', error);
      throw error;
    }
  },

  // Process QR scan (for student app - if needed on frontend)
  async processQRScan(token, faceData = null) {
    try {
      const response = await api.post('/api/faculty/process-scan', {
        token,
        faceData
      });
      return response.data;
    } catch (error) {
      console.error('Failed to process QR scan:', error);
      throw error;
    }
  }
};

export default facultyService;