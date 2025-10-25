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
        return !this.isPending && (this.role === 'admin' || this.role === 'faculty');
      },
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters long'],
      maxlength: [100, 'Full name cannot exceed 100 characters']
    },
    
    rollNumber: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      index: true,
      required: function() {
        return this.role === 'student' && !this.isPending;
      }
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
      index: true,
      required: function() {
        return (this.role === 'admin' || this.role === 'faculty') && !this.isPending;
      }
    },
    
    branch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: function() {
        return this.role === 'student' && !this.isPending;
      }
    },
    
    semester: {
      type: Number,
      min: [1, 'Semester must be at least 1'],
      max: [8, 'Semester cannot exceed 8'],
      required: function() {
        return this.role === 'student' && !this.isPending;
      }
    },
    
    dateOfBirth: Date,
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      trim: true
    },
    address: {
      street: String,
      city: String,
      state: String,
      pincode: String
    },
    
    department: {
      type: String,
      trim: true,
      required: function() {
        return this.role === 'faculty' && !this.isPending;
      }
    },
    
    designation: {
      type: String,
      trim: true,
      default: 'Professor'
    },
    
    qualification: {
      type: String,
      trim: true
    }
  },
  
  academicInfo: {
    year: {
      type: Number,
      min: 1,
      max: 4,
      required: function() {
        return this.role === 'student' && !this.isPending;
      }
    },
    section: String,
    batch: String
  },
  
  assignedSubjects: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject'
  }],
  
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

  temporaryPassword: {
    type: String,
    select: false
  },

  resetPasswordToken: String,
  resetPasswordExpires: Date,

  metadata: {
    registrationIp: String,
    registrationUserAgent: String,
    lastActive: Date,
    registrationCompleted: Date,
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }

}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: function(doc, ret) {
      // ✅ FIXED: Proper delete syntax using bracket notation
      ret.id = ret._id;
      
      // Remove sensitive fields
      const fieldsToDelete = [
        'password', 
        'temporaryPassword', 
        'resetPasswordToken', 
        'resetPasswordExpires', 
        'faceDescriptor', 
        '_id', 
        '__v'
      ];
      
      fieldsToDelete.forEach(field => {
        delete ret[field];
      });
      
      return ret;
    }
  }
});

// Indexes
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ 'profile.employeeId': 1 }, { sparse: true });
userSchema.index({ 'profile.rollNumber': 1 }, { sparse: true });
userSchema.index({ 'profile.branch': 1, 'academicInfo.year': 1, 'profile.semester': 1 });
userSchema.index({ isPending: 1, isWhitelisted: 1 });

// Virtuals
userSchema.virtual('accountStatus').get(function() {
  if (!this.isActive) return 'deactivated';
  if (this.accountLockedUntil && this.accountLockedUntil > new Date()) return 'locked';
  if (this.isPending) return 'pending';
  if (!this.isVerified) return 'unverified';
  return 'active';
});

userSchema.virtual('loginEligibility').get(function() {
  return this.isActive && 
         !this.isPending && 
         (this.isWhitelisted || this.isSystemAdmin || this.role === 'student') &&
         (!this.accountLockedUntil || this.accountLockedUntil <= new Date());
});

userSchema.virtual('displayName').get(function() {
  if (this.profile?.fullName) return this.profile.fullName;
  if (this.role === 'student' && this.profile?.rollNumber) return `Student ${this.profile.rollNumber}`;
  return this.email.split('@')[0];
});

// Pre-save middleware
userSchema.pre('save', async function(next) {
  try {
    // Only hash password if it's modified AND doesn't look like a bcrypt hash
    if (this.isModified('password') && this.password && !this.password.startsWith('$2a$') && !this.password.startsWith('$2b$')) {
      console.log('🔐 Hashing plain text password for:', this.email);
      const saltRounds = 12;
      this.password = await bcrypt.hash(this.password, saltRounds);
      console.log('✅ Password hashed successfully');
    }
    
    // Auto-generate employee ID for faculty/admin
    if (!this.isPending && (this.role === 'admin' || this.role === 'faculty') && !this.profile.employeeId) {
      const prefix = this.role === 'admin' ? 'ADM' : 'FAC';
      this.profile.employeeId = `${prefix}${Date.now().toString().slice(-6)}`;
      console.log('🎫 Generated employee ID:', this.profile.employeeId);
    }
    
    // Auto-generate roll number for students
    if (!this.isPending && this.role === 'student' && !this.profile.rollNumber) {
      this.profile.rollNumber = `STU${Date.now().toString().slice(-6)}`;
      console.log('🎫 Generated roll number:', this.profile.rollNumber);
    }
    
    // Update metadata
    if (this.isModified('isPending') && !this.isPending && !this.metadata.registrationCompleted) {
      this.metadata.registrationCompleted = new Date();
    }
    
    next();
  } catch (error) {
    console.error('❌ Pre-save error:', error);
    next(error);
  }
});

// Password comparison method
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
    
    const isMatch = await bcrypt.compare(candidatePassword, this.password);
    
    console.log('✅ Password match result:', isMatch);
    
    // Update login stats
    if (isMatch) {
      this.failedLoginAttempts = 0;
      this.accountLockedUntil = null;
      this.lastLogin = new Date();
      this.loginCount += 1;
      this.metadata.lastActive = new Date();
      console.log(`✅ Login successful. Count: ${this.loginCount}`);
    } else {
      this.failedLoginAttempts += 1;
      console.log(`❌ Login failed. Attempts: ${this.failedLoginAttempts}`);
      
      // Lock account after 5 failed attempts for 30 minutes
      if (this.failedLoginAttempts >= 5) {
        this.accountLockedUntil = new Date(Date.now() + 30 * 60 * 1000);
        console.log('🔒 Account locked until:', this.accountLockedUntil);
      }
    }
    
    await this.save();
    return isMatch;
    
  } catch (error) {
    console.error('❌ Password comparison error:', error);
    return false;
  }
};

// Instance methods
userSchema.methods.canLogin = function() {
  const now = new Date();
  return this.isActive && 
         !this.isPending && 
         (this.isWhitelisted || this.isSystemAdmin || this.role === 'student') &&
         (!this.accountLockedUntil || this.accountLockedUntil <= now);
};

userSchema.methods.lockAccount = function(minutes = 30) {
  this.accountLockedUntil = new Date(Date.now() + minutes * 60 * 1000);
  return this.save();
};

userSchema.methods.unlockAccount = function() {
  this.accountLockedUntil = null;
  this.failedLoginAttempts = 0;
  return this.save();
};

userSchema.methods.generateTempPassword = async function() {
  const tempPassword = Math.random().toString(36).slice(-8);
  this.temporaryPassword = await bcrypt.hash(tempPassword, 12);
  return tempPassword;
};

userSchema.methods.verifyTempPassword = async function(candidatePassword) {
  if (!this.temporaryPassword) return false;
  return await bcrypt.compare(candidatePassword, this.temporaryPassword);
};

// Static methods
userSchema.statics.findByEmail = function(email) {
  return this.findOne({ email: email.toLowerCase() });
};

userSchema.statics.findActiveFaculty = function() {
  return this.find({ 
    role: 'faculty', 
    isActive: true, 
    isPending: false 
  }).select('profile.fullName email profile.employeeId profile.department');
};

userSchema.statics.findStudentsByBranch = function(branchId, year = null, semester = null) {
  const filter = { 
    role: 'student', 
    isActive: true, 
    isPending: false,
    'profile.branch': branchId 
  };
  
  if (year) filter['academicInfo.year'] = year;
  if (semester) filter['profile.semester'] = semester;
  
  return this.find(filter)
    .select('profile.fullName email profile.rollNumber profile.branch profile.semester academicInfo.year')
    .sort({ 'profile.rollNumber': 1 });
};

// Query helpers
userSchema.query.active = function() {
  return this.where({ isActive: true });
};

userSchema.query.pending = function() {
  return this.where({ isPending: true });
};

userSchema.query.byRole = function(role) {
  return this.where({ role: role });
};

userSchema.query.notLocked = function() {
  return this.where({
    $or: [
      { accountLockedUntil: { $exists: false } },
      { accountLockedUntil: null },
      { accountLockedUntil: { $lte: new Date() } }
    ]
  });
};

module.exports = mongoose.model('User', userSchema);