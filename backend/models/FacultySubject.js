const mongoose = require('mongoose');

const facultySubjectSchema = new mongoose.Schema({
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true,
    index: true
  },
  branch: {
    type: mongoose.Schema.Types.ObjectId, // ✅ CHANGED to ObjectId for consistency
    ref: 'Branch',
    required: true
  },
  year: {
    type: Number,
    required: true,
    min: 1,
    max: 4
  },
  semester: {
    type: Number,
    required: true,
    min: 1,
    max: 8
  },
  academicYear: {
    type: String, // e.g., "2024-2025"
    required: true
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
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
  // Additional fields for better management
  teachingHours: {
    type: Number,
    default: 0
  },
  lectureSchedule: [{
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    },
    startTime: String,
    endTime: String,
    room: String
  }],
  // For tracking changes
  lastModified: {
    type: Date,
    default: Date.now
  },
  modifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true // ✅ ADDED: Adds createdAt and updatedAt automatically
});

// ✅ IMPROVED: Compound indexes for better query performance
facultySubjectSchema.index({ faculty: 1, subject: 1 }, { unique: true });
facultySubjectSchema.index({ faculty: 1, isActive: 1 });
facultySubjectSchema.index({ branch: 1, year: 1, semester: 1 });
facultySubjectSchema.index({ academicYear: 1, isActive: 1 });

// ✅ ADDED: Virtual for formatted academic info
facultySubjectSchema.virtual('academicInfo').get(function() {
  return `Year ${this.year} - Sem ${this.semester} - ${this.academicYear}`;
});

// ✅ ADDED: Static method to get faculty's active subjects
facultySubjectSchema.statics.getFacultySubjects = async function(facultyId) {
  return await this.find({
    faculty: facultyId,
    isActive: true
  })
  .populate('subject', 'name code credits')
  .populate('branch', 'name code')
  .sort({ year: 1, semester: 1 });
};

// ✅ ADDED: Static method to check if faculty teaches subject
facultySubjectSchema.statics.canFacultyTeachSubject = async function(facultyId, subjectId) {
  const assignment = await this.findOne({
    faculty: facultyId,
    subject: subjectId,
    isActive: true
  });
  return !!assignment;
};

// ✅ ADDED: Instance method to deactivate assignment
facultySubjectSchema.methods.deactivate = function() {
  this.isActive = false;
  this.lastModified = new Date();
  return this.save();
};

// ✅ ADDED: Pre-save middleware to update lastModified
facultySubjectSchema.pre('save', function(next) {
  this.lastModified = new Date();
  next();
});

// ✅ ADDED: Query helper for active assignments
facultySubjectSchema.query.active = function() {
  return this.where({ isActive: true });
};

// ✅ ADDED: Ensure virtual fields are serialized
facultySubjectSchema.set('toJSON', { 
  virtuals: true,
  transform: function(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('FacultySubject', facultySubjectSchema);