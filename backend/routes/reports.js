const express = require('express');
const router = express.Router();
const reportsController = require('../controllers/reportsController');
const defaulterController = require('../controllers/defaulterController');
const { authenticate, requireAdmin, requireRole } = require('../middleware/auth');

// Protect all reports & charts endpoints with admin / faculty authority verification
router.use(authenticate);

// Defaulters endpoints (accessible to faculty and admin)
router.get('/defaulters', requireRole('admin', 'faculty'), defaulterController.getDefaulters);
router.post('/defaulters/send-warnings', requireAdmin, defaulterController.sendDefaulterWarnings);

// Admin-only detailed report tables
router.use(requireAdmin);

// Detailed report tables
router.get('/overview', reportsController.getOverviewReport);
router.get('/users', reportsController.getUsersReport);
router.get('/academic', reportsController.getAcademicReport);
router.get('/assignments', reportsController.getAssignmentsReport);
router.get('/lifecycle', reportsController.getLifecycleReport);
router.get('/system', reportsController.getSystemReport);

// Chart aggregations
router.get('/charts/users-by-role', reportsController.getUsersByRole);
router.get('/charts/users-by-dept', reportsController.getUsersByDept);
router.get('/charts/faculty-by-dept', reportsController.getFacultyByDept);
router.get('/charts/subjects-by-branch', reportsController.getSubjectsByBranch);
router.get('/charts/assignments-by-semester', reportsController.getAssignmentsBySemester);
router.get('/charts/assignments-by-dept', reportsController.getAssignmentsByDept);
router.get('/charts/registrations-per-month', reportsController.getRegistrationsPerMonth);
router.get('/charts/approvals-per-month', reportsController.getApprovalsPerMonth);
router.get('/charts/rejections-per-month', reportsController.getRejectionsPerMonth);
router.get('/charts/account-status', reportsController.getAccountStatusDistribution);

module.exports = router;
