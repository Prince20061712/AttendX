const express = require('express');
const router = express.Router({ mergeParams: true });
const { authenticate, requireRole } = require('../middleware/auth');
const { finalizeSession, getFinalSummary } = require('../controllers/attendanceFinalizationController');

// Mounted at /api/v1/faculty/attendance/sessions
router.post('/:id/finalize', authenticate, requireRole('faculty', 'admin'), finalizeSession);
router.get('/:id/final-summary', authenticate, requireRole('faculty', 'admin'), getFinalSummary);

module.exports = router;
