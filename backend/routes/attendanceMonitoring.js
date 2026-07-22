const express = require('express');
const router = express.Router({ mergeParams: true });
const { authenticate, requireRole } = require('../middleware/auth');
const {
  getSessionSummary,
  getStudentList,
  getRecentFeed,
} = require('../controllers/attendanceMonitoringController');

// All routes are prefixed with /api/v1/faculty/attendance/sessions/:id
router.get('/:id/monitor', authenticate, requireRole('faculty', 'admin'), getSessionSummary);
router.get('/:id/students', authenticate, requireRole('faculty', 'admin'), getStudentList);
router.get('/:id/feed', authenticate, requireRole('faculty', 'admin'), getRecentFeed);

module.exports = router;
