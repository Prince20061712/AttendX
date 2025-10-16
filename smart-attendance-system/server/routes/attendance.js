const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { authenticate, requireRole } = require('../middleware/auth');

// Attendance routes require authentication
router.use(authenticate);

// Some routes are admin-only
router.get('/stats', requireRole('admin'), attendanceController.getAttendanceStats);
router.get('/export', requireRole('admin'), attendanceController.exportAttendance);
router.get('/trends', requireRole('admin'), attendanceController.getAttendanceTrends);

module.exports = router;