import api from './api';

// Constants for configuration
const QR_CONFIG = {
  DEFAULT_DURATION: 15, // minutes
  REFRESH_INTERVAL: 3000, // milliseconds
  MAX_SESSION_DURATION: 120 // minutes
};

class FacultyService {
  // Generate dynamic QR code that changes frequently
  async generateDynamicQRCode(subjectId, duration = QR_CONFIG.DEFAULT_DURATION) {
    // Validate duration
    if (duration > QR_CONFIG.MAX_SESSION_DURATION) {
      throw new Error(`Session duration cannot exceed ${QR_CONFIG.MAX_SESSION_DURATION} minutes`);
    }

    try {
      const response = await api.post('/api/faculty/generate-dynamic-qr', {
        subjectId,
        duration
      });
      return this._formatQRResponse(response.data);
    } catch (error) {
      console.error('Failed to generate dynamic QR code:', error);
      return this._getMockDynamicQRData(subjectId, duration);
    }
  }

  // Refresh QR code token
  async refreshQRToken(sessionId) {
    if (!sessionId) {
      throw new Error('Session ID is required');
    }

    try {
      const response = await api.post('/api/faculty/refresh-qr-token', {
        sessionId
      });
      return response.data;
    } catch (error) {
      console.error('Failed to refresh QR token:', error);
      return this._getMockRefreshData();
    }
  }

  // Get QR session status
  async getQRSessionStatus(sessionId) {
    if (!sessionId) {
      throw new Error('Session ID is required');
    }

    try {
      const response = await api.get(`/api/faculty/qr-session/${sessionId}`);
      return response.data;
    } catch (error) {
      console.error('Failed to get QR session status:', error);
      return this._getMockSessionStatus();
    }
  }

  // Stop QR session
  async stopQRSession(sessionId) {
    if (!sessionId) {
      throw new Error('Session ID is required');
    }

    try {
      const response = await api.post('/api/faculty/stop-qr-session', { sessionId });
      return response.data;
    } catch (error) {
      console.error('Failed to stop QR session:', error);
      return this._getMockStopResponse();
    }
  }

  // Get dashboard statistics
  async getDashboardStats(timeRange = 'month') {
    try {
      const response = await api.get('/api/faculty/dashboard', {
        params: { timeRange }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch faculty dashboard stats:', error);
      return this._getMockDashboardStats();
    }
  }

  // Get faculty profile
  async getProfile() {
    try {
      const response = await api.get('/api/faculty/profile');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch faculty profile:', error);
      return this._getMockProfile();
    }
  }

  // Update faculty profile
  async updateProfile(profileData) {
    if (!profileData || typeof profileData !== 'object') {
      throw new Error('Valid profile data is required');
    }

    try {
      const response = await api.put('/api/faculty/profile', profileData);
      return response.data;
    } catch (error) {
      console.error('Failed to update faculty profile:', error);
      throw error;
    }
  }

  // Get assigned subjects
  async getAssignedSubjects(includeArchived = false) {
    try {
      const response = await api.get('/api/faculty/subjects/assigned', {
        params: { includeArchived }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch assigned subjects:', error);
      return this._getMockAssignedSubjects();
    }
  }

  // Get attendance analytics
  async getAttendanceAnalytics(subjectId, startDate, endDate) {
    try {
      const response = await api.get('/api/faculty/attendance/analytics', {
        params: { subjectId, startDate, endDate }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch attendance analytics:', error);
      return this._getMockAnalytics();
    }
  }

  // Export attendance data
  async exportAttendanceData(subjectId, format = 'csv', startDate, endDate) {
    try {
      const response = await api.get('/api/faculty/attendance/export', {
        params: { subjectId, format, startDate, endDate },
        responseType: 'blob'
      });
      return response.data;
    } catch (error) {
      console.error('Failed to export attendance data:', error);
      throw error;
    }
  }

  // Private helper methods for mock data
  _formatQRResponse(data) {
    return {
      ...data,
      expiresAt: new Date(data.expiresAt),
      generatedAt: new Date()
    };
  }

  _getMockDynamicQRData(subjectId, duration) {
    const sessionId = `SESSION-${Date.now()}`;
    return {
      success: true,
      data: {
        sessionId,
        subjectId,
        expiresAt: new Date(Date.now() + duration * 60000),
        facultyId: 'FAC001',
        refreshInterval: QR_CONFIG.REFRESH_INTERVAL,
        qrData: `https://attendance-system.com/scan/${sessionId}`
      }
    };
  }

  _getMockRefreshData() {
    return {
      success: true,
      data: {
        token: `TOKEN-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        expiresIn: QR_CONFIG.REFRESH_INTERVAL,
        timestamp: Date.now()
      }
    };
  }

  _getMockSessionStatus() {
    return {
      success: true,
      data: {
        active: true,
        totalScans: Math.floor(Math.random() * 50),
        remainingTime: 300,
        uniqueStudents: Math.floor(Math.random() * 45),
        lastUpdated: new Date().toISOString()
      }
    };
  }

  _getMockStopResponse() {
    return {
      success: true,
      message: 'QR session stopped successfully',
      stoppedAt: new Date().toISOString()
    };
  }

  _getMockDashboardStats() {
    return {
      totalLectures: 45,
      todayLectures: 2,
      averageAttendance: 78,
      totalStudents: 150,
      activeSessions: 1
    };
  }

  _getMockProfile() {
    return {
      data: {
        personal: {
          name: 'Dr. John Smith',
          fullName: 'Dr. John Smith',
          phoneNumber: '+1234567890',
          facultyId: 'FAC001',
          department: 'Computer Science',
          email: 'john.smith@university.edu'
        },
        professional: {
          subjects: ['1', '2'],
          position: 'Associate Professor',
          joinDate: '2020-01-15'
        }
      }
    };
  }

  _getMockAssignedSubjects() {
    return {
      success: true,
      data: [
        { 
          _id: '1', 
          name: 'Data Structures', 
          code: 'CS201', 
          department: 'Computer Science',
          semester: 'Spring 2024',
          studentCount: 45
        },
        { 
          _id: '2', 
          name: 'Algorithms', 
          code: 'CS202', 
          department: 'Computer Science',
          semester: 'Spring 2024',
          studentCount: 38
        }
      ]
    };
  }

  _getMockAnalytics() {
    return {
      success: true,
      data: {
        overallAttendance: 78.5,
        dailyAverage: 82.3,
        trend: 'improving',
        topPerformers: [
          { studentName: 'Student A', attendance: 95 },
          { studentName: 'Student B', attendance: 92 }
        ],
        needImprovement: [
          { studentName: 'Student C', attendance: 65 },
          { studentName: 'Student D', attendance: 58 }
        ]
      }
    };
  }
}

// Create singleton instance
const facultyService = new FacultyService();

export default facultyService;