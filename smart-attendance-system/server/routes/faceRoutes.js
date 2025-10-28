// server/routes/faceRoutes.js
const express = require('express');
const router = express.Router();
const faceController = require('../controllers/faceController');

// Face recognition routes
router.get('/status', faceController.getServiceStatus);
router.post('/detect', faceController.detectFaces);
router.post('/compare', faceController.compareFaces);
router.post('/register', faceController.registerFace);
router.post('/verify', faceController.verifyFace);

module.exports = router;