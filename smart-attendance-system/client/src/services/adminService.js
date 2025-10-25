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
  // Step 1: Register the user
  const registerResponse = await api.post('/api/auth/register', userData);
  if (registerResponse.data && registerResponse.data.success) {
    // Step 2: Approve the user
    const approveResponse = await api.post(`/api/admin/users/${registerResponse.data.data.user._id}/approve`);
    return approveResponse.data;
  }
  return registerResponse.data;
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
  getAvailableSubjectsForFaculty,
  assignSubjectToFaculty,
  getFacultyAssignments,
  updateFacultyAssignment,
  removeFacultyAssignment
};

export default adminService;