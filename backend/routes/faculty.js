// routes/faculty.js
const express = require('express');
const router = express.Router();
const facultyController = require('../controllers/facultyController');
const { authenticate, requireRole } = require('../middleware/auth');

// Apply authentication and role check to all faculty routes
router.use(authenticate);
router.use(requireRole('faculty'));

// Dashboard & Profile
router.get('/dashboard', facultyController.getDashboardData);
router.get('/profile', facultyController.getProfile);
router.put('/profile', facultyController.updateProfile);
router.put('/password', facultyController.updatePassword);

// Assignments & Subjects
router.get('/assignments', facultyController.getAssignments);
router.get('/subjects', facultyController.getSubjects);
router.get('/subjects/available', facultyController.getAvailableSubjects);

// Students
router.get('/students', facultyController.getStudents);

// QR Codes
router.post('/generate-qr', facultyController.generateQRCode);
router.get('/qr-codes/active', facultyController.getActiveQRCodes);
router.put('/qr-codes/:qrId/stop', facultyController.stopQRCode);
router.post('/process-scan', facultyController.processQRScan);

// Attendance
router.get('/attendance', facultyController.getAttendanceRecords);
router.get('/attendance/history', facultyController.getAttendanceHistory);
router.post('/mark-manual', facultyController.markManualAttendance);
router.get('/attendance/class/:sessionId', facultyController.getClassAttendance);

// Student Management
router.post('/students/manual-attendance', facultyController.addStudentManualAttendance);

module.exports = router;