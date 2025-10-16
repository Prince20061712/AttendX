import api from './api';

const studentService = {
  // Get dashboard data
  getDashboardData: async () => {
    try {
      const response = await api.get('/api/student/dashboard');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch student dashboard data:', error);
      throw error;
    }
  },

  // Get attendance sheet with filters
  getAttendanceSheet: async (subjectId, month, year, semester) => {
    try {
      const params = {};
      if (subjectId) params.subjectId = subjectId;
      if (month) params.month = month;
      if (year) params.year = year;
      if (semester) params.semester = semester;
      
      const response = await api.get('/api/student/attendance-sheet', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch attendance sheet:', error);
      throw error;
    }
  },

  // Get attendance history with pagination and filters
  getAttendanceHistory: async (page = 1, limit = 20, subject, status) => {
    try {
      const params = { page, limit };
      if (subject) params.subject = subject;
      if (status) params.status = status;
      
      const response = await api.get('/api/student/attendance/history', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch attendance history:', error);
      throw error;
    }
  },

  // Register face data
  registerFace: async (faceData) => {
    try {
      const response = await api.post('/api/student/register-face', {
        faceData
      });
      return response.data;
    } catch (error) {
      console.error('Failed to register face:', error);
      throw error;
    }
  },

  // Scan QR code with face verification
  scanQRCode: async (qrToken, faceData, location = null) => {
    try {
      const response = await api.post('/api/student/scan-qr', {
        qrToken,
        faceData,
        location
      });
      return response.data;
    } catch (error) {
      console.error('Failed to scan QR code:', error);
      throw error;
    }
  },

  // Mark attendance (alias for scanQRCode)
  markAttendance: async (qrToken, faceData, location = null) => {
    return studentService.scanQRCode(qrToken, faceData, location);
  },

  // Get profile
  getProfile: async () => {
    try {
      const response = await api.get('/api/student/profile');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch student profile:', error);
      throw error;
    }
  },

  // Update profile
  updateProfile: async (profileData) => {
    try {
      const response = await api.put('/api/student/profile', profileData);
      return response.data;
    } catch (error) {
      console.error('Failed to update profile:', error);
      throw error;
    }
  },

  // Get student's subjects
  getSubjects: async () => {
    try {
      const response = await api.get('/api/student/subjects');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch subjects:', error);
      throw error;
    }
  },

  // Get class schedule
  getSchedule: async (period = 'today') => {
    try {
      const response = await api.get('/api/student/schedule', {
        params: { period }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch schedule:', error);
      throw error;
    }
  },

  // Get attendance with date range (alternative method)
  getAttendance: async (subjectId, startDate, endDate) => {
    try {
      const params = {};
      if (subjectId) params.subjectId = subjectId;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      
      const response = await api.get('/api/student/attendance', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
      throw error;
    }
  },

  // Get dashboard stats (alias for getDashboardData)
  getDashboardStats: async () => {
    return studentService.getDashboardData();
  }
};

export default studentService;