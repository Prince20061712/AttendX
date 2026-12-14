const express = require('express');
const router = express.Router();
const correctionController = require('../controllers/attendanceCorrectionController');
const { authenticate, requireRole, requireAdmin } = require('../middleware/auth');

router.use(authenticate);

// Students can request corrections to their own records; faculty/admin may request for a student.
router.post('/', requireRole('student', 'faculty', 'admin'), correctionController.submitCorrectionRequest);

// Faculty sees own, Admin sees all
router.get('/', correctionController.getCorrections);

// Admin reviews and approves/rejects
router.patch('/:id', requireAdmin, correctionController.reviewCorrection);

module.exports = router;

