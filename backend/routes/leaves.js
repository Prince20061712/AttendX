const express = require('express');
const router = express.Router();
const leaveController = require('../controllers/leaveController');
const { authenticate, requireRole, requireAdmin } = require('../middleware/auth');

router.use(authenticate);

// Student submits leave
router.post('/', requireRole('student'), leaveController.submitLeaveRequest);

// Student views own, Admin views all
router.get('/', leaveController.getLeaves);

// Admin reviews and approves/rejects
router.patch('/:id', requireAdmin, leaveController.reviewLeave);

module.exports = router;

