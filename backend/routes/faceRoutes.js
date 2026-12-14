// server/routes/faceRoutes.js
const express = require('express');
const router = express.Router();
const faceController = require('../controllers/faceController');
const { authenticate, requireStudent } = require('../middleware/auth');

// Face recognition routes
router.get('/status', faceController.getServiceStatus);
router.post('/detect', authenticate, faceController.detectFaces);
router.post('/compare', authenticate, faceController.compareFaces);
router.post('/register', authenticate, requireStudent, faceController.registerFace);
router.post('/verify', authenticate, faceController.verifyFace);

module.exports = router;