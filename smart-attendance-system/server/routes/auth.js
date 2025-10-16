const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

// Public routes (no authentication required)
router.post('/login', authController.login);
router.post('/register', authController.register);
router.post('/refresh-token', authController.refreshToken);
router.post('/verify-face', authController.verifyFace);

// Protected routes (authentication required)
router.post('/register-face', authenticate, authController.registerFace);
router.get('/verify', authenticate, authController.verifyToken);
router.post('/logout', authenticate, authController.logout);
router.post('/reset-password', authenticate, authController.resetUserPassword);

// Debug route (remove in production)
//if (process.env.NODE_ENV === 'development') {
 // router.get('/debug-users', authController.debugUsers);
//}

module.exports = router;