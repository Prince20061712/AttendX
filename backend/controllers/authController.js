const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../utils/emailService');

// ===== ENHANCED SECURITY CONFIGURATION =====
const SECURITY_CONFIG = {
  // Rate limiting
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_TIME: 15 * 60 * 1000, // 15 minutes
  CLEANUP_INTERVAL: 60 * 60 * 1000, // 1 hour

  // Password policies
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_MAX_LENGTH: 128,
  PASSWORD_HISTORY_SIZE: 5,
  PASSWORD_RESET_EXPIRY: 3600000, // 1 hour

  // Token configuration
  TOKEN_EXPIRY: process.env.JWT_EXPIRES_IN || '24h',
  REFRESH_TOKEN_EXPIRY: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  // Face recognition
  FACE_SIMILARITY_THRESHOLD: 0.7,
  MAX_FACE_VERIFICATION_ATTEMPTS: 50
};

// ===== ENHANCED STORAGE SYSTEMS =====
class EnhancedSecurityStore {
  constructor() {
    this.loginAttempts = new Map();
    this.tokenBlacklist = new Map();
    this.verificationAttempts = new Map();
    this.startCleanupInterval();
  }

  recordLoginAttempt(email, ipAddress, success = false) {
    const attempt = this.loginAttempts.get(email) || {
      count: 0,
      failedCount: 0,
      lastAttempt: 0,
      ip: ipAddress,
      history: []
    };

    attempt.count += 1;
    attempt.lastAttempt = Date.now();
    attempt.ip = ipAddress;

    if (!success) {
      attempt.failedCount += 1;
    }

    attempt.history.unshift({
      timestamp: new Date(),
      ip: ipAddress,
      success,
      userAgent: 'unknown'
    });

    if (attempt.history.length > 10) {
      attempt.history = attempt.history.slice(0, 10);
    }

    this.loginAttempts.set(email, attempt);
    return attempt;
  }

  getLoginAttempts(email) {
    return this.loginAttempts.get(email);
  }

  clearLoginAttempts(email) {
    this.loginAttempts.delete(email);
  }

  isAccountLocked(email) {
    const attempt = this.loginAttempts.get(email);
    if (!attempt) return false;

    return attempt.failedCount >= SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS &&
      Date.now() - attempt.lastAttempt < SECURITY_CONFIG.LOCKOUT_TIME;
  }

  addToBlacklist(token, expiry) {
    this.tokenBlacklist.set(token, expiry);
    try {
      const { cacheStore } = require('../config/redis');
      const ttl = expiry ? Math.max(1, Math.floor((expiry - Date.now()) / 1000)) : 86400;
      cacheStore.blacklistToken(token, ttl).catch(() => {});
    } catch (e) {}
  }

  isBlacklisted(token) {
    const expiry = this.tokenBlacklist.get(token);
    if (!expiry) return false;

    if (expiry <= Date.now()) {
      this.tokenBlacklist.delete(token);
      return false;
    }

    return true;
  }

  startCleanupInterval() {
    setInterval(() => {
      this.cleanupExpiredData();
    }, SECURITY_CONFIG.CLEANUP_INTERVAL);
  }

  cleanupExpiredData() {
    const now = Date.now();

    for (const [token, expiry] of this.tokenBlacklist.entries()) {
      if (expiry <= now) {
        this.tokenBlacklist.delete(token);
      }
    }

    for (const [email, attempt] of this.loginAttempts.entries()) {
      if (now - attempt.lastAttempt > SECURITY_CONFIG.LOCKOUT_TIME * 2) {
        this.loginAttempts.delete(email);
      }
    }
  }

  getSecurityReport() {
    return {
      loginAttempts: this.loginAttempts.size,
      blacklistedTokens: this.tokenBlacklist.size,
      verificationAttempts: this.verificationAttempts.size
    };
  }
}

const securityStore = new EnhancedSecurityStore();

// ===== ENHANCED UTILITY FUNCTIONS =====
const generateSecureToken = (userId, role, deviceInfo = {}) => {
  const payload = {
    userId,
    role,
    type: 'access',
    iss: 'smart-attendance-system',
    sub: userId.toString(),
    iat: Math.floor(Date.now() / 1000),
    jti: crypto.randomBytes(16).toString('hex'),
    device: deviceInfo.fingerprint || 'unknown',
    version: '1.0'
  };

  return jwt.sign(
    payload,
    (config.jwt && config.jwt.secret) || process.env.JWT_SECRET || 'fallback_secret_key_development',
    {
      expiresIn: SECURITY_CONFIG.TOKEN_EXPIRY,
      algorithm: 'HS256'
    }
  );
};

const generateSecureRefreshToken = (userId, deviceInfo = {}) => {
  const payload = {
    userId,
    type: 'refresh',
    iss: 'smart-attendance-system',
    sub: userId.toString(),
    iat: Math.floor(Date.now() / 1000),
    jti: crypto.randomBytes(16).toString('hex'),
    device: deviceInfo.fingerprint || 'unknown',
    version: '1.0'
  };

  return jwt.sign(
    payload,
    (config.jwt && config.jwt.refreshSecret) || process.env.JWT_REFRESH_SECRET || 'fallback_refresh_secret_development',
    {
      expiresIn: SECURITY_CONFIG.REFRESH_TOKEN_EXPIRY,
      algorithm: 'HS256'
    }
  );
};

const generateDeviceFingerprint = (req) => {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const userAgent = req.get('User-Agent') || 'unknown';
  const acceptLanguage = req.get('Accept-Language') || 'unknown';
  const accept = req.get('Accept') || 'unknown';

  const fingerprintData = `${ip}-${userAgent}-${acceptLanguage}-${accept}`;
  return crypto.createHash('sha256').update(fingerprintData).digest('hex').substring(0, 32);
};

const validatePasswordStrength = (password) => {
  if (!password || typeof password !== 'string') {
    return 'Password is required';
  }

  if (password.length < 6) {
    return 'Password must be at least 6 characters long';
  }

  if (password.length > 128) {
    return 'Password must be less than 129 characters';
  }

  if (password.length < 8) {
    return 'For better security, use at least 8 characters';
  }

  return null;
};

const validateEmail = (email) => {
  if (!email || typeof email !== 'string') {
    return 'Email is required';
  }

  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

  if (!emailRegex.test(email)) {
    return 'Please enter a valid email address';
  }

  if (email.length > 254) {
    return 'Email address is too long';
  }

  return null;
};

const validateLoginInput = (email, password, role, faceData) => {
  const errors = [];

  const emailError = validateEmail(email);
  if (emailError) errors.push(emailError);

  // If role is provided, validate it. If not, we'll infer it later (or fail if user not found)
  const validRoles = ['student', 'faculty', 'admin'];
  if (role && !validRoles.includes(role)) {
    errors.push('Valid role is required (student, faculty, admin)');
  }

  return errors;
};

// ... (keep other parts)

// Enhanced Login controller - FIXED LOGIC
const validateRegisterInput = (userData) => {
  const errors = [];
  const { fullName, email, password, role, rollNumber, phoneNumber, branch, semester } = userData;

  if (!fullName || fullName.trim().length < 2) {
    errors.push('Full name is required and must be at least 2 characters');
  } else if (fullName.trim().length > 100) {
    errors.push('Full name must be less than 100 characters');
  }

  const emailError = validateEmail(email);
  if (emailError) errors.push(emailError);

  if (!password) {
    errors.push('Password is required');
  } else {
    const passwordError = validatePasswordStrength(password);
    if (passwordError) errors.push(passwordError);
  }

  const validRoles = ['student', 'faculty', 'admin'];
  if (!role || !validRoles.includes(role)) {
    errors.push('Valid role is required (student, faculty, admin)');
  }

  if (role === 'student') {
    if (!rollNumber) {
      errors.push('Roll number is required for students');
    } else if (rollNumber.length > 20) {
      errors.push('Roll number must be less than 20 characters');
    }

    if (!branch) {
      errors.push('Branch is required for students');
    }

    if (!semester) {
      errors.push('Semester is required for students');
    } else if (!/^[1-8]$/.test(semester.toString())) {
      errors.push('Semester must be between 1 and 8');
    }
  }

  if (phoneNumber && !/^\+?[\d\s\-()]{10,15}$/.test(phoneNumber)) {
    errors.push('Phone number must be 10-15 digits with optional country code');
  }

  return errors;
};

// ===== ENHANCED FACE COMPARISON FUNCTION =====
const compareFaces = async (storedFace, incomingFace) => {
  try {
    if (!storedFace || !incomingFace) {
      console.error('❌ Face data missing for comparison');
      return false;
    }

    if (!Array.isArray(storedFace) || !Array.isArray(incomingFace)) {
      console.error('❌ Invalid face data format for comparison');
      return false;
    }

    if (storedFace.length !== incomingFace.length) {
      console.error('❌ Face descriptor length mismatch for comparison');
      return false;
    }

    // Simple similarity calculation
    let sum = 0;
    for (let i = 0; i < Math.min(storedFace.length, incomingFace.length); i++) {
      sum += 1 - Math.abs(storedFace[i] - incomingFace[i]);
    }

    const similarity = sum / Math.min(storedFace.length, incomingFace.length);
    const result = similarity >= SECURITY_CONFIG.FACE_SIMILARITY_THRESHOLD;

    console.log(`🔍 Face comparison result: ${result ? 'MATCH' : 'NO_MATCH'} (similarity: ${similarity.toFixed(3)})`);

    return result;

  } catch (error) {
    console.error('❌ Face comparison error:', error);
    return false;
  }
};

// ===== MAIN AUTHENTICATION CONTROLLERS =====

// Test endpoint
exports.test = (req, res) => {
  res.json({
    success: true,
    message: 'Auth routes are working!',
    timestamp: new Date().toISOString()
  });
};

// Status endpoint
exports.status = (req, res) => {
  res.json({
    success: true,
    message: 'Auth API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
};

// Face service status endpoint
exports.faceStatus = (req, res) => {
  res.json({
    success: true,
    available: true,
    mode: 'demo',
    message: 'Face recognition service is available in demo mode',
    endpoints: {
      login: '/api/auth/login',
      faceLogin: '/api/auth/login-face',
      register: '/api/auth/register-face'
    }
  });
};

// Check face registration status endpoint
exports.checkFaceRegistration = async (req, res) => {
  try {
    const { email } = req.params;

    console.log('🔍 Checking face registration for:', email);

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      role: 'student'
    }).select('faceRegistered faceDescriptor');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    res.json({
      success: true,
      faceRegistered: user.faceRegistered || false,
      hasDescriptor: !!user.faceDescriptor,
      message: user.faceRegistered ? 'Face is registered' : 'Face not registered yet'
    });

  } catch (error) {
    console.error('❌ Face registration check error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking face registration'
    });
  }
};

// Enhanced Login controller - FIXED LOGIC
exports.login = async (req, res) => {
  const startTime = Date.now();

  try {
    const { email, password, role, faceData } = req.body;

    const sanitizedEmail = email?.toString().toLowerCase().trim();
    let sanitizedRole = role?.toString().toLowerCase().trim();
    const clientIP = req.ip || req.connection.remoteAddress || 'unknown';
    const defaultAdminEmail = config.security?.defaultAdminEmail?.toLowerCase().trim();
    const defaultAdminPassword = config.security?.defaultAdminPassword;
    const usingDefaultAdminCredentials =
      sanitizedRole === 'admin' &&
      sanitizedEmail === defaultAdminEmail &&
      password === defaultAdminPassword;

    console.log('🔐 Login attempt received:', {
      email: sanitizedEmail?.substring(0, 8) + '...',
      role: sanitizedRole || 'inferred',
      ip: clientIP,
      timestamp: new Date().toISOString(),
      hasPassword: !!password,
      hasFaceData: !!faceData
    });

    const validationErrors = validateLoginInput(sanitizedEmail, password, sanitizedRole, faceData);
    if (validationErrors.length > 0) {
      console.log('❌ Login validation failed:', validationErrors);
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validationErrors,
        timestamp: new Date().toISOString()
      });
    }

    // Enhanced rate limiting
    if (securityStore.isAccountLocked(sanitizedEmail)) {
      const attempt = securityStore.getLoginAttempts(sanitizedEmail);
      const timeLeft = Math.ceil((SECURITY_CONFIG.LOCKOUT_TIME - (Date.now() - attempt.lastAttempt)) / 60000);
      return res.status(429).json({
        success: false,
        message: `Account temporarily locked. Try again in ${timeLeft} minutes.`,
        retryAfter: SECURITY_CONFIG.LOCKOUT_TIME,
        lockedUntil: new Date(Date.now() + SECURITY_CONFIG.LOCKOUT_TIME).toISOString()
      });
    }

    // Lookup Query
    let query = { email: sanitizedEmail };
    if (sanitizedRole) {
      query.role = sanitizedRole;
    }

    // Enhanced user lookup
    const user = await User.findOne(query).select('+password +isActive +isVerified +isWhitelisted +isSystemAdmin +lastLogin +faceDescriptor +faceRegistered +loginCount +failedLoginAttempts +accountLockedUntil');

    if (!user) {
      securityStore.recordLoginAttempt(sanitizedEmail, clientIP, false);
      console.log('❌ User not found:', { email: sanitizedEmail });

      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        suggestion: 'Please check your credentials and try again'
      });
    }

    // If role was inferred, set it now
    if (!sanitizedRole) {
      sanitizedRole = user.role;
    } else if (user.role !== sanitizedRole) {
      return res.status(401).json({ success: false, message: 'Role mismatch' });
    }

    if (usingDefaultAdminCredentials && (!user.isSystemAdmin || user.role !== 'admin')) {
      return res.status(403).json({
        success: false,
        message: 'Default admin credentials can only be used by the system admin account.'
      });
    }

    // Enhanced account status checks
    if (!user.isActive) {
      console.log('🚫 Account deactivated:', user.email);
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated. Please contact administrator.',
        accountStatus: 'deactivated'
      });
    }


    // Email verification removed — whitelist-based flow is sufficient


    if (!user.canLogin()) {
      console.log('🚫 Login denied - user not authorized:', user.email);
      return res.status(403).json({
        success: false,
        message: 'Account not authorized. Please contact administrator.',
        accountStatus: 'pending_authorization'
      });
    }

    if (user.accountLockedUntil && user.accountLockedUntil > new Date()) {
      const timeLeft = Math.ceil((user.accountLockedUntil - Date.now()) / 60000);
      return res.status(429).json({
        success: false,
        message: `Account locked. Try again in ${timeLeft} minutes.`,
      });
    }

    // Authentication Logic
    let isAuthenticated = false;
    let authMethod = 'unknown';

    if (sanitizedRole === 'student') {
      if (password) {
        authMethod = 'password';
        if (!user.password) {
          return res.status(401).json({ success: false, message: 'Password not set' });
        }
        isAuthenticated = await bcrypt.compare(password, user.password);
      } else if (faceData) {
        authMethod = 'face_recognition';
        if (!user.faceRegistered) {
          return res.status(400).json({ success: false, message: 'Face not registered' });
        }
        isAuthenticated = await compareFaces(user.faceDescriptor, faceData);
      } else {
        return res.status(400).json({ success: false, message: 'Password or Face required' });
      }
    } else {
      // Faculty/Admin
      authMethod = 'password';
      if (!user.password) {
        return res.status(401).json({ success: false, message: 'Password not set' });
      }
      if (usingDefaultAdminCredentials) {
        isAuthenticated = user.role === 'admin' && user.isSystemAdmin;
      } else {
        isAuthenticated = await bcrypt.compare(password, user.password);
      }
    }

    if (isAuthenticated) {
      user.failedLoginAttempts = 0;
      user.accountLockedUntil = null;
      user.lastLogin = new Date();
      user.loginCount += 1;

      // Device fingerprint tracking & hardware trust binding
      const incomingFingerprint = req.header('X-Device-Fingerprint') || req.body?.deviceFingerprint;
      if (incomingFingerprint && user.role === 'student') {
        user.trustedDevices = user.trustedDevices || [];
        const existingDevice = user.trustedDevices.find(d => d.fingerprint === incomingFingerprint);
        if (existingDevice) {
          existingDevice.lastUsedAt = new Date();
        } else if (user.trustedDevices.length === 0) {
          // Auto-enroll primary device for the student
          user.trustedDevices.push({
            fingerprint: incomingFingerprint,
            deviceName: req.get('user-agent') || 'Student Mobile Device',
            firstSeenAt: new Date(),
            lastUsedAt: new Date(),
            isApproved: true
          });
        }
      }

      await user.save();

      securityStore.clearLoginAttempts(sanitizedEmail);

      const token = generateSecureToken(user._id, user.role, {});
      const refreshToken = generateSecureRefreshToken(user._id, {});

      res.json({
        success: true,
        message: 'Login successful',
        token,
        refreshToken,
        data: {
          token,
          refreshToken,
          user: {
            id: user._id,
            email: user.email,
            role: user.role,
            profile: user.profile
          }
        },
        user: {
          id: user._id,
          email: user.email,
          role: user.role,
          profile: user.profile
        }
      });
    } else {
      user.failedLoginAttempts += 1;
      await user.save();
      securityStore.recordLoginAttempt(sanitizedEmail, clientIP, false);
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

  } catch (error) {
    console.error('❌ Login error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Enhanced face login endpoint
exports.loginFace = async (req, res) => {
  try {
    const { email, role, faceData } = req.body;

    if (!email || typeof email !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Valid email is required'
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    console.log('🎭 Dedicated face login attempt for:', cleanEmail);

    if (!faceData) {
      return res.status(400).json({
        success: false,
        message: 'Face data is required'
      });
    }

    // Default to student role for face login
    const userRole = role || 'student';

    if (userRole !== 'student') {
      return res.status(400).json({
        success: false,
        message: 'Face login is only available for students'
      });
    }

    // Find student user
    const user = await User.findOne({
      email: cleanEmail,
      role: 'student'
    }).select('+faceDescriptor +faceRegistered');

    if (!user) {
      console.log('❌ Student not found:', cleanEmail);
      return res.status(401).json({
        success: false,
        message: 'Student not found or account inactive'
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated. Please contact administrator.'
      });
    }

    // Check if face is registered
    if (!user.faceRegistered || !user.faceDescriptor) {
      return res.status(400).json({
        success: false,
        message: 'Face not registered. Please register your face first.'
      });
    }

    console.log('🔍 Face verification for:', cleanEmail);
    console.log('📊 Stored descriptor length:', user.faceDescriptor?.length);
    console.log('📊 Incoming descriptor length:', faceData?.length);

    // Face verification
    const faceMatch = await compareFaces(user.faceDescriptor, faceData);

    if (!faceMatch) {
      console.log('❌ Face verification failed for:', cleanEmail);
      return res.status(401).json({
        success: false,
        message: 'Face verification failed'
      });
    }

    // Generate tokens
    const deviceFingerprint = generateDeviceFingerprint(req);
    const token = generateSecureToken(user._id, user.role, { fingerprint: deviceFingerprint });
    const refreshToken = generateSecureRefreshToken(user._id, { fingerprint: deviceFingerprint });

    // Update last login
    user.lastLogin = new Date();
    user.loginCount = (user.loginCount || 0) + 1;
    await user.save();

    console.log('✅ Face login successful for:', cleanEmail);

    // Prepare user response
    const userResponse = {
      _id: user._id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      profile: user.profile,
      faceRegistered: user.faceRegistered,
      lastLogin: user.lastLogin,
      isActive: user.isActive,
      isVerified: user.isVerified,
      rollNumber: user.rollNumber,
      branch: user.branch,
      semester: user.semester
    };

    res.json({
      success: true,
      message: 'Face login successful',
      token,
      refreshToken,
      user: userResponse,
      authMethod: 'face_recognition',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Face login error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error during face login',
      timestamp: new Date().toISOString()
    });
  }
};

// Enhanced Register controller
exports.register = async (req, res) => {
  const startTime = Date.now();

  try {
    const {
      email,
      password,
      role,
      name,
      faceData, // Accept faceData
      profile = {}
    } = req.body;

    if (!email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'Email, password, and role are required'
      });
    }

    console.log('📝 Registration attempt:', {
      email: email?.substring(0, 8) + '...',
      role,
      hasFaceData: !!faceData
    });

    // Check whitelist (select password because it is hidden in schema)
    const whitelistedUser = await User.findOne({
      email: email.toLowerCase(),
      isWhitelisted: true
    }).select('+password');

    if (!whitelistedUser) {
      return res.status(403).json({
        success: false,
        message: 'Registration not allowed. Please contact administrator to whitelist your email.'
      });
    }

    if (whitelistedUser.role !== role) {
      return res.status(400).json({
        success: false,
        message: 'Role mismatch. The whitelisted role for this email does not match the registration role.'
      });
    }

    if (whitelistedUser.metadata?.registrationCompleted || (whitelistedUser.password && !whitelistedUser.isPending)) {
      return res.status(400).json({
        success: false,
        message: 'User already registered. Please login instead.'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Update User
    whitelistedUser.password = hashedPassword;
    whitelistedUser.isPending = true;
    whitelistedUser.isActive = true;

    // Update Profile safely (avoid Mongoose spread bug)
    whitelistedUser.profile = whitelistedUser.profile || {};
    if (name) whitelistedUser.profile.fullName = name;
    if (profile.fullName) whitelistedUser.profile.fullName = profile.fullName;

    // Student profile updates
    if (role === 'student') {
      if (profile.rollNumber) whitelistedUser.profile.rollNumber = profile.rollNumber;
      if (profile.branch) whitelistedUser.profile.branch = profile.branch;
      if (profile.semester) whitelistedUser.profile.semester = parseInt(profile.semester);
    }

    // Faculty profile updates
    if (role === 'faculty') {
      if (profile.employeeId) whitelistedUser.profile.employeeId = profile.employeeId;
      if (profile.department) whitelistedUser.profile.department = profile.department;
      if (profile.designation) whitelistedUser.profile.designation = profile.designation;
    }

    // Save Face Data if provided
    if (role === 'student' && faceData) {
      if (Array.isArray(faceData) && faceData.length >= 128) {
        whitelistedUser.faceDescriptor = faceData;
        whitelistedUser.faceRegistered = true;
        whitelistedUser.faceRegistrationDate = new Date();
        console.log('📸 Face data saved during registration, descriptor length:', faceData.length);
      }
    }

    // Mark account email as verified (whitelist implies verification)
    whitelistedUser.isEmailVerified = true;
    whitelistedUser.emailVerificationToken = undefined;
    whitelistedUser.emailVerificationExpires = undefined;

    // Metadata
    whitelistedUser.metadata = whitelistedUser.metadata || {};
    whitelistedUser.metadata.registrationCompleted = new Date();

    await whitelistedUser.save();

    console.log('✅ Registration complete for:', whitelistedUser.email, '— role:', whitelistedUser.role, '— status: pending approval');

    res.status(201).json({
      success: true,
      message: 'Registration successful! Your account is pending admin approval.',
      user: {
        id: whitelistedUser._id,
        email: whitelistedUser.email,
        role: whitelistedUser.role,
        fullName: whitelistedUser.profile.fullName,
        faceRegistered: whitelistedUser.faceRegistered,
        isEmailVerified: true
      }
    });

  } catch (error) {
    console.error('❌ Registration error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Face Registration endpoint
exports.registerFace = async (req, res) => {
  try {
    const { faceData } = req.body;
    const userId = req.user._id;

    console.log('📸 Face registration attempt for user:', userId);

    if (!faceData) {
      return res.status(400).json({
        success: false,
        message: 'Face data is required'
      });
    }

    if (!Array.isArray(faceData) || faceData.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid face data format'
      });
    }

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Face registration is only available for students'
      });
    }

    // Store face descriptor
    user.faceDescriptor = faceData;
    user.faceRegistered = true;
    user.faceRegistrationDate = new Date();
    user.faceRegistrationCount = (user.faceRegistrationCount || 0) + 1;

    await user.save();

    console.log('✅ Face registration successful for:', user.email);

    res.json({
      success: true,
      message: 'Face registered successfully',
      data: {
        faceRegistered: true,
        registrationDate: user.faceRegistrationDate,
        descriptorLength: faceData.length
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Face registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error during face registration',
      timestamp: new Date().toISOString()
    });
  }
};

// Token verification endpoint
exports.verifyToken = async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    const clientDeviceFingerprint = req.header('X-Device-Fingerprint');

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }

    if (securityStore.isBlacklisted(token)) {
      return res.status(401).json({
        success: false,
        message: 'Token has been invalidated'
      });
    }

    if (!config.jwt || !config.jwt.secret) {
      return res.status(500).json({ success: false, message: 'Server misconfiguration: JWT secret missing' });
    }
    const decoded = jwt.verify(token, config.jwt.secret);

    let deviceValid = true;
    if (clientDeviceFingerprint && decoded.device !== clientDeviceFingerprint) {
      console.warn('⚠️ Device fingerprint mismatch:', {
        expected: decoded.device,
        received: clientDeviceFingerprint,
        userId: decoded.userId
      });
      deviceValid = false;
    }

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
        message: 'User account is deactivated'
      });
    }

    const userResponse = {
      id: user._id,
      email: user.email,
      role: user.role,
      profile: user.profile,
      faceRegistered: user.faceRegistered,
      lastLogin: user.lastLogin,
      isVerified: user.isVerified,
      isWhitelisted: user.isWhitelisted,
      isSystemAdmin: user.isSystemAdmin
    };

    res.json({
      success: true,
      user: userResponse,
      deviceValid,
      tokenValid: true,
      expiresAt: new Date(decoded.exp * 1000).toISOString()
    });

  } catch (error) {
    console.error('❌ Token verification error:', error);

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired',
        tokenValid: false,
        error: 'EXPIRED_TOKEN'
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
        tokenValid: false,
        error: 'INVALID_TOKEN'
      });
    }

    res.status(401).json({
      success: false,
      message: 'Token verification failed',
      tokenValid: false
    });
  }
};

// Verify endpoint (GET)
exports.verify = async (req, res) => {
  try {
    console.log('🔐 Token verification request for:', req.user.email);

    const userObj = {
      id: req.user._id,
      email: req.user.email,
      role: req.user.role,
      fullName: req.user.profile?.fullName || req.user.fullName || req.user.name,
      name: req.user.profile?.fullName || req.user.fullName || req.user.name,
      isActive: req.user.isActive,
      isVerified: req.user.isVerified,
      employeeId: req.user.employeeId,
      rollNumber: req.user.rollNumber,
      branch: req.user.profile?.branch?.name || req.user.branch || req.user.profile?.branch,
      semester: req.user.profile?.semester || req.user.semester,
      department: req.user.profile?.department?.name || req.user.department,
      designation: req.user.designation,
      faceRegistered: req.user.faceRegistered,
      lastLogin: req.user.lastLogin
    };

    res.json({
      success: true,
      data: userObj,
      user: userObj,
      message: 'Token is valid'
    });
  } catch (error) {
    console.error('❌ Token verification error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

// Refresh token controller
exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token is required'
      });
    }

    const decoded = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET || 'fallback_refresh_secret_development'
    );

    // Find user
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token'
      });
    }

    // Generate new tokens
    const deviceFingerprint = generateDeviceFingerprint(req);
    const newToken = generateSecureToken(user._id, user.role, { fingerprint: deviceFingerprint });
    const newRefreshToken = generateSecureRefreshToken(user._id, { fingerprint: deviceFingerprint });

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      token: newToken,
      refreshToken: newRefreshToken,
      user: {
        _id: user._id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        profile: user.profile
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Token refresh error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid refresh token',
      timestamp: new Date().toISOString()
    });
  }
};

// Logout controller
exports.logout = async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    const refreshToken = req.body.refreshToken;

    if (token) {
      try {
        const decoded = jwt.decode(token);
        if (decoded && decoded.exp) {
          const expiryTime = decoded.exp * 1000;
          securityStore.addToBlacklist(token, expiryTime);
        }
      } catch (error) {
        console.error('Error decoding token for blacklist:', error);
      }
    }

    if (refreshToken) {
      try {
        const decoded = jwt.decode(refreshToken);
        if (decoded && decoded.exp) {
          const expiryTime = decoded.exp * 1000;
          securityStore.addToBlacklist(refreshToken, expiryTime);
        }
      } catch (error) {
        console.error('Error decoding refresh token for blacklist:', error);
      }
    }

    if (req.userId) {
      try {
        await User.findByIdAndUpdate(req.userId, { lastLogout: new Date() });
      } catch (error) {
        console.error('Error updating last logout time:', error);
      }
    }

    console.log('✅ Logout successful:', {
      userId: req.userId,
      tokensInvalidated: !!token + !!refreshToken
    });

    res.json({
      success: true,
      message: 'Logout successful',
      tokensInvalidated: {
        accessToken: !!token,
        refreshToken: !!refreshToken
      },
      serverTime: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during logout'
    });
  }
};

// Check whitelist endpoint
exports.checkWhitelist = async (req, res) => {
  try {
    const { email } = req.query;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim()
    }).select('isWhitelisted isActive isPending role');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Email not found in system',
        isWhitelisted: false
      });
    }

    res.json({
      success: true,
      isWhitelisted: user.isWhitelisted,
      isActive: user.isActive,
      isPending: user.isPending,
      role: user.role,
      message: user.isWhitelisted ?
        'Email is whitelisted and can register' :
        'Email is not whitelisted for registration'
    });

  } catch (error) {
    console.error('❌ Whitelist check error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking whitelist status'
    });
  }
};

// Password reset controller
exports.resetUserPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.userId;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required'
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password must be different from current password'
      });
    }

    const user = await User.findById(userId).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    const passwordError = validatePasswordStrength(newPassword);
    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError
      });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    console.log('✅ Password reset successful:', { userId: user._id, email: user.email });

    res.json({
      success: true,
      message: 'Password reset successfully',
      requiresReauth: true
    });

  } catch (error) {
    console.error('❌ Password reset error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during password reset'
    });
  }
};

// Security report (admin only)
exports.getSecurityReport = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin role required.'
      });
    }

    const report = {
      securityStore: securityStore.getSecurityReport(),
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      environment: process.env.NODE_ENV
    };

    res.json({
      success: true,
      report
    });

  } catch (error) {
    console.error('❌ Security report error:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating security report'
    });
  }
};

// Export utility functions for testing
exports.compareFaces = compareFaces;
exports.securityStore = securityStore;

// ===== EMAIL VERIFICATION =====
exports.verifyEmail = async (req, res) => {
  try {
    const { token } = req.params;
    if (!token) return res.status(400).json({ success: false, message: 'Token is required' });

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpires: { $gt: Date.now() }
    }).select('+emailVerificationToken +emailVerificationExpires');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Verification link is invalid or has expired.',
        code: 'INVALID_TOKEN'
      });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save({ validateBeforeSave: false });

    console.log('✅ Email verified for:', user.email);
    res.json({ success: true, message: 'Email verified successfully! You can now log in.' });
  } catch (error) {
    console.error('❌ Email verification error:', error);
    res.status(500).json({ success: false, message: 'Server error during email verification' });
  }
};

// ===== RESEND VERIFICATION =====
exports.resendVerification = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });

    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select('+emailVerificationToken +emailVerificationExpires');

    if (!user) {
      // Don't reveal if email exists
      return res.json({ success: true, message: 'If this email exists, a verification link has been sent.' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ success: false, message: 'This email is already verified.' });
    }

    // Rate limit: allow resend only every 60 seconds
    if (user.emailVerificationExpires) {
      const timeSinceLastSend = Date.now() - (user.emailVerificationExpires.getTime() - 24 * 60 * 60 * 1000);
      if (timeSinceLastSend < 60 * 1000) {
        return res.status(429).json({ success: false, message: 'Please wait 60 seconds before requesting another verification email.' });
      }
    }

    const emailToken = crypto.randomBytes(32).toString('hex');
    user.emailVerificationToken = crypto.createHash('sha256').update(emailToken).digest('hex');
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    try {
      await sendVerificationEmail(user.email, user.profile?.fullName || 'there', emailToken);
    } catch (emailError) {
      console.error('⚠️ Failed to resend verification email:', emailError.message);
    }

    res.json({ success: true, message: 'Verification email resent! Check your inbox.' });
  } catch (error) {
    console.error('❌ Resend verification error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ===== FORGOT PASSWORD =====
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });

    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select('+passwordResetToken +passwordResetExpires');

    // Always return same message to prevent email enumeration
    const successMsg = 'If this email exists in our system, a password reset link has been sent.';

    if (!user || !user.isActive) {
      return res.json({ success: true, message: successMsg });
    }

    // Rate limit: 60 seconds
    if (user.passwordResetExpires) {
      const timeSinceLastSend = Date.now() - (user.passwordResetExpires.getTime() - 60 * 60 * 1000);
      if (timeSinceLastSend < 60 * 1000) {
        return res.status(429).json({ success: false, message: 'Please wait 60 seconds before requesting another reset email.' });
      }
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save({ validateBeforeSave: false });

    try {
      await sendPasswordResetEmail(user.email, user.profile?.fullName || 'there', resetToken);
      console.log('📧 Password reset email sent to:', user.email);
    } catch (emailError) {
      console.error('⚠️ Failed to send reset email:', emailError.message);
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save({ validateBeforeSave: false });
      return res.status(500).json({ success: false, message: 'Failed to send reset email. Please try again.' });
    }

    res.json({ success: true, message: successMsg });
  } catch (error) {
    console.error('❌ Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ===== RESET PASSWORD =====
exports.resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!token || !password) {
      return res.status(400).json({ success: false, message: 'Token and new password are required' });
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) return res.status(400).json({ success: false, message: passwordError });

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() }
    }).select('+passwordResetToken +passwordResetExpires +password');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Password reset link is invalid or has expired.',
        code: 'INVALID_TOKEN'
      });
    }

    user.password = await bcrypt.hash(password, 12);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.failedLoginAttempts = 0;
    user.accountLockedUntil = null;
    user.isActive = true;
    user.isPending = false;
    user.isRejected = false;
    if (!user.metadata) user.metadata = {};
    user.metadata.lastPasswordChange = new Date();

    await user.save({ validateBeforeSave: false });

    console.log('✅ Password reset successful for:', user.email);
    res.json({ success: true, message: 'Password has been reset successfully. You can now log in.' });
  } catch (error) {
    console.error('❌ Reset password error:', error);
    res.status(500).json({ success: false, message: 'Server error during password reset' });
  }
};