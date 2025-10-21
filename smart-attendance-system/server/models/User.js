const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  // Enhanced authentication fields with better validation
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
      // Password required only for active non-pending users
      return (this.role === 'admin' || this.role === 'faculty') && !this.isPending;
    },
    minlength: [6, 'Password must be at least 6 characters long'],
    select: false
  },
  
  role: {
    type: String,
    enum: {
      values: ['admin', 'faculty', 'student'],
      message: 'Role must be admin, faculty, or student'
    },
    required: [true, 'Role is required'],
    index: true
  },

  // ===== SYSTEM ADMIN & WHITELISTING FIELDS =====
  isSystemAdmin: {
    type: Boolean,
    default: false,
    index: true
  },
  
  // Track who created the user (for admin-created users)
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  // Track if user was created by admin (whitelisted)
  isWhitelisted: {
    type: Boolean,
    default: false,
    index: true
  },

  // ===== PENDING USERS SYSTEM =====
  isPending: {
    type: Boolean,
    default: true
  },
  invitedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  invitationToken: {
    type: String,
    select: false
  },
  invitationExpires: Date,
  // ===== END PENDING USERS SYSTEM =====
  
  // Enhanced profile information with comprehensive validation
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
    
    dateOfBirth: {
      type: Date,
      validate: {
        validator: function(dob) {
          if (!dob) return true;
          const age = Math.floor((new Date() - dob) / (365.25 * 24 * 60 * 60 * 1000));
          return age >= 16 && age <= 100;
        },
        message: 'Age must be between 16 and 100 years'
      }
    },
    
    // Student-specific fields
    rollNumber: {
      type: String,
      required: function() { 
        return this.role === 'student' && !this.isPending; 
      },
      trim: true,
      uppercase: true,
      sparse: true,
      index: true
    },
    
    // Faculty/Admin fields
    employeeId: {
      type: String,
      required: function() { 
        return (this.role === 'faculty' || this.role === 'admin') && !this.isPending; 
      },
      trim: true,
      uppercase: true,
      sparse: true,
      index: true
    },
    
    department: {
      type: String,
      trim: true,
      maxlength: [100, 'Department name cannot exceed 100 characters']
    },
    
    // Academic information
    branch: {
      type: String,
      trim: true,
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
    
    year: {
      type: Number,
      min: [1, 'Year must be at least 1'],
      max: [4, 'Year cannot exceed 4']
    }
  },
  
  // Enhanced system and security fields
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  isVerified: {
    type: Boolean,
    default: false
  },

  // Enhanced login tracking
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

  // Face recognition fields
  faceDescriptor: {
    type: [Number],
    select: false
  },
  faceRegistered: {
    type: Boolean,
    default: false
  },
  faceRegistrationDate: Date,
  faceRegistrationCount: {
    type: Number,
    default: 0
  },

  // Metadata fields
  metadata: {
    registrationIp: String,
    registrationUserAgent: String,
    lastActive: Date,
    registrationCompleted: Date
  },

  // Logout tracking
  lastLogout: Date
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: function(doc, ret) {
      // Remove sensitive fields
      delete ret.password;
      delete ret.invitationToken;
      delete ret.faceDescriptor;
      delete ret.__v;
      return ret;
    }
  }
});

// ===== ENHANCED INDEXES =====
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ isPending: 1 });
userSchema.index({ role: 1, isPending: 1 });
userSchema.index({ isSystemAdmin: 1 });
userSchema.index({ isWhitelisted: 1 });

// ===== ENHANCED VIRTUAL PROPERTIES =====
userSchema.virtual('displayName').get(function() {
  return this.profile?.fullName || this.email || 'Unknown User';
});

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

// ===== ENHANCED PRE-SAVE MIDDLEWARE =====
userSchema.pre('save', async function(next) {
  try {
    // Set default metadata for new users
    if (this.isNew) {
      this.metadata = this.metadata || {};
      this.metadata.registrationIp = this.metadata.registrationIp || 'unknown';
      this.metadata.registrationUserAgent = this.metadata.registrationUserAgent || 'unknown';
      
      // Generate invitation token for pending users (unless whitelisted)
      if (this.isPending && !this.isWhitelisted) {
        const crypto = require('crypto');
        this.invitationToken = crypto.randomBytes(32).toString('hex');
        this.invitationExpires = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days
      }
      
      // System admins are automatically whitelisted and active
      if (this.isSystemAdmin) {
        this.isWhitelisted = true;
        this.isPending = false;
      }
    }
    
    // Hash password if modified and exists
    if (this.isModified('password') && this.password) {
      const saltRounds = 12;
      this.password = await bcrypt.hash(this.password, saltRounds);
    }
    
    // Auto-generate employee ID for admin/faculty when they become active
    if (!this.isPending && (this.role === 'admin' || this.role === 'faculty') && !this.profile.employeeId) {
      const prefix = this.role === 'admin' ? 'ADM' : 'FAC';
      this.profile.employeeId = `${prefix}-${Date.now().toString().slice(-6)}`;
    }
    
    next();
  } catch (error) {
    next(error);
  }
});

userSchema.pre('validate', function(next) {
  // Skip validation for pending users except email and role
  if (this.isPending && !this.isWhitelisted) {
    if (!this.email) {
      this.invalidate('email', 'Email is required');
    }
    if (!this.role) {
      this.invalidate('role', 'Role is required');
    }
    return next();
  }

  // Full validation for non-pending or whitelisted users
  if (this.role === 'student') {
    if (!this.profile.rollNumber) {
      this.invalidate('profile.rollNumber', 'Roll number is required for students');
    }
    if (!this.profile.branch) {
      this.invalidate('profile.branch', 'Branch is required for students');
    }
    if (!this.profile.semester) {
      this.invalidate('profile.semester', 'Semester is required for students');
    }
  }
  
  if ((this.role === 'faculty' || this.role === 'admin') && !this.profile.employeeId) {
    this.invalidate('profile.employeeId', 'Employee ID is required');
  }

  if (!this.profile.fullName) {
    this.invalidate('profile.fullName', 'Full name is required');
  }

  next();
});

// ===== FIXED PASSWORD COMPARISON METHOD =====
userSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) {
    console.log('❌ No password set for user:', this.email);
    return false;
  }
  
  // FIXED: Check if candidatePassword is provided and is a string
  if (!candidatePassword || typeof candidatePassword !== 'string') {
    console.log('❌ Invalid candidate password:', {
      email: this.email,
      candidateType: typeof candidatePassword,
      candidateLength: candidatePassword?.length
    });
    return false;
  }
  
  try {
    console.log('🔑 Starting password comparison for:', this.email);
    console.log('📝 Password details:', {
      candidateLength: candidatePassword.length,
      storedHashLength: this.password.length,
      isBcryptHash: this.password.startsWith('$2')
    });
    
    // FIXED: Use bcrypt.compare with the exact candidate password (no trimming)
    const isMatch = await bcrypt.compare(candidatePassword, this.password);
    
    console.log('✅ Password comparison result:', {
      email: this.email,
      isMatch: isMatch,
      candidateLength: candidatePassword.length,
      storedHashLength: this.password.length
    });
    
    // Update login statistics
    if (!isMatch) {
      this.failedLoginAttempts += 1;
      if (this.failedLoginAttempts >= 5) {
        this.accountLockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
        console.log(`🔒 Account locked for ${this.email} due to too many failed attempts`);
      }
      console.log(`❌ Password mismatch for ${this.email}. Failed attempts: ${this.failedLoginAttempts}`);
    } else {
      // Reset failed attempts and update login stats on successful login
      this.failedLoginAttempts = 0;
      this.accountLockedUntil = null;
      this.lastLogin = new Date();
      this.loginCount += 1;
      console.log(`✅ Password match for ${this.email}. Login count: ${this.loginCount}`);
    }
    
    // Save the user document to persist the login stats
    await this.save();
    return isMatch;
    
  } catch (error) {
    console.error('❌ Password comparison error in comparePassword method:', error);
    return false;
  }
};

userSchema.methods.canLogin = function() {
  return this.isActive && (this.isWhitelisted || this.isSystemAdmin || !this.isPending);
};

userSchema.methods.completeRegistration = async function(registrationData) {
  this.isPending = false;
  this.profile.fullName = registrationData.fullName;
  
  if (this.role === 'student') {
    this.profile.rollNumber = registrationData.rollNumber;
    this.profile.branch = registrationData.branch;
    this.profile.semester = registrationData.semester;
    this.profile.year = Math.ceil(registrationData.semester / 2);
  }
  
  if (registrationData.password) {
    this.password = registrationData.password;
  }
  
  if (registrationData.phoneNumber) {
    this.profile.phoneNumber = registrationData.phoneNumber;
  }
  
  this.invitationToken = undefined;
  this.invitationExpires = undefined;
  
  return this.save();
};

userSchema.methods.isInvitationValid = function() {
  return this.isPending && 
         !this.isWhitelisted &&
         this.invitationExpires && 
         this.invitationExpires > Date.now();
};

userSchema.methods.whitelistUser = function(whitelistedBy) {
  this.isWhitelisted = true;
  this.isPending = false;
  this.createdBy = whitelistedBy;
  this.invitationToken = undefined;
  this.invitationExpires = undefined;
  return this.save();
};

userSchema.methods.getSecurityReport = function() {
  return {
    email: this.email,
    role: this.role,
    isSystemAdmin: this.isSystemAdmin,
    isWhitelisted: this.isWhitelisted,
    isActive: this.isActive,
    isPending: this.isPending,
    isVerified: this.isVerified,
    lastLogin: this.lastLogin,
    loginCount: this.loginCount,
    failedLoginAttempts: this.failedLoginAttempts,
    accountLocked: !!(this.accountLockedUntil && this.accountLockedUntil > new Date()),
    canLogin: this.canLogin()
  };
};

// ===== ENHANCED STATIC METHODS =====
userSchema.statics.findByEmail = function(email) {
  return this.findOne({ email: email.toLowerCase().trim() });
};

userSchema.statics.findPendingUsers = function() {
  return this.find({ isPending: true, isWhitelisted: false });
};

userSchema.statics.findActiveUsers = function() {
  return this.find({ isActive: true, $or: [{ isPending: false }, { isWhitelisted: true }] });
};

userSchema.statics.findWhitelistedUsers = function() {
  return this.find({ isWhitelisted: true });
};

userSchema.statics.findSystemAdmins = function() {
  return this.find({ isSystemAdmin: true });
};

userSchema.statics.createPendingUser = async function(userData) {
  const existingUser = await this.findOne({ email: userData.email.toLowerCase().trim() });
  if (existingUser) {
    throw new Error('User with this email already exists');
  }

  return this.create({
    email: userData.email.toLowerCase().trim(),
    role: userData.role,
    isPending: true,
    isWhitelisted: userData.isWhitelisted || false,
    createdBy: userData.createdBy,
    invitedBy: userData.invitedBy,
    profile: {
      fullName: userData.fullName || 'Pending User'
    }
  });
};

userSchema.statics.createWhitelistedUser = async function(userData) {
  return this.createPendingUser({
    ...userData,
    isWhitelisted: true,
    isPending: false
  });
};

// ===== QUERY HELPERS =====
userSchema.query.pending = function() {
  return this.where({ isPending: true, isWhitelisted: false });
};

userSchema.query.active = function() {
  return this.where({ isActive: true }).where({ $or: [{ isPending: false }, { isWhitelisted: true }] });
};

userSchema.query.byRole = function(role) {
  return this.where({ role: role });
};

userSchema.query.whitelisted = function() {
  return this.where({ isWhitelisted: true });
};

userSchema.query.systemAdmins = function() {
  return this.where({ isSystemAdmin: true });
};

userSchema.query.eligibleForLogin = function() {
  return this.where({ isActive: true }).where({ $or: [{ isWhitelisted: true }, { isSystemAdmin: true }, { isPending: false }] });
};

module.exports = mongoose.model('User', userSchema);