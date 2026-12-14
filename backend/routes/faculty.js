// routes/faculty.js
const express = require('express');
const router = express.Router();
const facultyController = require('../controllers/facultyController');
const attendanceSessionController = require('../controllers/attendanceSessionController');
const { authenticate, requireRole } = require('../middleware/auth');
const AttendanceMonitoringService = require('../services/attendanceMonitoringService');

const escapeCsvCell = value => {
  const text = value == null ? '' : String(value);
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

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
router.post('/sessions/start', attendanceSessionController.createSession);
router.post('/sessions', attendanceSessionController.createSession);
router.get('/sessions', async (req, res) => {
  try {
    const AttendanceSession = require('../models/AttendanceSession');
    const sessions = await AttendanceSession.find({ faculty: req.user.id })
      .populate('subject', 'name code')
      .sort({ createdAt: -1 })
      .limit(20);
    res.json({ success: true, data: { sessions } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});
router.get('/sessions/:id/qr', attendanceSessionController.getCurrentSessionQR);
router.post('/sessions/:id/end', attendanceSessionController.endSession);
router.use('/sessions', require('./attendanceMonitoring'));
router.use('/sessions', require('./attendanceFinalization'));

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

// Attendance CSV Export
router.get('/sessions/:id/export', async (req, res, next) => {
  try {
    const AttendanceRecord = require('../models/Attendance');
    const session = await AttendanceMonitoringService._authorizeSession(req.params.id, req.user);
    const records = await AttendanceRecord.find({ attendanceSession: session._id })
      .populate('student', 'profile.fullName email profile.rollNumber rollNumber')
      .sort({ markedAt: 1 });

    const rows = [
      ['Roll Number', 'Student Name', 'Email', 'Status', 'Verified At', 'Confidence'],
      ...records.map(r => {
        const roll = r.student?.profile?.rollNumber || r.student?.rollNumber || 'N/A';
        const name = r.student?.profile?.fullName || r.student?.name || 'Student';
        const email = r.student?.email || '';
        const status = r.status;
        const verifiedAt = r.markedAt ? new Date(r.markedAt).toISOString() : '';
        const conf = r.confidence ? `${(r.confidence * 100).toFixed(1)}%` : 'Verified';
        return [roll, name, email, status, verifiedAt, conf];
      })
    ];
    const csv = rows.map(row => row.map(escapeCsvCell).join(',')).join('\r\n') + '\r\n';

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=attendance_${session._id}.csv`);
    return res.status(200).send(csv);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    return next(err);
  }
});

module.exports = router;