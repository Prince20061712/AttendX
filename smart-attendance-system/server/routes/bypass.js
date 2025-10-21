const express = require('express');
const router = express.Router();
const { bypassLogin, quickAdminAccess, generateTestToken } = require('../controllers/bypassAuthController');

// Development bypass routes - REMOVE IN PRODUCTION
router.post('/bypass-login', bypassLogin);
router.get('/quick-admin', quickAdminAccess);
router.get('/test-token', generateTestToken);

module.exports = router;