// routes/faculty.js
const express = require('express');
const router = express.Router();
const facultyController = require('../controllers/facultyController');
const attendanceSessionController = require('../controllers/attendanceSessionController');
const { authenticate, requireRole } = require('../middleware/auth');

// Apply authentication and role check to all faculty routes
router.use(authenticate);
router.use(requireRole('faculty', 'admin'));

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

// Live Attendance Sessions
router.get('/attendance/assignments', attendanceSessionController.getAssignments);
router.post('/attendance/sessions', attendanceSessionController.createSession);
router.get('/attendance/sessions/current', attendanceSessionController.getCurrentSession);
router.get('/attendance/sessions/history', attendanceSessionController.getHistory);
router.patch('/attendance/sessions/:id/end', attendanceSessionController.endSession);
router.get('/attendance/sessions/:sessionId/students', attendanceSessionController.getExpectedStudents);

// Live Attendance QR Generation
router.post('/attendance/sessions/:id/qr/start', attendanceSessionController.startSessionQR);
router.get('/attendance/sessions/:id/qr/current', attendanceSessionController.getCurrentSessionQR);
router.post('/attendance/sessions/:id/qr/stop', attendanceSessionController.stopSessionQR);

// Attendance (Legacy / Existing)
router.get('/attendance', facultyController.getAttendanceRecords);
router.get('/attendance/history', facultyController.getAttendanceHistory);
router.post('/mark-manual', facultyController.markManualAttendance);
router.get('/attendance/class/:sessionId', facultyController.getClassAttendance);

// Student Management
router.post('/students/manual-attendance', facultyController.addStudentManualAttendance);

module.exports = router;