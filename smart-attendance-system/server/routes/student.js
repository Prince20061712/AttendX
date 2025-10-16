const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const { authenticate, requireRole } = require('../middleware/auth');

// Apply authentication and role check to all routes
router.use(authenticate);
router.use(requireRole('student'));

// Dashboard and profile routes
router.get('/dashboard', studentController.getDashboardData);
router.get('/profile', studentController.getProfile);
router.put('/profile', studentController.updateProfile);

// Attendance routes
router.get('/attendance-sheet', studentController.getAttendanceSheet);
router.get('/attendance/history', studentController.getAttendanceHistory);
router.post('/scan-qr', studentController.scanQRCode);

// Face recognition routes
router.post('/register-face', studentController.registerFace);

// Additional student routes
router.get('/subjects', studentController.getSubjects);
router.get('/schedule', studentController.getSchedule);

module.exports = router;