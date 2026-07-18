const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { authenticate, requireRole } = require('../middleware/auth');

const AttendanceValidationService = require('../services/attendanceValidationService');

// Attendance routes require authentication
router.use(authenticate);

// Validation endpoint (temporary for development/testing, but part of Sprint 2.5)
router.post('/validate', requireRole('admin', 'faculty'), async (req, res) => {
  try {
    const { sessionId, studentId } = req.body;

    if (!sessionId || !studentId) {
      return res.status(400).json({
        success: false,
        message: 'sessionId and studentId are required.'
      });
    }

    const validationResult = await AttendanceValidationService.validateAttendance(studentId, sessionId);

    if (!validationResult.valid) {
      return res.status(400).json({
        success: false,
        valid: false,
        code: validationResult.code,
        message: validationResult.message
      });
    }

    res.status(200).json({
      success: true,
      valid: true,
      data: {
        student: validationResult.student._id,
        session: validationResult.session._id,
        assignment: validationResult.assignment._id,
        enrollment: validationResult.enrollment._id
      }
    });

  } catch (error) {
    console.error('Validation endpoint error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
});

// Some routes are admin-only
router.get('/stats', requireRole('admin'), attendanceController.getAttendanceStats);
router.get('/export', requireRole('admin'), attendanceController.exportAttendance);
router.get('/trends', requireRole('admin'), attendanceController.getAttendanceTrends);

module.exports = router;