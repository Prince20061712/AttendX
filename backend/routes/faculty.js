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
router.get('/sessions/:id/export', async (req, res) => {
  try {
    const AttendanceRecord = require('../models/Attendance');
    const AttendanceSession = require('../models/AttendanceSession');
    const session = await AttendanceSession.findById(req.params.id).populate('subject', 'name code');
    const records = await AttendanceRecord.find({ session: req.params.id })
      .populate('student', 'profile.fullName email profile.rollNumber rollNumber')
      .sort({ markedAt: 1 });

    let csv = 'Roll Number,Student Name,Email,Status,Verified At,Confidence\n';
    records.forEach(r => {
      const roll = r.student?.profile?.rollNumber || r.student?.rollNumber || 'N/A';
      const name = r.student?.profile?.fullName || r.student?.name || 'Student';
      const email = r.student?.email || '';
      const status = r.status;
      const verifiedAt = r.markedAt ? new Date(r.markedAt).toISOString() : '';
      const conf = r.confidence ? `${(r.confidence * 100).toFixed(1)}%` : 'Verified';
      csv += `"${roll}","${name}","${email}","${status}","${verifiedAt}","${conf}"\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=attendance_${req.params.id}.csv`);
    return res.status(200).send(csv);
  } catch (err) {
    res.status(500).send(`Error exporting CSV: ${err.message}`);
  }
});

module.exports = router;