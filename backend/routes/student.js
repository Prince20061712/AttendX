const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const studentController = require('../controllers/studentController');

// Apply auth and role restrictions to all routes
router.use(authenticate);
router.use(requireRole('student'));

// ==================== DASHBOARD ====================
// @route   GET /api/v1/student/dashboard
// @desc    Get student dashboard statistics and academic info
// @access  Private (Student)
router.get('/dashboard', studentController.getDashboardData);

// ==================== PROFILE ====================
// @route   GET /api/v1/student/profile
// @desc    Get student's profile information
// @access  Private (Student)
router.get('/profile', studentController.getProfile);

// @route   PUT /api/v1/student/profile
// @desc    Update student's profile (name, phone, profile image)
// @access  Private (Student)
router.put('/profile', studentController.updateProfile);
router.delete('/face-enrollment', studentController.deleteFaceEnrollment);

// @route   PUT /api/v1/student/password
// @desc    Update student's password
// @access  Private (Student)
router.put('/password', studentController.updatePassword);

// ==================== ACADEMICS ====================
// @route   GET /api/v1/student/subjects
// @desc    Get enrolled subjects derived from TeachingAssignments
// @access  Private (Student)
router.get('/subjects', studentController.getSubjects);

// @route   GET /api/v1/student/faculty
// @desc    Get faculty members teaching enrolled subjects
// @access  Private (Student)
router.get('/faculty', studentController.getFaculty);

// ==================== ENROLLMENT ====================
// @route   GET /api/v1/student/enrollment
// @desc    Get student's active enrollment
// @access  Private (Student)
router.get('/enrollment', studentController.getEnrollment);

// ==================== ATTENDANCE HISTORY ====================
router.get('/attendance/history', studentController.getAttendanceHistory);

module.exports = router;