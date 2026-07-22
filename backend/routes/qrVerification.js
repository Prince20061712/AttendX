const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const qrVerificationController = require('../controllers/qrVerificationController');

// All routes require authentication and student role
router.use(authenticate);
router.use(requireRole('student'));

// @route   POST /api/v1/student/attendance/verify-qr
// @desc    Verifies the scanned QR token and checks eligibility
// @access  Private (Student)
router.post('/verify-qr', qrVerificationController.verifyQR);

const attendanceRecordingController = require('../controllers/attendanceRecordingController');
// @route   POST /api/v1/student/attendance/mark
// @desc    Records attendance using a verified QR token
// @access  Private (Student)
router.post('/mark', attendanceRecordingController.markAttendance);
module.exports = router;
