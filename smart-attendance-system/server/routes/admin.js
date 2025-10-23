// server/routes/admin.js
const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, requireAdmin } = require('../middleware/auth');

// Apply authentication and admin role check to all routes
router.use(authenticate);
router.use(requireAdmin);

// ==================== ADMIN DASHBOARD ====================
router.get('/dashboard', adminController.getDashboardData);

// ==================== ANALYTICS ====================
router.get('/analytics', adminController.getAnalytics);

// ==================== BRANCH MANAGEMENT ====================
router.get('/branches', adminController.getBranches);
router.post('/branches', adminController.addBranch);

// ==================== SUBJECT MANAGEMENT ====================
router.get('/subjects', adminController.getSubjects);
router.post('/subjects', adminController.addSubject);

// ==================== USER MANAGEMENT ====================
router.get('/users', adminController.getUsers);
router.post('/users', adminController.addUser);
router.post('/users/bulk', adminController.addBulkUsers);

// ==================== ATTENDANCE MANAGEMENT ====================
router.get('/attendance/student/:email', adminController.getStudentAttendance);
router.get('/attendance/general', adminController.getGeneralAttendance);

// ==================== REPORTS ====================
router.post('/reports', adminController.generateReport);

module.exports = router;