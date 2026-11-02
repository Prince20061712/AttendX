const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config');
const { cacheStore } = require('../config/redis');

// Token blacklist (in-memory + Redis distributed)
const tokenBlacklist = new Set();

// Rate limiting storage (use Redis in production)
const rateLimitMap = new Map();

// Main authentication middleware with enhanced security
const authenticate = async (req, res, next) => {
  try {
    // Get token from various sources
    const token = getTokenFromRequest(req);
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }

    // Check if token is blacklisted (in-memory or distributed Redis)
    const isRevoked = tokenBlacklist.has(token) || await cacheStore.isBlacklisted(token);
    if (isRevoked) {
      return res.status(401).json({
        success: false,
        message: 'Token has been invalidated. Please login again.',
        error: 'INVALIDATED_TOKEN'
      });
    }

    // Verify token - require a configured secret
    if (!config.jwt || !config.jwt.secret) {
      console.error('JWT secret is not configured. Authentication unavailable.');
      return res.status(500).json({ success: false, message: 'Server misconfiguration: JWT secret missing' });
    }

    const decoded = jwt.verify(token, config.jwt.secret);
    const userId = decoded.userId || decoded.id || decoded.sub;
    
    // Verify user exists and is active
    const user = await User.findById(userId).select('-password -faceDescriptor -temporaryPassword');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
        error: 'USER_NOT_FOUND'
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account deactivated',
        error: 'ACCOUNT_DEACTIVATED'
      });
    }

    // Check if user can login based on whitelist status
    if (!user.canLogin()) {
      return res.status(401).json({
        success: false,
        message: 'Account not authorized for login',
        error: 'LOGIN_UNAUTHORIZED'
      });
    }

    // Device Fingerprint verification for students (Hardware Anti-Proxy)
    const deviceFingerprint = req.header('X-Device-Fingerprint') || req.body?.deviceFingerprint;
    if (user.role === 'student' && deviceFingerprint && user.trustedDevices && user.trustedDevices.length > 0) {
      const isApprovedDevice = user.trustedDevices.some(d => d.fingerprint === deviceFingerprint && d.isApproved);
      if (!isApprovedDevice) {
        return res.status(403).json({
          success: false,
          code: 'UNAUTHORIZED_DEVICE',
          message: 'Access denied: This device is not registered or approved for this student account.',
          error: 'UNAUTHORIZED_DEVICE'
        });
      }
    }

    // Attach user information to request (compatible with both versions)
    req.user = user;
    req.userId = user._id;
    req.token = token;
    
    next();
  } catch (error) {
    console.error('Authentication middleware error:', error);
    
    // Specific error handling
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired',
        error: 'EXPIRED_TOKEN'
      });
    }
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
        error: 'INVALID_TOKEN'
      });
    }
    
    // Generic error response
    res.status(401).json({
      success: false,
      message: 'Authentication failed'
    });
  }
};

// Role-based access control middleware (compatible with both versions)
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Insufficient permissions. Required roles: ${roles.join(', ')}`,
        error: 'INSUFFICIENT_PERMISSIONS'
      });
    }

    next();
  };
};

// Alias for requireRole to maintain compatibility
const requireRole = authorizeRoles;

// Optional authentication middleware (combined from both versions)
const optionalAuth = async (req, res, next) => {
  try {
    const token = getTokenFromRequest(req);
    
    if (token && !tokenBlacklist.has(token)) {
      if (!config.jwt || !config.jwt.secret) {
        req.isAuthenticated = false;
        return next();
      }
      const decoded = jwt.verify(token, config.jwt.secret);
      
      const user = await User.findById(decoded.userId).select('-password -faceDescriptor -temporaryPassword');
      
      if (user && user.isActive && user.canLogin()) {
        req.user = user;
        req.userId = user._id;
        req.token = token;
        req.isAuthenticated = true;
      } else {
        req.isAuthenticated = false;
      }
    } else {
      req.isAuthenticated = false;
    }
    
    next();
  } catch (error) {
    // Continue without authentication for optional routes
    req.isAuthenticated = false;
    next();
  }
};

// Convenience role middleware (from new version)
const requireAdmin = authorizeRoles('admin');
const requireFaculty = authorizeRoles('faculty');
const requireStudent = authorizeRoles('student');
const requireFacultyOrAdmin = authorizeRoles('faculty', 'admin');

// Token blacklisting function
const blacklistToken = (token) => {
  if (!token) return;
  
  // Add to in-memory blacklist
  tokenBlacklist.add(token);
  
  // Add to distributed Redis blacklist with TTL
  try {
    const decoded = jwt.decode(token);
    const ttlSeconds = decoded && decoded.exp ? Math.max(1, decoded.exp - Math.floor(Date.now() / 1000)) : 86400;
    cacheStore.blacklistToken(token, ttlSeconds).catch(() => {});
    
    if (decoded && decoded.exp) {
      const ttl = decoded.exp * 1000 - Date.now();
      if (ttl > 0) {
        setTimeout(() => {
          tokenBlacklist.delete(token);
        }, ttl);
      }
    }
  } catch (error) {
    console.error('Error setting token blacklist TTL:', error);
  }
};

// Get token from various sources
function getTokenFromRequest(req) {
  // From Authorization header (primary source)
  const authHeader = req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.replace('Bearer ', '');
  }
  
  // From cookie
  if (req.cookies?.token) {
    return req.cookies.token;
  }
  
  // From query parameter (less secure, but sometimes needed)
  if (req.query?.token) {
    return req.query.token;
  }
  
  return null;
}

// Simple authenticate function (minimal version - compatible with old code)
const simpleAuthenticate = async (req, res, next) => {
  try {
    const token = getTokenFromRequest(req);
    
    if (!token) {
      return res.status(401).json({ 
        success: false,
        message: 'Access denied. No token provided.' 
      });
    }

    if (!config.jwt || !config.jwt.secret) {
      return res.status(500).json({ success: false, message: 'Server misconfiguration: JWT secret missing' });
    }
    const decoded = jwt.verify(token, config.jwt.secret);
    
    const user = await User.findById(decoded.userId).select('-password -faceDescriptor');
    if (!user || !user.isActive) {
      return res.status(401).json({ 
        success: false,
        message: 'Invalid token or inactive account' 
      });
    }

    req.user = user;
    req.userId = user._id;
    next();
  } catch (error) {
    res.status(401).json({ 
      success: false,
      message: 'Invalid token' 
    });
  }
};

// Alias for backward compatibility
const authenticateToken = authenticate;

// Check if user has permission for specific resource access
const requireResourceAccess = (resourceType) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      // Admin has access to everything
      if (req.user.role === 'admin') {
        return next();
      }

      const resourceId = req.params.id || req.params.userId;
      
      if (!resourceId) {
        return res.status(400).json({
          success: false,
          message: 'Resource ID required'
        });
      }

      // Faculty can access their own resources
      if (req.user.role === 'faculty') {
        if (resourceType === 'user' && resourceId === req.user.id.toString()) {
          return next();
        }
        
        // Add additional faculty resource access logic here
        // For example, check if student is in faculty's subjects
      }

      // Students can only access their own resources
      if (req.user.role === 'student') {
        if (resourceId === req.user.id.toString()) {
          return next();
        }
        
        return res.status(403).json({
          success: false,
          message: 'Access denied to this resource',
          error: 'RESOURCE_ACCESS_DENIED'
        });
      }

      next();
    } catch (error) {
      console.error('Resource access check error:', error);
      res.status(500).json({
        success: false,
        message: 'Error checking resource access'
      });
    }
  };
};

// Rate limiting helper (simple in-memory version)
const rateLimit = (windowMs = 900000, maxRequests = 100) => { // 15 minutes by default
  return (req, res, next) => {
    const key = req.user ? req.user.id.toString() : req.ip;
    const now = Date.now();
    const windowStart = now - windowMs;

    if (!rateLimitMap.has(key)) {
      rateLimitMap.set(key, []);
    }

    const requests = rateLimitMap.get(key).filter(time => time > windowStart);
    requests.push(now);
    rateLimitMap.set(key, requests);

    if (requests.length > maxRequests) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please try again later.',
        error: 'RATE_LIMIT_EXCEEDED'
      });
    }

    next();
  };
};

// Cleanup expired tokens from blacklist (run periodically)
const cleanupBlacklist = () => {
  const now = Date.now();
  for (const token of tokenBlacklist) {
    try {
      const decoded = jwt.decode(token);
      if (decoded && decoded.exp && decoded.exp * 1000 < now) {
        tokenBlacklist.delete(token);
      }
    } catch (error) {
      // Remove invalid tokens
      tokenBlacklist.delete(token);
    }
  }
};

// Run cleanup every hour
setInterval(cleanupBlacklist, 60 * 60 * 1000);

module.exports = {
  // Primary authentication middleware
  authenticate,
  authenticateToken, // alias for backward compatibility
  
  // Role-based authorization
  authorizeRoles,
  requireRole,
  requireAdmin,
  requireFaculty,
  requireStudent,
  requireFacultyOrAdmin,
  
  // Optional and simple auth
  optionalAuth,
  simpleAuthenticate,
  
  // Resource access control
  requireResourceAccess,
  
  // Token management
  blacklistToken,
  
  // Rate limiting
  rateLimit,
  
  // Utilities (for testing and internal use)
  getTokenFromRequest,
  tokenBlacklist,
  rateLimitMap,
  cleanupBlacklist
};