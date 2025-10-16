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
    type: String,
    required: true
  },
  branch: {
    type: String,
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
      index: '2dsphere',
      required: true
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
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      ret.isValid = doc.isValid(); // Include validity check in JSON
      return ret;
    }
  }
});

// Compound indexes for better query performance
qrCodeSchema.index({ faculty: 1, isActive: 1 });
qrCodeSchema.index({ validUntil: 1, isActive: 1 });
qrCodeSchema.index({ sessionId: 1, sequenceNumber: 1 });
qrCodeSchema.index({ academicYear: 1, branch: 1, semester: 1 });

// Pre-save middleware to set validity and generate code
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
      this.sessionId = crypto.randomBytes(8).toString('hex');
    }
  }
  
  // Update status based on current conditions
  this.updateStatus();
  next();
});

// Pre-save middleware to validate location coordinates
qrCodeSchema.pre('save', function(next) {
  if (this.location && this.location.coordinates) {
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

// Instance methods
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
  } else if (now > this.validUntil) {
    this.status = 'expired';
  } else {
    this.status = 'active';
  }
};

qrCodeSchema.methods.isLocationValid = function(latitude, longitude) {
  if (!this.location || !this.location.coordinates) return true;
  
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
  this.updateStatus();
  return this.save();
};

qrCodeSchema.methods.deactivate = async function() {
  this.isActive = false;
  this.status = 'cancelled';
  return this.save();
};

// Static methods
qrCodeSchema.statics.findActiveByFaculty = function(facultyId) {
  return this.find({ 
    faculty: facultyId, 
    isActive: true,
    validUntil: { $gt: new Date() },
    scannedCount: { $lt: '$maxScans' }
  }).sort({ validFrom: -1 });
};

qrCodeSchema.statics.findValidByCode = function(code) {
  return this.findOne({ 
    code, 
    isActive: true,
    validFrom: { $lte: new Date() },
    validUntil: { $gt: new Date() },
    scannedCount: { $lt: '$maxScans' }
  });
};

qrCodeSchema.statics.cleanupExpired = function() {
  return this.updateMany(
    { 
      validUntil: { $lt: new Date() },
      status: { $ne: 'expired' }
    },
    { 
      status: 'expired',
      isActive: false 
    }
  );
};

// Query helpers
qrCodeSchema.query.active = function() {
  return this.where({ 
    isActive: true,
    validFrom: { $lte: new Date() },
    validUntil: { $gt: new Date() },
    scannedCount: { $lt: '$maxScans' }
  });
};

qrCodeSchema.query.byFaculty = function(facultyId) {
  return this.where({ faculty: facultyId });
};

qrCodeSchema.query.byClass = function(academicYear, branch, semester) {
  return this.where({ academicYear, branch, semester });
};

module.exports = mongoose.model('QRCode', qrCodeSchema);