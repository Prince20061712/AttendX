const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');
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

    if (!config.jwt || !config.jwt.secret) {
      console.error('JWT secret missing for auth route');
      return res.status(500).json({ success: false, message: 'Server misconfiguration: JWT secret missing' });
    }
    const decoded = jwt.verify(token, config.jwt.secret);
    
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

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

// Authentication routes - MAKE SURE THESE ARE POST
router.post('/login', authController.login); // MUST BE POST
router.post('/login-face', authController.loginFace);
router.post('/register', authController.register);
router.post('/register-face', authMiddleware, authController.registerFace);

// Token management
router.get('/me', authMiddleware, authController.verify);
router.get('/verify', authMiddleware, authController.verify);
router.post('/verify-token', authController.verifyToken);
router.post('/refresh-token', authController.refreshToken);
router.post('/logout', authController.logout);

// Email verification
router.get('/verify-email/:token', authController.verifyEmail);
router.post('/resend-verification', authController.resendVerification);

// Password reset (forgot password flow)
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password/:token', authController.resetPassword);

// Check face registration status
router.post('/check-face-registration', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    
    if (!user) {
      return res.json({
        success: true,
        hasFaceRegistered: false,
        message: 'User not found'
      });
    }

    const hasFaceRegistered = user.faceData?.isRegistered || false;
    
    res.json({
      success: true,
      hasFaceRegistered,
      message: hasFaceRegistered ? 'Face is registered' : 'Face not registered'
    });

  } catch (error) {
    console.error('❌ Face registration check error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking face registration',
      hasFaceRegistered: false
    });
  }
});

// Check user login type
router.post('/check-login-type', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    
    if (!user) {
      return res.json({ 
        success: true,
        loginType: 'unknown',
        hasFaceRegistered: false,
        hasPassword: false,
        message: 'User not found'
      });
    }
    
    const hasPassword = !!user.password;
    const hasFaceRegistered = user.faceData?.isRegistered || false;
    
    let loginType = 'unknown';
    if (hasPassword && hasFaceRegistered) {
      loginType = 'both';
    } else if (hasPassword) {
      loginType = 'password';
    } else if (hasFaceRegistered) {
      loginType = 'face';
    }
    
    res.json({
      success: true,
      loginType,
      hasFaceRegistered,
      hasPassword,
      message: `Login type: ${loginType}`
    });
    
  } catch (error) {
    console.error('❌ Error checking login type:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error checking login type',
      loginType: 'unknown',
      hasFaceRegistered: false,
      hasPassword: false
    });
  }
});

// Register face
router.post('/register-face', async (req, res) => {
  try {
    const { userId, faceData } = req.body;
    
    if (!userId || !faceData) {
      return res.status(400).json({
        success: false,
        message: 'User ID and face data are required'
      });
    }

    const user = await User.findOne({ email: userId.toLowerCase() });
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.faceData = {
      isRegistered: true,
      registeredAt: new Date(),
      faceId: `face_${user._id}_${Date.now()}`,
      descriptor: faceData
    };

    await user.save();

    res.json({
      success: true,
      message: 'Face registered successfully',
      faceId: user.faceData.faceId
    });

  } catch (error) {
    console.error('❌ Face registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Error registering face'
    });
  }
});

// Utility routes
router.get('/check-whitelist', authController.checkWhitelist);

// Password management
router.post('/reset-password', authMiddleware, authController.resetUserPassword);

// Admin routes
router.get('/security-report', authMiddleware, authController.getSecurityReport);

module.exports = router;