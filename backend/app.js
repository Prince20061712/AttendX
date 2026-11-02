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
if (process.env.NODE_ENV === 'development') {
  app.set('trust proxy', '127.0.0.1');
} else {
  app.set('trust proxy', false);
}

// ==================== CORS CONFIGURATION - FIXED ====================
// ✅ FIXED: Enhanced CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      'http://localhost:3000', 
      'http://127.0.0.1:3000',
      'http://localhost:3001',
      process.env.CLIENT_URL
    ].filter(Boolean);
    
    if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV === 'development') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: false, // ✅ Keep this as false since we're using token-based auth
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type',
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin',
    'X-Device-Fingerprint'
  ],
  exposedHeaders: [
    'Content-Length',
    'Content-Type'
  ],
  maxAge: 86400 // 24 hours
};

app.use(cors(corsOptions));

// Handle preflight requests globally
app.options('*', cors(corsOptions));

// ==================== SECURITY MIDDLEWARE ====================
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use(mongoSanitize());
app.use(hpp());

// ==================== BODY PARSING MIDDLEWARE ====================
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Inject standardized success responder helper
app.use((req, res, next) => {
  res.success = (data, message = 'Success', statusCode = 200) => {
    return res.status(statusCode).json({
      success: true,
      timestamp: new Date().toISOString(),
      message,
      data
    });
  };
  next();
});

// ==================== LOGGING MIDDLEWARE ====================
if (process.env.NODE_ENV === 'development') {
  const morgan = require('morgan');
  app.use(morgan('dev'));
}

// ==================== RATE LIMITING ====================
const rateLimit = require('express-rate-limit');

// General rate limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Increased limit for general API
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Stricter limiter for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Only 10 attempts per 15 minutes for auth
  message: {
    success: false,
    message: 'Too many login attempts, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Apply rate limiting (skipped in test environment to prevent 429 errors)
if (process.env.NODE_ENV !== 'test') {
  app.use('/api/', limiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
}

// ==================== COMPRESSION ====================
const compression = require('compression');
app.use(compression());

// ==================== BASIC HEALTH CHECK (BEFORE ROUTES) ====================
app.get('/api/health', (req, res) => {
  let dbStatus = 'unknown';
  try {
    const mongoose = require('mongoose');
    dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  } catch (error) {
    dbStatus = 'mongoose-not-loaded';
  }
  
  const uptime = process.uptime();
  
  res.json({ 
    success: true,
    status: 'OK',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    database: dbStatus,
    uptime: `${Math.floor(uptime / 60)}m ${Math.floor(uptime % 60)}s`,
    memory: {
      used: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
      total: `${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)}MB`
    }
  });
});

// ==================== TEST ENDPOINTS (BEFORE ROUTES) ====================
app.get('/api/auth/test', (req, res) => {
  res.json({
    success: true,
    message: 'Auth endpoint is working!',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/test-cors', (req, res) => {
  res.json({
    success: true,
    message: 'CORS is working!',
    timestamp: new Date().toISOString(),
    headers: req.headers
  });
});

// ==================== FACE ROUTES (ADD THIS SECTION) ====================
// Face routes - add this before other routes
try {
  const faceRoutes = require('./routes/faceRoutes');
  app.use('/api/face', faceRoutes);
  console.log('✅ Face routes loaded');
} catch (error) {
  console.log('⚠️ Face routes not loaded, creating fallback...');
  // Create fallback face routes
  const express = require('express');
  const faceRouter = express.Router();
  
  faceRouter.get('/status', (req, res) => {
    res.json({
      success: true,
      message: 'Face recognition service is running (fallback)',
      status: 'active',
      timestamp: new Date().toISOString()
    });
  });
  
  faceRouter.post('/detect', (req, res) => {
    res.json({
      success: true,
      message: 'Face detection endpoint (fallback)',
      data: { facesDetected: 0 }
    });
  });
  
  faceRouter.post('/compare', (req, res) => {
    res.json({
      success: true,
      message: 'Face comparison endpoint (fallback)',
      data: { similarity: 0, match: false }
    });
  });
  
  faceRouter.post('/register', (req, res) => {
    res.json({
      success: true,
      message: 'Face registration endpoint (fallback)',
      data: { registered: false }
    });
  });
  
  faceRouter.post('/verify', (req, res) => {
    res.json({
      success: true,
      message: 'Face verification endpoint (fallback)',
      data: { verified: false }
    });
  });
  
  app.use('/api/face', faceRouter);
  console.log('✅ Face routes fallback created');
}

// ==================== ROUTES CONFIGURATION ====================
console.log('🔄 Loading routes...');

// Authentication routes
try {
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/v1/auth', require('./routes/auth'));
  console.log('✅ Auth routes loaded');
} catch (error) {
  console.error('❌ Failed to load auth routes:', error.message);
}

// Admin routes
try {
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api/v1/admin', require('./routes/admin'));
  app.use('/api/admin/reports', require('./routes/reports'));
  app.use('/api/v1/admin/reports', require('./routes/reports'));
  app.use('/api/reports', require('./routes/reports'));
  app.use('/api/v1/reports', require('./routes/reports'));
  console.log('✅ Admin routes loaded');
} catch (error) {
  console.log('⚠️ Admin routes not found, skipping...', error);
}

// Attendance Monitoring & Finalization routes
try {
  app.use('/api/v1/faculty/attendance/sessions', require('./routes/attendanceMonitoring'));
  app.use('/api/v1/faculty/attendance/sessions', require('./routes/attendanceFinalization'));
  console.log('✅ Attendance monitoring and finalization routes loaded');
} catch (error) {
  console.log('⚠️ Attendance monitoring routes not loaded:', error.message);
}

// Faculty routes
try {
  app.use('/api/faculty', require('./routes/faculty'));
  app.use('/api/v1/faculty', require('./routes/faculty'));
  console.log('✅ Faculty routes loaded');
} catch (error) {
  console.log('⚠️ Faculty routes not found, skipping...');
}

// Student routes
try {
  app.use('/api/student', require('./routes/student'));
  app.use('/api/v1/student', require('./routes/student')); // Adding v1 just in case
  console.log('✅ Student routes loaded');
} catch (error) {
  console.log('⚠️ Student routes not loaded:', error.message);
}

// QR Verification routes
try {
  app.use('/api/student/attendance', require('./routes/qrVerification'));
  app.use('/api/v1/student/attendance', require('./routes/qrVerification'));
  console.log('✅ QR Verification routes loaded');
} catch (error) {
  console.log('⚠️ QR Verification routes not loaded:', error.message);
}

// Attendance routes
try {
  app.use('/api/attendance', require('./routes/attendance'));
  app.use('/api/v1/attendance', require('./routes/attendance'));
  console.log('✅ Attendance routes loaded');
} catch (error) {
  console.log('⚠️ Attendance routes not found, skipping...');
}

// Attendance Correction routes (Phase 4)
try {
  const correctionsRouter = require('./routes/corrections');
  app.use('/api/attendance/corrections', correctionsRouter);
  app.use('/api/v1/attendance/corrections', correctionsRouter);
  app.use('/api/v1/faculty/attendance/corrections', correctionsRouter);
  app.use('/api/v1/admin/attendance/corrections', correctionsRouter);
  console.log('✅ Attendance correction routes loaded');
} catch (error) {
  console.log('⚠️ Attendance correction routes not loaded:', error.message);
}

// Leave Management routes (Phase 4)
try {
  const leavesRouter = require('./routes/leaves');
  app.use('/api/leave/requests', leavesRouter);
  app.use('/api/v1/leave/requests', leavesRouter);
  app.use('/api/v1/student/leave/requests', leavesRouter);
  app.use('/api/v1/admin/leave/requests', leavesRouter);
  console.log('✅ Leave management routes loaded');
} catch (error) {
  console.log('⚠️ Leave management routes not loaded:', error.message);
}

// ==================== STATIC UI ====================
const legacyUiRoot = path.resolve(__dirname, '../../frontend pages');
app.use('/ui', express.static(legacyUiRoot));

// ==================== BASIC ROUTES ====================
// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    success: true,
    message: 'Smart Attendance System API', 
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    endpoints: {
      auth: '/api/auth',
      admin: '/api/admin',
      faculty: '/api/faculty',
      student: '/api/student',
      face: '/api/face',
      attendance: '/api/attendance',
      health: '/api/health',
      status: '/api/status'
    }
  });
});

// API status endpoint
app.get('/api/status', (req, res) => {
  const routes = [
    { path: '/api/auth', methods: ['POST', 'GET'] },
    { path: '/api/admin', methods: ['GET', 'POST', 'PUT', 'DELETE'] },
    { path: '/api/faculty', methods: ['GET', 'POST', 'PUT'] },
    { path: '/api/student', methods: ['GET', 'POST'] },
    { path: '/api/face', methods: ['GET', 'POST'] },
    { path: '/api/attendance', methods: ['GET', 'POST'] },
    { path: '/api/health', methods: ['GET'] },
    { path: '/api/status', methods: ['GET'] }
  ];
  
  res.json({
    success: true,
    message: 'API Status - All Systems Operational',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    database: require('mongoose').connection.readyState === 1 ? 'connected' : 'disconnected',
    availableRoutes: routes,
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
    availableEndpoints: [
      '/api/auth',
      '/api/admin', 
      '/api/faculty',
      '/api/student',
      '/api/face',
      '/api/attendance',
      '/api/health',
      '/api/status'
    ],
    timestamp: new Date().toISOString()
  });
});

// General 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl,
    method: req.method,
    timestamp: new Date().toISOString()
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error('🚨 Global error handler:', error);
  
  // CORS errors
  if (error.message.includes('CORS')) {
    return res.status(403).json({
      success: false,
      message: 'CORS policy violation',
      details: error.message
    });
  }
  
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
  const statusCode = error.status || 500;
  res.status(statusCode).json({
    success: false,
    message: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { 
      stack: error.stack,
      details: error.toString()
    }),
    timestamp: new Date().toISOString()
  });
});

// ==================== SERVER STARTUP MESSAGE ====================
app.on('listening', () => {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 Smart Attendance System Server Started Successfully!');
  console.log('='.repeat(60));
  console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🌐 Server URL: http://localhost:${process.env.PORT || 5001}`);
  console.log(`🔗 Client URL: ${process.env.CLIENT_URL || 'http://localhost:3000'}`);
  console.log(`📊 Database: ${require('mongoose').connection.readyState === 1 ? '✅ Connected' : '❌ Disconnected'}`);
  console.log(`⏰ Started at: ${new Date().toLocaleString()}`);
  console.log('='.repeat(60));
  
  console.log('\n📋 Available Endpoints:');
  console.log('   GET  /              - API Root');
  console.log('   GET  /api/health    - Health Check');
  console.log('   GET  /api/status    - API Status');
  console.log('   GET  /api/auth/test - Auth Test');
  console.log('   GET  /api/face/status - Face Service Status');
  console.log('   POST /api/auth/login - User Login');
  console.log('   POST /api/auth/register - User Registration');
  console.log('='.repeat(60));
});

module.exports = app;