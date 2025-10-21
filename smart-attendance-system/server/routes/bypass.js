const express = require('express');
const router = express.Router();
const { bypassLogin, quickAdminAccess, generateTestToken, quickRoleAccess } = require('../controllers/bypassAuthController');

// Development bypass routes - REMOVE IN PRODUCTION
router.post('/bypass-login', bypassLogin);
router.get('/quick-admin', quickAdminAccess);
router.get('/test-token', generateTestToken);
router.get('/quick-access/:role', quickRoleAccess);

module.exports = router;