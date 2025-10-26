const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Token blacklist (use Redis in production)
const tokenBlacklist = new Set();

// Main authentication middleware with enhanced security
const authenticate = async (req, res, next) => {
  try {
    // Get token from various sources
    const token = getTokenFromRequest(req);
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No authentication token provided.'
      });
    }

    // Check if token is blacklisted
    if (tokenBlacklist.has(token)) {
      return res.status(401).json({
        success: false,
        message: 'Token has been invalidated. Please login again.'
      });
    }

    // Verify token
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured');
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Verify user exists and is active
    const user = await User.findById(decoded.userId).select('-password -faceDescriptor');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found. Token invalid.'
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated. Please contact administrator.'
      });
    }

    // Attach user information to request
    req.user = {
      id: user._id,
      email: user.email,
      role: user.role,
      name: user.name || user.profile?.fullName,
      profile: user.profile
    };
    req.token = token; // Attach token for potential blacklisting
    
    next();
  } catch (error) {
    console.error('Authentication middleware error:', error);
    
    // Specific error handling
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Authentication token has expired. Please login again.'
      });
    }
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.'
      });
    }
    
    // Generic error response
    res.status(401).json({
      success: false,
      message: 'Authentication failed. Please login again.'
    });
  }
};

// Role-based access control middleware
const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    // Handle both single role and array of roles
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role(s): ${roles.join(', ')}. Your role: ${req.user.role}`
      });
    }
    
    next();
  };
};

// Optional authentication middleware
const optionalAuth = async (req, res, next) => {
  try {
    const token = getTokenFromRequest(req);
    
    if (token && !tokenBlacklist.has(token)) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key_development');
      const user = await User.findById(decoded.userId).select('-password -faceDescriptor');
      
      if (user && user.isActive) {
        req.user = {
          id: user._id,
          email: user.email,
          role: user.role,
          name: user.name || user.profile?.fullName,
          profile: user.profile
        };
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

// Admin-only middleware (convenience wrapper)
const requireAdmin = requireRole('admin');

// Faculty or Admin middleware
const requireFacultyOrAdmin = requireRole(['faculty', 'admin']);

// Student-only middleware
const requireStudent = requireRole('student');

// Faculty-only middleware
const requireFaculty = requireRole('faculty');

// Token blacklisting function
const blacklistToken = (token) => {
  if (!token) return;
  
  // Add to blacklist
  tokenBlacklist.add(token);
  
  // Set timeout to remove from blacklist after token expiration (cleanup)
  try {
    const decoded = jwt.decode(token);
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
  // From Authorization header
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

// Simple authenticate function (minimal version)
const simpleAuthenticate = async (req, res, next) => {
  try {
    const token = getTokenFromRequest(req);
    
    if (!token) {
      return res.status(401).json({ 
        success: false,
        message: 'Access denied. No token provided.' 
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key_development');
    
    const user = await User.findById(decoded.userId).select('-password -faceDescriptor');
    if (!user || !user.isActive) {
      return res.status(401).json({ 
        success: false,
        message: 'Invalid token or inactive account' 
      });
    }

    req.user = {
      id: user._id,
      email: user.email,
      role: user.role
    };
    next();
  } catch (error) {
    res.status(401).json({ 
      success: false,
      message: 'Invalid token' 
    });
  }
};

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

      // Faculty can access their own resources or students in their subjects
      if (req.user.role === 'faculty') {
        if (resourceType === 'user' && resourceId === req.user.id) {
          return next();
        }
        
        // Add additional faculty resource access logic here
        // For example, check if student is in faculty's subjects
      }

      // Students can only access their own resources
      if (req.user.role === 'student') {
        if (resourceId === req.user.id) {
          return next();
        }
        
        return res.status(403).json({
          success: false,
          message: 'Access denied to this resource'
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
const rateLimitMap = new Map();
const rateLimit = (windowMs = 900000, maxRequests = 100) => { // 15 minutes by default
  return (req, res, next) => {
    const key = req.user ? req.user.id : req.ip;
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
        message: 'Too many requests. Please try again later.'
      });
    }

    next();
  };
};

module.exports = {
  authenticate,
  requireRole,
  optionalAuth,
  requireAdmin,
  requireFaculty,
  requireStudent,
  requireFacultyOrAdmin,
  requireResourceAccess,
  blacklistToken,
  simpleAuthenticate,
  rateLimit,
  tokenBlacklist,
  getTokenFromRequest
};