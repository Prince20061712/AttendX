const express = require('express');
const router = express.Router();
const { bypassLogin, quickAdminAccess, generateTestToken, quickRoleAccess } = require('../controllers/bypassAuthController');

// Development-only bypass routes. Disabled in production.
if (process.env.NODE_ENV !== 'production') {
	router.post('/bypass-login', bypassLogin);
	router.get('/quick-admin', quickAdminAccess);
	router.get('/test-token', generateTestToken);
	router.get('/quick-access/:role', quickRoleAccess);
} else {
	router.use((req, res) => res.status(404).json({ success: false, message: 'Not found' }));
}

module.exports = router;