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
    required: function () {
      // Only require password for faculty and admin who are not pending
      return (this.role === 'admin' || this.role === 'faculty') && !this.isPending;
    },
    validate: {
      validator: function (password) {
        // Only validate password strength for faculty/admin
        if (this.role === 'student') return true;
        return password && password.length >= 6;
      },
      message: 'Password must be at least 6 characters long for faculty and admin'
    },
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
      required: function () {
        return !this.isPending;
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
      required: function () {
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
      required: function () {
        return (this.role === 'admin' || this.role === 'faculty') && !this.isPending;
      }
    },

    branch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: function () {
        return this.role === 'student' && !this.isPending;
      }
    },

    semester: {
      type: Number,
      min: [1, 'Semester must be at least 1'],
      max: [8, 'Semester cannot exceed 8'],
      required: function () {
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
      required: function () {
        // Make department required for faculty and admin, optional for students
        return (this.role === 'faculty' || this.role === 'admin') && !this.isPending;
      },
      default: function () {
        // Set default department based on role
        if (this.role === 'admin') return 'Administration';
        if (this.role === 'faculty') return 'Computer Science';
        if (this.role === 'student') return 'General';
        return 'General';
      }
    },

    designation: {
      type: String,
      trim: true,
      default: function () {
        // Set default designation based on role
        if (this.role === 'admin') return 'System Administrator';
        if (this.role === 'faculty') return 'Professor';
        return null;
      }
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
      required: function () {
        return this.role === 'student' && !this.isPending;
      },
      default: function () {
        // Calculate year from semester for students
        if (this.role === 'student' && this.profile?.semester) {
          return Math.ceil(this.profile.semester / 2);
        }
        return 1;
      }
    },
    section: {
      type: String,
      default: 'A'
    },
    batch: {
      type: String,
      default: function () {
        return new Date().getFullYear().toString();
      }
    }
  },

  assignedSubjects: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject'
  }],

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
  faceData: {
    isRegistered: {
      type: Boolean,
      default: false
    },
    registeredAt: Date,
    faceId: String,
    descriptor: {
      type: [Number],
      select: false
    },
    lastUpdated: Date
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

  // Login tracking
  lastLogin: {
    type: Date,
    index: true
  },
  lastLogout: Date,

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

  temporaryPassword: {
    type: String,
    select: false
  },

  resetPasswordToken: String,
  resetPasswordExpires: Date,

  // Email verification
  emailVerificationToken: {
    type: String,
    select: false
  },
  emailVerificationExpires: {
    type: Date,
    select: false
  },
  isEmailVerified: {
    type: Boolean,
    default: false
  },

  // Password reset (new secure tokens)
  passwordResetToken: {
    type: String,
    select: false
  },
  passwordResetExpires: {
    type: Date,
    select: false
  },

  metadata: {
    registrationIp: String,
    registrationUserAgent: String,
    lastActive: Date,
    registrationCompleted: Date,
    lastPasswordChange: Date,
    passwordHistory: [String],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },

  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedAt: Date,
  rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  rejectedAt: Date,
  rejectionReason: String,
  lockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  lockedAt: Date,
  lockReason: String,
  deactivatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  deactivatedAt: Date,
  reactivatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reactivatedAt: Date,
  isRejected: {
    type: Boolean,
    default: false
  }

}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: function (doc, ret) {
      ret.id = ret._id;

      // Remove sensitive fields
      const fieldsToDelete = [
        'password',
        'temporaryPassword',
        'resetPasswordToken',
        'resetPasswordExpires',
        'emailVerificationToken',
        'emailVerificationExpires',
        'passwordResetToken',
        'passwordResetExpires',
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
userSchema.index({ isWhitelisted: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ faceRegistered: 1 });
userSchema.index({ createdAt: 1 });
userSchema.index({ 'metadata.lastActive': 1 });

// Virtuals
userSchema.virtual('accountStatus').get(function () {
  if (!this.isActive) return 'deactivated';
  if (this.accountLockedUntil && this.accountLockedUntil > new Date()) return 'locked';
  if (this.isPending) return 'pending';
  if (!this.isVerified) return 'unverified';
  return 'active';
});

userSchema.virtual('loginEligibility').get(function () {
  return this.isActive &&
    !this.isPending &&
    (this.isWhitelisted || this.isSystemAdmin || this.role === 'student') &&
    (!this.accountLockedUntil || this.accountLockedUntil <= new Date());
});

userSchema.virtual('displayName').get(function () {
  if (this.profile?.fullName) return this.profile.fullName;
  if (this.role === 'student' && this.profile?.rollNumber) return `Student ${this.profile.rollNumber}`;
  if ((this.role === 'faculty' || this.role === 'admin') && this.profile?.employeeId) return `Staff ${this.profile.employeeId}`;
  return this.email.split('@')[0];
});

userSchema.virtual('requiresPassword').get(function () {
  return (this.role === 'admin' || this.role === 'faculty') && !this.isPending;
});

userSchema.virtual('requiresFaceRegistration').get(function () {
  return this.role === 'student' && !this.faceRegistered;
});

userSchema.pre('save', async function (next) {
  try {
    console.log(`🔄 Pre-save for ${this.email} (role: ${this.role}, pending: ${this.isPending})`);

    // Synchronize face recognition fields
    if (this.faceData) {
      if (this.faceData.isRegistered) {
        this.faceRegistered = true;
        if (this.faceData.registeredAt) {
          this.faceRegistrationDate = this.faceData.registeredAt;
        }
      }
      if (this.faceData.descriptor && this.faceData.descriptor.length > 0) {
        this.faceDescriptor = this.faceData.descriptor;
      }
    }

    if (this.faceRegistered) {
      this.faceData = this.faceData || {};
      this.faceData.isRegistered = true;
      if (this.faceRegistrationDate) {
        this.faceData.registeredAt = this.faceRegistrationDate;
      }
      if (this.faceDescriptor && this.faceDescriptor.length > 0) {
        this.faceData.descriptor = this.faceDescriptor;
      }
    }

    // Enhanced Password Handling Logic
    if (this.isModified('password')) {
      console.log('🔐 Password field modified');

      // Faculty/Admin Password Handling
      if (!this.isPending && (this.role === 'admin' || this.role === 'faculty')) {
        if (this.password) {
          // Check if password is already hashed
          if (!this.password.startsWith('$2a$') && !this.password.startsWith('$2b$')) {
            console.log('🔐 Hashing plain text password for faculty/admin:', this.email);
            const saltRounds = 12;
            this.password = await bcrypt.hash(this.password, saltRounds);

            // Update password history
            if (!this.metadata) this.metadata = {};
            if (!this.metadata.passwordHistory) {
              this.metadata.passwordHistory = [];
            }

            this.metadata.passwordHistory.unshift(this.password);
            if (this.metadata.passwordHistory.length > 5) {
              this.metadata.passwordHistory = this.metadata.passwordHistory.slice(0, 5);
            }

            this.metadata.lastPasswordChange = new Date();
            console.log('✅ Password hashed successfully for faculty/admin');
          } else {
            console.log('🔐 Password already hashed for faculty/admin');
          }
        } else {
          console.log('⚠️ No password provided for faculty/admin');
        }
      }

      // Student Password Handling - REMOVED to allow password login
      // if (this.role === 'student' && this.password) {
      //   console.log('🎓 Clearing password for student:', this.email);
      //   this.password = undefined;
      // }
    }

    // Auto-generate IDs for non-pending users
    if (!this.isPending) {
      // Generate Employee ID for Faculty/Admin
      if ((this.role === 'admin' || this.role === 'faculty') && !this.profile.employeeId) {
        const prefix = this.role === 'admin' ? 'ADM' : 'FAC';
        this.profile.employeeId = `${prefix}${Date.now().toString().slice(-6)}`;
        console.log('🎫 Generated employee ID:', this.profile.employeeId);
      }

      // Generate Roll Number for Students
      if (this.role === 'student' && !this.profile.rollNumber) {
        const deptCode = this.profile.department ?
          this.profile.department.substring(0, 2).toUpperCase() : 'ST';
        this.profile.rollNumber = `${deptCode}${Date.now().toString().slice(-6)}`;
        console.log('🎫 Generated roll number:', this.profile.rollNumber);
      }
    }

    // Ensure profile.department has a default value
    if (!this.profile.department) {
      if (this.role === 'admin') {
        this.profile.department = 'Administration';
      } else if (this.role === 'faculty') {
        this.profile.department = 'Computer Science';
      } else if (this.role === 'student') {
        this.profile.department = 'General';
      }
    }

    // Ensure profile.designation has a default value for faculty/admin
    if ((this.role === 'admin' || this.role === 'faculty') && !this.profile.designation) {
      this.profile.designation = this.role === 'admin' ? 'System Administrator' : 'Professor';
    }

    // Update metadata for completed registration
    if (this.isModified('isPending') && !this.isPending && !this.metadata?.registrationCompleted) {
      if (!this.metadata) this.metadata = {};
      this.metadata.registrationCompleted = new Date();
      console.log('✅ Registration marked as completed');
    }

    // Update face registration date
    if (this.isModified('faceRegistered') && this.faceRegistered) {
      this.faceRegistrationDate = new Date();
      this.faceRegistrationCount = (this.faceRegistrationCount || 0) + 1;
      console.log('📸 Face registration updated, count:', this.faceRegistrationCount);
    }

    // Ensure required fields are set for non-pending users
    if (!this.isPending) {
      if (!this.profile.fullName) {
        console.log('⚠️ Setting default full name from email');
        this.profile.fullName = this.email.split('@')[0];
      }
    }

    console.log('✅ Pre-save completed successfully');
    next();
  } catch (error) {
    console.error('❌ Pre-save error:', error);
    next(error);
  }
});

// Post-save middleware for logging
userSchema.post('save', function (doc) {
  console.log(`✅ User saved: ${doc.email} (${doc.role})`);
});

// Password comparison method with enhanced logging and security
userSchema.methods.comparePassword = async function (candidatePassword) {
  try {
    console.log(`🔑 Password comparison for: ${this.email} (role: ${this.role})`);

    // For students, check if they have a password set
    if (this.role === 'student') {
      if (!this.password) {
        console.log('❌ Student has no password set - assuming face recognition only');
        return false;
      }
      console.log('🎓 Student has password, proceeding with comparison');
    }

    // Check if user has a password
    if (!this.password) {
      console.log('❌ No password set for user');
      return false;
    }

    // Validate candidate password
    if (!candidatePassword || typeof candidatePassword !== 'string') {
      console.log('❌ Invalid candidate password format');
      return false;
    }

    // Check account lock status
    if (this.accountLockedUntil && this.accountLockedUntil > new Date()) {
      console.log('🔒 Account is locked until:', this.accountLockedUntil);
      return false;
    }

    console.log('🔐 Comparing passwords...');
    const isMatch = await bcrypt.compare(candidatePassword, this.password);

    // Update login stats based on result
    if (isMatch) {
      console.log('✅ Password match successful');
      this.failedLoginAttempts = 0;
      this.accountLockedUntil = null;
      this.lastLogin = new Date();
      this.loginCount += 1;

      if (!this.metadata) this.metadata = {};
      this.metadata.lastActive = new Date();

      console.log(`✅ Login successful. Total logins: ${this.loginCount}`);
    } else {
      this.failedLoginAttempts += 1;
      console.log(`❌ Password mismatch. Failed attempts: ${this.failedLoginAttempts}`);

      // Lock account after 5 failed attempts for 30 minutes
      if (this.failedLoginAttempts >= 5) {
        this.accountLockedUntil = new Date(Date.now() + 30 * 60 * 1000);
        console.log('🔒 Account locked until:', this.accountLockedUntil);
      }
    }

    // Save the updated document
    await this.save({ validateBeforeSave: false });
    return isMatch;

  } catch (error) {
    console.error('❌ Password comparison error:', error);
    return false;
  }
};

// Enhanced instance methods
userSchema.methods.canLogin = function () {
  const now = new Date();
  const eligible = this.isActive &&
    !this.isPending &&
    (this.isWhitelisted || this.isSystemAdmin || this.role === 'student') &&
    (!this.accountLockedUntil || this.accountLockedUntil <= now);

  console.log(`🔐 Login eligibility for ${this.email}: ${eligible}`);
  return eligible;
};

userSchema.methods.lockAccount = function (minutes = 30) {
  console.log(`🔒 Locking account for ${this.email} for ${minutes} minutes`);
  this.accountLockedUntil = new Date(Date.now() + minutes * 60 * 1000);
  return this.save({ validateBeforeSave: false });
};

userSchema.methods.unlockAccount = function () {
  console.log(`🔓 Unlocking account for ${this.email}`);
  this.accountLockedUntil = null;
  this.failedLoginAttempts = 0;
  return this.save({ validateBeforeSave: false });
};

userSchema.methods.generateTempPassword = async function () {
  const tempPassword = Math.random().toString(36).slice(-8) + 'A1!';
  this.temporaryPassword = await bcrypt.hash(tempPassword, 12);
  console.log(`🔑 Generated temporary password for ${this.email}`);
  return tempPassword;
};

userSchema.methods.verifyTempPassword = async function (candidatePassword) {
  if (!this.temporaryPassword) {
    console.log('❌ No temporary password set');
    return false;
  }
  return await bcrypt.compare(candidatePassword, this.temporaryPassword);
};

// Face recognition methods
userSchema.methods.registerFace = function (descriptor) {
  console.log(`📸 Registering face for ${this.email}`);
  this.faceDescriptor = descriptor;
  this.faceRegistered = true;
  this.faceRegistrationDate = new Date();
  this.faceRegistrationCount += 1;
  return this.save({ validateBeforeSave: false });
};

userSchema.methods.clearFaceData = function () {
  console.log(`🗑️ Clearing face data for ${this.email}`);
  this.faceDescriptor = undefined;
  this.faceRegistered = false;
  this.faceRegistrationCount = 0;
  return this.save({ validateBeforeSave: false });
};

userSchema.methods.getLoginMethod = function () {
  if (this.role === 'student') {
    return this.faceRegistered ? 'face' : 'pending_face_registration';
  } else {
    return 'password';
  }
};

// Static methods
userSchema.statics.findByEmail = function (email) {
  return this.findOne({ email: email.toLowerCase().trim() });
};

userSchema.statics.findActiveFaculty = function () {
  return this.find({
    role: 'faculty',
    isActive: true,
    isPending: false
  }).select('profile.fullName email profile.employeeId profile.department profile.designation');
};

userSchema.statics.findStudentsByBranch = function (branchId, year = null, semester = null) {
  const filter = {
    role: 'student',
    isActive: true,
    isPending: false,
    'profile.branch': branchId
  };

  if (year) filter['academicInfo.year'] = year;
  if (semester) filter['profile.semester'] = semester;

  return this.find(filter)
    .select('profile.fullName email profile.rollNumber profile.branch profile.semester academicInfo.year academicInfo.section faceRegistered')
    .sort({ 'profile.rollNumber': 1 });
};

userSchema.statics.findWhitelistedUsers = function () {
  return this.find({ isWhitelisted: true, isPending: false })
    .select('email role profile.fullName profile.employeeId profile.rollNumber isActive');
};

userSchema.statics.findPendingRegistrations = function () {
  return this.find({ isPending: true })
    .select('email role profile.fullName createdAt metadata.registrationIp');
};

userSchema.statics.findByRole = function (role, includePending = false) {
  const filter = { role };
  if (!includePending) filter.isPending = false;
  return this.find(filter);
};

// Query helpers
userSchema.query.active = function () {
  return this.where({ isActive: true });
};

userSchema.query.pending = function () {
  return this.where({ isPending: true });
};

userSchema.query.byRole = function (role) {
  return this.where({ role: role });
};

userSchema.query.notLocked = function () {
  return this.where({
    $or: [
      { accountLockedUntil: { $exists: false } },
      { accountLockedUntil: null },
      { accountLockedUntil: { $lte: new Date() } }
    ]
  });
};

userSchema.query.whitelisted = function () {
  return this.where({ isWhitelisted: true });
};

userSchema.query.withFaceRegistration = function () {
  return this.where({ faceRegistered: true });
};

// Middleware to handle student password cleanup on role change
// Middleware to handle student password cleanup on role change - REMOVED
// userSchema.pre('save', function (next) {
//   if (this.isModified('role') && this.role === 'student' && this.password) {
//     console.log('🎓 Role changed to student, clearing password');
//     this.password = undefined;
//   }
//   next();
// });

module.exports = mongoose.model('User', userSchema);