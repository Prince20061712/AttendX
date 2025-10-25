const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  code: {
    type: String,
    required: true,
    uppercase: true,
    trim: true,
    maxlength: 20
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500
  },
  year: {
    type: Number,
    required: true,
    min: 1,
    max: 4
  },
  semester: {
    type: mongoose.Schema.Types.ObjectId, // ✅ CHANGED to ObjectId for consistency
    ref: 'Semester',
    required: true
  },
  branch: {
    type: mongoose.Schema.Types.ObjectId, // ✅ CHANGED to ObjectId for consistency
    ref: 'Branch',
    required: true
  },
  credits: {
    type: Number,
    required: true,
    min: 1,
    max: 10,
    default: 3
  },
  // ✅ IMPROVED: Faculty assignment with additional info
  faculties: [{
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    assignedAt: {
      type: Date,
      default: Date.now
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  // ✅ ADDED: Course type and category
  type: {
    type: String,
    enum: ['core', 'elective', 'lab', 'project', 'seminar'],
    default: 'core'
  },
  category: {
    type: String,
    enum: ['theory', 'practical', 'both'],
    default: 'theory'
  },
  // ✅ ADDED: Teaching hours and schedule
  theoryHours: {
    type: Number,
    default: 0,
    min: 0
  },
  practicalHours: {
    type: Number,
    default: 0,
    min: 0
  },
  totalHours: {
    type: Number,
    default: function() {
      return this.theoryHours + this.practicalHours;
    }
  },
  // ✅ ADDED: Academic session
  academicYear: {
    type: String, // e.g., "2024-2025"
    required: true
  },
  // ✅ ADDED: Syllabus and resources
  syllabus: {
    type: String,
    trim: true
  },
  referenceBooks: [{
    title: String,
    author: String,
    publisher: String,
    edition: String
  }],
  // Status management
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // ✅ ADDED: For tracking modifications
  lastModified: {
    type: Date,
    default: Date.now
  },
  modifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: { 
    virtuals: true,
    transform: function(doc, ret) {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  }
});

// ✅ IMPROVED: Compound indexes for better query performance
subjectSchema.index({ code: 1, branch: 1, year: 1, semester: 1, academicYear: 1 }, { unique: true });
subjectSchema.index({ branch: 1, year: 1, semester: 1, isActive: 1 });
subjectSchema.index({ academicYear: 1, isActive: 1 });
subjectSchema.index({ 'faculties.faculty': 1, isActive: 1 });

// ✅ ADDED: Virtual for full subject identifier
subjectSchema.virtual('fullCode').get(function() {
  return `${this.code}-Y${this.year}-${this.academicYear}`;
});

subjectSchema.virtual('subjectInfo').get(function() {
  return `${this.name} (${this.code}) - Year ${this.year} - ${this.academicYear}`;
});

// ✅ ADDED: Pre-save middleware to update totalHours and lastModified
subjectSchema.pre('save', function(next) {
  this.totalHours = this.theoryHours + this.practicalHours;
  this.lastModified = new Date();
  next();
});

// ✅ ADDED: Static methods
subjectSchema.statics.getActiveSubjects = function() {
  return this.find({ isActive: true })
    .populate('branch', 'name code')
    .populate('semester', 'name number')
    .populate('faculties.faculty', 'profile.fullName email')
    .sort({ year: 1, semester: 1, name: 1 });
};

subjectSchema.statics.getSubjectsByFaculty = function(facultyId) {
  return this.find({ 
    'faculties.faculty': facultyId,
    'faculties.isActive': true,
    isActive: true 
  })
  .populate('branch', 'name code')
  .populate('semester', 'name number')
  .sort({ year: 1, semester: 1, name: 1 });
};

subjectSchema.statics.getSubjectsByBranchYear = function(branchId, year, semesterId = null) {
  const filter = { 
    branch: branchId, 
    year: year,
    isActive: true 
  };
  
  if (semesterId) {
    filter.semester = semesterId;
  }
  
  return this.find(filter)
    .populate('branch', 'name code')
    .populate('semester', 'name number')
    .populate('faculties.faculty', 'profile.fullName email')
    .sort({ semester: 1, name: 1 });
};

// ✅ ADDED: Instance methods
subjectSchema.methods.addFaculty = function(facultyId, assignedById) {
  const existingFaculty = this.faculties.find(f => 
    f.faculty.toString() === facultyId.toString() && f.isActive
  );
  
  if (!existingFaculty) {
    this.faculties.push({
      faculty: facultyId,
      assignedBy: assignedById,
      assignedAt: new Date(),
      isActive: true
    });
  }
  
  return this.save();
};

subjectSchema.methods.removeFaculty = function(facultyId) {
  const facultyIndex = this.faculties.findIndex(f => 
    f.faculty.toString() === facultyId.toString() && f.isActive
  );
  
  if (facultyIndex > -1) {
    this.faculties[facultyIndex].isActive = false;
  }
  
  return this.save();
};

subjectSchema.methods.getActiveFaculties = function() {
  return this.faculties.filter(f => f.isActive);
};

subjectSchema.methods.deactivate = function() {
  this.isActive = false;
  this.lastModified = new Date();
  return this.save();
};

// ✅ ADDED: Query helpers
subjectSchema.query.active = function() {
  return this.where({ isActive: true });
};

subjectSchema.query.byBranch = function(branchId) {
  return this.where({ branch: branchId });
};

subjectSchema.query.byYear = function(year) {
  return this.where({ year: year });
};

subjectSchema.query.bySemester = function(semesterId) {
  return this.where({ semester: semesterId });
};

// ✅ ADDED: Middleware to handle faculty references
subjectSchema.pre('save', function(next) {
  // Ensure faculties array exists
  if (!this.faculties) {
    this.faculties = [];
  }
  next();
});

module.exports = mongoose.model('Subject', subjectSchema);