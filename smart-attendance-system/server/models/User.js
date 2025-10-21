const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,15})+$/, 'Please enter a valid email'],
    maxlength: [254, 'Email cannot exceed 254 characters'],
    index: true
  },
  
  password: {
    type: String,
    required: function() {
      return (this.role === 'admin' || this.role === 'faculty') && !this.isPending;
    },
    minlength: [6, 'Password must be at least 6 characters long'],
    select: false
  },
  
  role: {
    type: String,
    enum: ['admin', 'faculty', 'student'],
    required: [true, 'Role is required'],
    index: true
  },

  isSystemAdmin: {
    type: Boolean,
    default: false,
    index: true
  },
  
  isWhitelisted: {
    type: Boolean,
    default: false,
    index: true
  },

  isPending: {
    type: Boolean,
    default: true
  },
  
  profile: {
    fullName: {
      type: String,
      required: function() { 
        return !this.isPending; 
      },
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters long'],
      maxlength: [100, 'Full name cannot exceed 100 characters']
    },
    
    phoneNumber: {
      type: String,
      trim: true,
      match: [/^\+?[\d\s\-()]{10,15}$/, 'Please enter a valid phone number'],
      sparse: true
    },
    
    employeeId: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      index: true
    },
    
    branch: {
      type: String,
      trim: true
    },
    
    semester: {
      type: Number,
      min: [1, 'Semester must be at least 1'],
      max: [8, 'Semester cannot exceed 8']
    }
  },
  
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  
  isVerified: {
    type: Boolean,
    default: false
  },

  lastLogin: {
    type: Date,
    index: true
  },
  
  loginCount: {
    type: Number,
    default: 0,
    min: 0
  },
  
  failedLoginAttempts: {
    type: Number,
    default: 0,
    min: 0
  },
  
  accountLockedUntil: Date,

  faceDescriptor: {
    type: [Number],
    select: false
  },
  
  faceRegistered: {
    type: Boolean,
    default: false
  },

  metadata: {
    registrationIp: String,
    registrationUserAgent: String,
    lastActive: Date,
    registrationCompleted: Date
  }

}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: function(doc, ret) {
      delete ret.password;
      delete ret.faceDescriptor;
      delete ret.__v;
      return ret;
    }
  }
});

// Indexes
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, isPending: 1 });

// Virtuals
userSchema.virtual('accountStatus').get(function() {
  if (!this.isActive) return 'deactivated';
  if (this.accountLockedUntil && this.accountLockedUntil > new Date()) return 'locked';
  if (this.isPending) return 'pending';
  if (!this.isVerified) return 'unverified';
  return 'active';
});

userSchema.virtual('loginEligibility').get(function() {
  return this.isActive && (this.isWhitelisted || this.isSystemAdmin || !this.isPending);
});

// FIXED: Pre-save middleware - ONLY hash if password is modified AND not already hashed
userSchema.pre('save', async function(next) {
  try {
    // Only hash password if it's modified AND doesn't look like a bcrypt hash
    if (this.isModified('password') && this.password && !this.password.startsWith('$2')) {
      console.log('🔐 Hashing plain text password for:', this.email);
      const saltRounds = 12;
      this.password = await bcrypt.hash(this.password, saltRounds);
      console.log('✅ Password hashed successfully');
    }
    
    // Auto-generate employee ID
    if (!this.isPending && (this.role === 'admin' || this.role === 'faculty') && !this.profile.employeeId) {
      const prefix = this.role === 'admin' ? 'ADM' : 'FAC';
      this.profile.employeeId = `${prefix}-${Date.now().toString().slice(-6)}`;
    }
    
    next();
  } catch (error) {
    next(error);
  }
});

// FIXED: SIMPLIFIED Password comparison method
userSchema.methods.comparePassword = async function(candidatePassword) {
  try {
    if (!this.password) {
      console.log('❌ No password set for user:', this.email);
      return false;
    }
    
    if (!candidatePassword || typeof candidatePassword !== 'string') {
      console.log('❌ Invalid candidate password');
      return false;
    }
    
    console.log('🔑 Comparing password for:', this.email);
    console.log('📝 Candidate length:', candidatePassword.length);
    console.log('💾 Stored hash length:', this.password.length);
    console.log('🔍 Stored hash starts with $2:', this.password.startsWith('$2'));
    
    // Use bcrypt.compare directly
    const isMatch = await bcrypt.compare(candidatePassword, this.password);
    
    console.log('✅ Password match result:', isMatch);
    
    // Update login stats
    if (isMatch) {
      this.failedLoginAttempts = 0;
      this.accountLockedUntil = null;
      this.lastLogin = new Date();
      this.loginCount += 1;
      console.log(`✅ Login successful. Count: ${this.loginCount}`);
    } else {
      this.failedLoginAttempts += 1;
      console.log(`❌ Login failed. Attempts: ${this.failedLoginAttempts}`);
    }
    
    await this.save();
    return isMatch;
    
  } catch (error) {
    console.error('❌ Password comparison error:', error);
    return false;
  }
};

userSchema.methods.canLogin = function() {
  return this.isActive && (this.isWhitelisted || this.isSystemAdmin || !this.isPending);
};

module.exports = mongoose.model('User', userSchema);