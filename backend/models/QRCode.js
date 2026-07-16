const mongoose = require('mongoose');
const crypto = require('crypto');

const qrCodeSchema = new mongoose.Schema({
  // Unique identifier for the QR code
  code: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Faculty who generated the QR code
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  // Subject details
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  
  // Class information for filtering and reporting
  academicYear: {
    type: String,
    required: true
  },
  semester: {
    type: Number,
    required: true,
    min: 1,
    max: 8
  },
  branch: {
    type: mongoose.Schema.Types.ObjectId, // ✅ CHANGED to ObjectId for consistency
    ref: 'Branch',
    required: true
  },
  
  // Time management
  duration: {
    type: Number, // in minutes
    required: true,
    min: 1,
    max: 240 // 4 hours maximum
  },
  validFrom: {
    type: Date,
    required: true,
    default: Date.now
  },
  validUntil: {
    type: Date,
    required: true
  },
  
  // Location-based attendance
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      index: '2dsphere'
      // ✅ REMOVED: required: true - make location optional
    },
    radius: {
      type: Number, // in meters
      default: 25,
      min: 10,
      max: 100
    }
  },
  
  // Usage tracking
  scannedCount: {
    type: Number,
    default: 0,
    min: 0
  },
  // Backwards-compatible alias (some code references `scanCount`)
  scanCount: {
    type: Number,
    default: 0,
    min: 0
  },
  maxScans: {
    type: Number,
    default: 200, // Reasonable default for a class
    min: 1
  },
  
  // Status management
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  status: {
    type: String,
    enum: ['active', 'expired', 'cancelled', 'max_reached'],
    default: 'active'
  },
  
  // For dynamic QR code rotation (every 3 seconds)
  sessionId: {
    type: String,
    required: true,
    index: true
  },
  sequenceNumber: {
    type: Number,
    default: 0
  },
  
  // ✅ ADDED: Additional fields for better tracking
  title: {
    type: String,
    default: function() {
      return `QR Code - ${new Date().toLocaleString()}`;
    }
  },
  description: String,
  
  // ✅ ADDED: Security features
  requiresFaceVerification: {
    type: Boolean,
    default: true
  },
  requiresLocation: {
    type: Boolean,
    default: false
  },
  
  // ✅ ADDED: For analytics
  lastScannedAt: Date,
  averageScanTime: Number // Time between generation and scan in seconds

}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: function(doc, ret) {
      ret.isValid = doc.isValid(); // Include validity check in JSON
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  }
});

// ✅ FIXED: Compound indexes for better query performance
qrCodeSchema.index({ faculty: 1, isActive: 1 });
qrCodeSchema.index({ validUntil: 1, isActive: 1 });
qrCodeSchema.index({ sessionId: 1, sequenceNumber: 1 });
qrCodeSchema.index({ subject: 1, academicYear: 1 });
qrCodeSchema.index({ createdAt: -1 });

// ✅ FIXED: Pre-save middleware to set validity and generate code
qrCodeSchema.pre('save', function(next) {
  if (this.isNew) {
    // Generate unique code if not provided
    if (!this.code) {
      this.code = crypto.randomBytes(20).toString('hex');
    }
    
    // Set validity period
    if (!this.validUntil) {
      this.validUntil = new Date(this.validFrom.getTime() + this.duration * 60000);
    }
    
    // Generate session ID for dynamic QR codes
    if (!this.sessionId) {
      this.sessionId = `session_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    }
  }
  
  // Update status based on current conditions
  this.updateStatus();
  next();
});

// ✅ FIXED: Pre-save middleware to validate location coordinates (only if provided)
qrCodeSchema.pre('save', function(next) {
  if (this.location && this.location.coordinates && this.location.coordinates.length > 0) {
    const [longitude, latitude] = this.location.coordinates;
    
    if (longitude < -180 || longitude > 180) {
      return next(new Error('Longitude must be between -180 and 180'));
    }
    
    if (latitude < -90 || latitude > 90) {
      return next(new Error('Latitude must be between -90 and 90'));
    }
  }
  next();
});

// ✅ ADDED: Virtual fields
qrCodeSchema.virtual('timeRemaining').get(function() {
  const now = new Date();
  return Math.max(0, this.validUntil - now);
});

qrCodeSchema.virtual('isExpired').get(function() {
  return new Date() > this.validUntil;
});

qrCodeSchema.virtual('scanLimitReached').get(function() {
  return this.scannedCount >= this.maxScans;
});

// ✅ FIXED: Instance methods
qrCodeSchema.methods.isValid = function() {
  const now = new Date();
  return this.isActive && 
         this.status === 'active' && 
         now >= this.validFrom && 
         now <= this.validUntil &&
         this.scannedCount < this.maxScans;
};

qrCodeSchema.methods.updateStatus = function() {
  const now = new Date();
  
  if (!this.isActive) {
    this.status = 'cancelled';
  } else if (this.scannedCount >= this.maxScans) {
    this.status = 'max_reached';
    this.isActive = false;
  } else if (now > this.validUntil) {
    this.status = 'expired';
    this.isActive = false;
  } else {
    this.status = 'active';
  }
};

qrCodeSchema.methods.isLocationValid = function(latitude, longitude) {
  // If no location constraints, always valid
  if (!this.location || !this.location.coordinates || this.location.coordinates.length === 0) {
    return true;
  }
  
  const [qrLong, qrLat] = this.location.coordinates;
  const distance = this.calculateDistance(latitude, longitude, qrLat, qrLong);
  
  return distance <= (this.location.radius || 25);
};

qrCodeSchema.methods.calculateDistance = function(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Earth radius in meters
  const dLat = this.deg2rad(lat2 - lat1);
  const dLon = this.deg2rad(lon2 - lon1);
  
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(this.deg2rad(lat1)) * Math.cos(this.deg2rad(lat2)) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

qrCodeSchema.methods.deg2rad = function(deg) {
  return deg * (Math.PI/180);
};

qrCodeSchema.methods.incrementScanCount = async function() {
  this.scannedCount += 1;
  this.scanCount = (this.scanCount || 0) + 1;
  this.lastScannedAt = new Date();
  this.updateStatus();
  return this.save();
};

qrCodeSchema.methods.deactivate = async function() {
  this.isActive = false;
  this.status = 'cancelled';
  return this.save();
};

// ✅ FIXED: Static methods - removed invalid MongoDB queries
qrCodeSchema.statics.findActiveByFaculty = function(facultyId) {
  const now = new Date();
  return this.find({ 
    faculty: facultyId, 
    isActive: true,
    validFrom: { $lte: now },
    validUntil: { $gt: now },
    scannedCount: { $lt: this.maxScans } // This will work as intended
  })
  .populate('subject', 'name code')
  .populate('branch', 'name')
  .sort({ validFrom: -1 });
};

qrCodeSchema.statics.findValidByCode = function(code) {
  const now = new Date();
  return this.findOne({ 
    code, 
    isActive: true,
    validFrom: { $lte: now },
    validUntil: { $gt: now }
  })
  .populate('subject', 'name code')
  .populate('faculty', 'profile.fullName email')
  .populate('branch', 'name')
  ;
};

qrCodeSchema.statics.cleanupExpired = function() {
  const now = new Date();
  return this.updateMany(
    { 
      $or: [
        { validUntil: { $lt: now } },
        { scannedCount: { $gte: '$maxScans' } }
      ],
      isActive: true
    },
    { 
      isActive: false,
      status: 'expired'
    }
  );
};

// ✅ ADDED: Get QR codes for dashboard
qrCodeSchema.statics.getFacultyQRCodes = function(facultyId, limit = 10) {
  return this.find({ faculty: facultyId })
    .populate('subject', 'name code')
    .sort({ createdAt: -1 })
    .limit(limit);
};

// ✅ FIXED: Query helpers - removed invalid MongoDB queries
qrCodeSchema.query.active = function() {
  const now = new Date();
  return this.where({ 
    isActive: true,
    validFrom: { $lte: now },
    validUntil: { $gt: now }
  });
};

qrCodeSchema.query.byFaculty = function(facultyId) {
  return this.where({ faculty: facultyId });
};

qrCodeSchema.query.bySubject = function(subjectId) {
  return this.where({ subject: subjectId });
};

// ✅ ADDED: Middleware to update average scan time
qrCodeSchema.methods.updateScanMetrics = function() {
  if (this.lastScannedAt && this.createdAt) {
    const scanTime = (this.lastScannedAt - this.createdAt) / 1000; // in seconds
    if (!this.averageScanTime) {
      this.averageScanTime = scanTime;
    } else {
      // Simple moving average
      this.averageScanTime = (this.averageScanTime + scanTime) / 2;
    }
  }
};

module.exports = mongoose.model('QRCode', qrCodeSchema);