const mongoose = require('mongoose');

const teachingAssignmentSchema = new mongoose.Schema({
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Faculty reference is required.'],
    index: true
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: [true, 'Department reference is required.'],
    index: true
  },
  branch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Branch',
    required: [true, 'Branch reference is required.'],
    index: true
  },
  year: {
    type: Number,
    min: 1,
    max: 4,
    default: function() {
      return this.semester ? Math.ceil(this.semester / 2) : 1;
    }
  },
  semester: {
    type: Number,
    required: [true, 'Semester index (1-8) is required.'],
    min: 1,
    max: 8
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: [true, 'Subject reference is required.'],
    index: true
  },
  academicYear: {
    type: String, // e.g. "2025-2026"
    default: function() {
      const currentYear = new Date().getFullYear();
      return `${currentYear}-${currentYear + 1}`;
    },
    index: true
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  // Future-ready placeholders
  division: {
    type: String,
    default: null
  },
  batch: {
    type: String,
    default: null
  },
  room: {
    type: String,
    default: null
  },
  // Audit/Author tracking fields
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: function() {
      return this.faculty || this.assignedBy;
    }
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  // Backwards compatibility fallbacks
  assignedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  assignedAt: {
    type: Date,
    default: Date.now
  },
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
  // For tracking modification timestamp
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
  collection: 'teachingassignments'
});

// Compound unique index to prevent duplicate active assignments
teachingAssignmentSchema.index(
  { faculty: 1, subject: 1, branch: 1, academicYear: 1, semester: 1, division: 1, batch: 1 },
  { unique: true }
);

// Virtual for backward compatibility
teachingAssignmentSchema.virtual('academicInfo').get(function() {
  return `Year ${this.year} - Sem ${this.semester} - ${this.academicYear}`;
});

// Ensure virtuals are serialized
teachingAssignmentSchema.set('toJSON', { 
  virtuals: true,
  transform: function(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

// Keep lastModified, assignedBy, assignedAt updated automatically
teachingAssignmentSchema.pre('save', function(next) {
  this.lastModified = new Date();
  if (!this.assignedBy) {
    this.assignedBy = this.createdBy;
  }
  if (this.updatedBy) {
    this.modifiedBy = this.updatedBy;
  }
  next();
});

module.exports = mongoose.model('TeachingAssignment', teachingAssignmentSchema);
