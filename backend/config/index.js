const config = {
  // Server Configuration
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT) || 5001,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',

  // Database Configuration
  database: {
    mongodbUri: process.env.MONGODB_URI || process.env.MONGODB_LOCAL_URI || 'mongodb://127.0.0.1:27017/smart-attendance',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    }
  },

  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  },

  // QR Configuration
  qr: {
    rotationInterval: parseInt(process.env.QR_ROTATION_INTERVAL) || 10 // 10 seconds by default
  },

  // Redis Configuration
  redis: {
    enabled: process.env.REDIS_ENABLED === 'true',
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    password: process.env.REDIS_PASSWORD,
    tls: process.env.REDIS_TLS === 'true'
  },

  // Face Recognition Configuration
  faceRecognition: {
    similarityThreshold: parseFloat(process.env.FACE_SIMILARITY_THRESHOLD) || 0.7,
    maxVerificationAttempts: parseInt(process.env.MAX_FACE_VERIFICATION_ATTEMPTS) || 50,
    descriptorLength: parseInt(process.env.FACE_DESCRIPTOR_LENGTH) || 128,
    registrationTimeout: parseInt(process.env.FACE_REGISTRATION_TIMEOUT) || 30000,
    descriptorRetentionDays: Number(process.env.FACE_DESCRIPTOR_RETENTION_DAYS || 365)
  },

  // Security Configuration
  security: {
    bcryptSaltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12,
    maxLoginAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5,
    accountLockoutTime: process.env.ACCOUNT_LOCKOUT_TIME || '15m',
    rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
    rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    defaultAdminEmail: process.env.DEFAULT_ADMIN_EMAIL,
    defaultAdminPassword: process.env.DEFAULT_ADMIN_PASSWORD
  },

  // Application Settings
  app: {
    passwordResetTimeout: parseInt(process.env.PASSWORD_RESET_TIMEOUT) || 3600000,
    uploadFileSizeLimit: parseInt(process.env.UPLOAD_FILE_SIZE_LIMIT) || 10485760,
    supportedImageTypes: process.env.SUPPORTED_IMAGE_TYPES ? 
      process.env.SUPPORTED_IMAGE_TYPES.split(',') : 
      ['image/jpeg', 'image/png', 'image/jpg'],
    sessionTimeout: parseInt(process.env.SESSION_TIMEOUT) || 3600000
  },

  // Email Configuration
  email: {
    service: process.env.EMAIL_SERVICE || 'gmail',
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: process.env.EMAIL_SECURE === 'true',
    user: process.env.EMAIL_USER,
    password: process.env.EMAIL_PASSWORD,
    from: process.env.EMAIL_FROM || 'noreply@smartattendance.com'
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    fileEnabled: process.env.LOG_FILE_ENABLED === 'true',
    filePath: process.env.LOG_FILE_PATH || './logs/app.log',
    maxFileSize: parseInt(process.env.LOG_MAX_FILE_SIZE) || 10485760,
    maxFiles: parseInt(process.env.LOG_MAX_FILES) || 5
  },

  // CORS Configuration
  cors: {
    origins: process.env.CORS_ORIGINS ? 
      process.env.CORS_ORIGINS.split(',') : 
      ['http://localhost:3000', 'http://localhost:3001'],
    credentials: process.env.CORS_CREDENTIALS === 'true',
    maxAge: parseInt(process.env.CORS_MAX_AGE) || 86400
  }
};

if (!Number.isInteger(config.faceRecognition.descriptorRetentionDays)
  || config.faceRecognition.descriptorRetentionDays <= 0) {
  throw new Error('FACE_DESCRIPTOR_RETENTION_DAYS must be a positive integer');
}

// JWTs must never be signed or verified with a development fallback secret.
const requiredJwtEnvVars = ['JWT_SECRET', 'JWT_REFRESH_SECRET'];
const missingJwtEnvVars = requiredJwtEnvVars.filter(envVar => !process.env[envVar]?.trim());

if (config.env !== 'test' && missingJwtEnvVars.length > 0) {
  throw new Error(`Missing required environment variables: ${missingJwtEnvVars.join(', ')}`);
}

const missingEnvVars = [];

if (!process.env.MONGODB_URI && !process.env.MONGODB_LOCAL_URI) {
  missingEnvVars.push('MONGODB_URI or MONGODB_LOCAL_URI');
}

if (missingEnvVars.length > 0) {
  if (config.env === 'production') {
    console.error('❌ Missing required environment variables:', missingEnvVars);
    process.exit(1);
  } else {
    console.warn(`⚠️  Missing environment variables for ${config.env}:`, missingEnvVars);
  }
}

module.exports = config;