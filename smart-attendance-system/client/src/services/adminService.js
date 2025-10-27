import api from './api';

// Dashboard Services
export const getDashboardData = async (period = 'week') => {
  const response = await api.get(`/api/admin/dashboard?period=${period}`);
  return response.data;
};

export const getAnalytics = async (period = 'month') => {
  const response = await api.get(`/api/admin/analytics?period=${period}`);
  return response.data;
};

// User Management Services
export const getUsers = async (filters = {}) => {
  const response = await api.get('/api/admin/users', { params: filters });
  return response.data;
};

// Two-step user registration process
export const addUser = async (userData) => {
  try {
    // Step 1: Whitelist the user with complete profile data
    const profileFromUser = userData.profile || {};

    const whitelistData = {
      email: userData.email,
      role: userData.role,
      profile: {
        fullName: userData.name || profileFromUser.fullName,
        department: userData.department || profileFromUser.department,
        ...profileFromUser
      }
    };

    if (userData.role === 'student') {
      whitelistData.profile.rollNumber = userData.rollNumber || profileFromUser.rollNumber;
      whitelistData.profile.branch = userData.branch || profileFromUser.branch;
      whitelistData.profile.semester = parseInt(userData.semester || profileFromUser.semester) || 1;
    } else if (userData.role === 'faculty') {
      whitelistData.profile.employeeId = profileFromUser.employeeId || `EMP${Date.now().toString().slice(-6)}`;
      whitelistData.profile.designation = profileFromUser.designation || 'Professor';
      whitelistData.profile.department = userData.department || profileFromUser.department;
    }

    console.log('Whitelisting user with data:', whitelistData);

    const whitelistResponse = await api.post('/api/admin/users/whitelist', whitelistData);

    if (!whitelistResponse.data.success) {
      throw new Error(whitelistResponse.data.message || 'Failed to whitelist user');
    }

    // Step 2: Register the user with all required fields
    const registerData = {
      email: userData.email,
      password: userData.password || 'Welcome@123',
      role: userData.role,
      profile: whitelistData.profile,
      isPending: false,
      isWhitelisted: true
    };

    console.log('Registering user with data:', registerData);

    const registerResponse = await api.post('/api/auth/register', registerData);
    return registerResponse.data;
  } catch (error) {
    console.error('Error in addUser:', error);
    throw error;
  }
};

export const addBulkUsers = async (bulkData) => {
  // Process users one by one to ensure proper registration and approval
  const results = await Promise.all(bulkData.map(async (userData) => {
    try {
      const result = await addUser(userData);
      return { success: true, data: result, email: userData.email };
    } catch (error) {
      return { success: false, error: error.message, email: userData.email };
    }
  }));
  return {
    success: true,
    data: results
  };
};

// Subject Management Services
export const getSubjects = async (filters = {}) => {
  const response = await api.get('/api/admin/subjects', { params: filters });
  return response.data;
};

export const addSubject = async (subjectData) => {
  const response = await api.post('/api/admin/subjects', subjectData);
  return response.data;
};

// Branch Management Services
export const getBranches = async () => {
  const response = await api.get('/api/admin/branches');
  return response.data;
};

export const addBranch = async (branchData) => {
  const response = await api.post('/api/admin/branches', branchData);
  return response.data;
};

// Attendance Services
export const getStudentAttendance = async (email, filters = {}) => {
  const response = await api.get(`/api/admin/attendance/student/${email}`, { params: filters });
  return response.data;
};

export const getGeneralAttendance = async (filters = {}) => {
  const response = await api.get('/api/admin/attendance/general', { params: filters });
  return response.data;
};

// Report Services
export const generateReport = async (reportData) => {
  const response = await api.post('/api/admin/reports', reportData);
  return response.data;
};

// Face Recognition Services
export const registerFace = async (faceData) => {
  const response = await api.post('/api/admin/face/register', faceData);
  return response.data;
};

export const verifyFace = async (faceData) => {
  const response = await api.post('/api/admin/face/verify', faceData);
  return response.data;
};

// ==================== FACULTY SUBJECT ASSIGNMENT SERVICES ====================

// Get faculty members for assignment
export const getFacultyForAssignment = async (filters = {}) => {
  const response = await api.get('/api/admin/faculty/for-assignment', { params: filters });
  return response.data;
};

// Get available subjects for a faculty member
export const getAvailableSubjectsForFaculty = async (facultyId, filters = {}) => {
  const response = await api.get('/api/admin/faculty/available-subjects', { 
    params: { facultyId, ...filters } 
  });
  return response.data;
};

// Assign subject to faculty
export const assignSubjectToFaculty = async (assignmentData) => {
  const response = await api.post('/api/admin/faculty/assign-subject', assignmentData);
  return response.data;
};

// Get faculty assignments
export const getFacultyAssignments = async (filters = {}) => {
  const response = await api.get('/api/admin/faculty/assignments', { params: filters });
  return response.data;
};

// Update faculty assignment
export const updateFacultyAssignment = async (assignmentId, updateData) => {
  const response = await api.put(`/api/admin/faculty/assignments/${assignmentId}`, updateData);
  return response.data;
};

// Remove faculty assignment
export const removeFacultyAssignment = async (assignmentId) => {
  const response = await api.delete(`/api/admin/faculty/assignments/${assignmentId}`);
  return response.data;
};

// Export as both named exports and default object
const adminService = {
  // Dashboard
  getDashboardData,
  getAnalytics,
  
  // User Management
  getUsers,
  addUser,
  addBulkUsers,
  
  // Subject Management
  getSubjects,
  addSubject,
  
  // Branch Management
  getBranches,
  addBranch,
  
  // Attendance
  getStudentAttendance,
  getGeneralAttendance,
  
  // Reports
  generateReport,
  
  // Face Recognition
  registerFace,
  verifyFace,
  
  // Faculty Subject Assignment
  getFacultyForAssignment,
  getDashboardData,
  getUsers,
  addUser,
  addBulkUsers,
  getSubjects,
  addSubject,
  getBranches,
  addBranch,
  getStudentAttendance,
  getGeneralAttendance,
  generateReport,
  registerFace,
  verifyFace,
  getFacultyForAssignment,
  getAvailableSubjectsForFaculty,
  assignSubjectToFaculty,
  getFacultyAssignments,

  // Faculty Subject Management
  assignSubjectToFaculty: async (assignmentData) => {
    const response = await api.post('/api/admin/faculty/assign-subject', {
      ...assignmentData,
      startDate: new Date(),
      status: 'active'
    });
    return response.data;
  },

  // Enhanced faculty assignments
  getFacultyAssignments: async (filters = {}) => {
    const response = await api.get('/api/admin/faculty/assignments', { 
      params: {
        ...filters,
        includeInactive: false,
        sortBy: 'startDate',
        order: 'desc'
      } 
    });
    return response.data;
  }
};

export default adminService;