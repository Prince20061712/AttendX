const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

// ==================== AUTH MIDDLEWARE ====================
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret-key-for-development');
    
    // Find user
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    // Attach user to request
    req.user = user;
    next();
  } catch (error) {
    console.error('❌ Auth middleware error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

// ==================== AUTH ROUTES ====================

// Test endpoints
router.get('/test', authController.test);
router.get('/status', authController.status);
router.get('/face/status', authController.faceStatus);

// Authentication routes
router.post('/login', authController.login);
router.post('/login-face', authController.loginFace);
router.post('/register', authController.register);
router.post('/register-face', authMiddleware, authController.registerFace);

// Token management
router.get('/verify', authMiddleware, authController.verify);
router.post('/verify-token', authController.verifyToken);
router.post('/refresh-token', authController.refreshToken);
router.post('/logout', authController.logout);

// Utility routes
router.get('/check-face-registration/:email', authController.checkFaceRegistration);
router.get('/check-whitelist', authController.checkWhitelist);

// Password management
router.post('/reset-password', authMiddleware, authController.resetUserPassword);

// Admin routes
router.get('/security-report', authMiddleware, authController.getSecurityReport);

module.exports = router;