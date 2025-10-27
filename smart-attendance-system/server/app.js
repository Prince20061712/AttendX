// server/app.js
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const hpp = require('hpp');

// Create Express app
const app = express();

// ==================== PROXY / DEPLOYMENT SETTINGS ====================
// If the app is running behind a reverse proxy (nginx, load balancer, or
// the CRA dev proxy), Express needs to know to trust the X-Forwarded-* headers.
// express-rate-limit validates X-Forwarded-For when present, so we expose a
// configurable TRUST_PROXY env var. In development we enable it by default to
// avoid the ERR_ERL_UNEXPECTED_X_FORWARDED_FOR error when running through
// local proxies.
// For development, we'll set trust proxy to a specific loopback address
const trustProxyEnv = process.env.TRUST_PROXY;
if (process.env.NODE_ENV === 'development') {
  // In development, only trust requests from localhost
  app.set('trust proxy', '127.0.0.1');
} else if (typeof trustProxyEnv !== 'undefined') {
  // In production, use explicit configuration
  if (trustProxyEnv === 'true' || trustProxyEnv === '1') {
    // Trust first proxy
    app.set('trust proxy', 1);
  } else if (Array.isArray(JSON.parse(trustProxyEnv))) {
    // Trust specific IPs
    app.set('trust proxy', JSON.parse(trustProxyEnv));
  } else {
    // Default to not trusting any proxies
    app.set('trust proxy', false);
  }
} else {
  // Default to not trusting any proxies
  app.set('trust proxy', false);
}

// ==================== SECURITY MIDDLEWARE ====================
app.use(helmet());
app.use(mongoSanitize());
app.use(hpp());

// ==================== CORS CONFIGURATION ====================
// ✅ FIXED: Proper CORS configuration
const corsOptions = {
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: false, // ✅ FIXED: Set to false to avoid wildcard issue
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

app.use(cors(corsOptions));

// Handle preflight requests
app.options('*', cors(corsOptions));

// ==================== BODY PARSING MIDDLEWARE ====================
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ==================== STATIC FILES ====================
app.use(express.static(path.join(__dirname, 'public')));

// ==================== LOGGING MIDDLEWARE ====================
if (process.env.NODE_ENV === 'development') {
  const morgan = require('morgan');
  app.use(morgan('dev'));
}

// ==================== RATE LIMITING ====================
const rateLimit = require('express-rate-limit');

// Configure rate limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  handler: (req, res) => {
    res.status(429).json({
      status: 'error',
      message: 'Too many requests, please try again later.'
    });
  },
  // Configure IP extraction based on environment
  keyGenerator: (req) => {
    if (process.env.NODE_ENV === 'development') {
      // In development, use direct IP
      return req.ip;
    }
    // In production, use X-Forwarded-For if trusted, otherwise direct IP
    const forwardedFor = req.headers['x-forwarded-for'];
    return forwardedFor ? forwardedFor.split(',')[0] : req.ip;
  }
});

// Apply rate limiting to specific routes that need protection
const authLimiter = rateLimit({
  ...limiter.options,
  max: 5, // Stricter limit for auth routes
  windowMs: 15 * 60 * 1000, // 15 minutes
});

// Apply rate limiters to specific routes
app.use('/api/auth/login', authLimiter); // Protect login route
app.use('/api/auth/register', authLimiter); // Protect registration route
app.use('/api/admin', limiter); // General rate limit for admin routes

// ==================== COMPRESSION ====================
const compression = require('compression');
app.use(compression());

// ==================== ROUTES CONFIGURATION ====================
// Authentication routes
app.use('/api/auth', require('./routes/auth'));

// Admin routes
try {
  app.use('/api/admin', require('./routes/admin'));
  console.log('✅ Admin routes loaded');
} catch (error) {
  console.log('⚠️ Admin routes not found, skipping...');
}

// Faculty routes
try {
  app.use('/api/faculty', require('./routes/faculty'));
  console.log('✅ Faculty routes loaded');
} catch (error) {
  console.log('⚠️ Faculty routes not found, skipping...');
}

// Student routes
try {
  app.use('/api/student', require('./routes/student'));
  console.log('✅ Student routes loaded');
} catch (error) {
  console.log('⚠️ Student routes not loaded:', error.message);
}

// ==================== BASIC ROUTES ====================
// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    success: true,
    message: 'Smart Attendance System API', 
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: '/api/auth',
      admin: '/api/admin',
      faculty: '/api/faculty',
      student: '/api/student',
      health: '/api/health'
    }
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  const mongoose = require('mongoose');
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  const uptime = process.uptime();
  
  res.json({ 
    success: true,
    status: 'OK',
    timestamp: new Date().toISOString(),
    database: dbStatus,
    uptime: `${Math.floor(uptime / 60)}m ${Math.floor(uptime % 60)}s`,
    memory: {
      used: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
      total: `${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)}MB`
    }
  });
});

// API status endpoint
app.get('/api/status', (req, res) => {
  const routes = [
    { path: '/api/auth', methods: ['POST', 'GET'] },
    { path: '/api/admin', methods: ['GET', 'POST', 'PUT', 'DELETE'] },
    { path: '/api/faculty', methods: ['GET', 'POST', 'PUT'] },
    { path: '/api/student', methods: ['GET', 'POST'] }
  ];
  
  res.json({
    success: true,
    message: 'API Status',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    database: require('mongoose').connection.readyState === 1 ? 'connected' : 'disconnected',
    availableRoutes: routes
  });
});

// Test endpoint for auth
app.get('/api/auth/test', (req, res) => {
  res.json({
    success: true,
    message: 'Auth endpoint is working!',
    timestamp: new Date().toISOString()
  });
});

// ==================== ERROR HANDLING MIDDLEWARE ====================
// 404 handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found',
    path: req.originalUrl,
    method: req.method,
    availableEndpoints: ['/api/auth', '/api/admin', '/api/faculty', '/api/student']
  });
});

// General 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl,
    method: req.method
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error('🚨 Global error handler:', error);
  
  // Mongoose validation error
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      errors: Object.values(error.errors).map(err => err.message)
    });
  }
  
  // Mongoose duplicate key error
  if (error.code === 11000) {
    return res.status(400).json({
      success: false,
      message: 'Duplicate entry found',
      field: Object.keys(error.keyValue)[0]
    });
  }
  
  // JWT errors
  if (error.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
  
  if (error.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Token expired'
    });
  }
  
  // Default error response
  res.status(error.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
  });
});

module.exports = app;