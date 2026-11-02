const express = require('express');
const router = express.Router();
const correctionController = require('../controllers/attendanceCorrectionController');
const { authenticate, requireRole, requireAdmin } = require('../middleware/auth');

router.use(authenticate);

// Faculty & Admin can submit correction requests
router.post('/', requireRole('faculty', 'admin'), correctionController.submitCorrectionRequest);

// Faculty sees own, Admin sees all
router.get('/', correctionController.getCorrections);

// Admin reviews and approves/rejects
router.patch('/:id', requireAdmin, correctionController.reviewCorrection);

module.exports = router;

