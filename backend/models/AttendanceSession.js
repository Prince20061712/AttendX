const mongoose = require('mongoose');

const attendanceSessionSchema = new mongoose.Schema({
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Faculty reference is required.'],
    index: true
  },
  teachingAssignment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TeachingAssignment',
    required: [true, 'TeachingAssignment reference is required.'],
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
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: [true, 'Subject reference is required.'],
    index: true
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required.']
  },
  semester: {
    type: Number,
    required: [true, 'Semester is required.']
  },
  division: {
    type: String,
    default: null
  },
  batch: {
    type: String,
    default: null
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      default: undefined
    },
    radius: {
      type: Number,
      default: 50 // Allowed radius in meters
    },
    room: {
      type: String,
      default: null
    }
  },
  startedAt: {
    type: Date,
    default: Date.now
  },
  endedAt: {
    type: Date
  },
  duration: {
    type: Number, // Stored in minutes
    default: 0
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'ENDED', 'FINALIZED'],
    default: 'ACTIVE',
    index: true
  },
  finalized: {
    type: Boolean,
    default: false
  },
  finalizedAt: {
    type: Date
  },
  finalizedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  finalStatistics: {
    expected: { type: Number, default: 0 },
    present: { type: Number, default: 0 },
    absent: { type: Number, default: 0 },
    attendancePercentage: { type: Number, default: 0 }
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  endedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  collection: 'attendancesessions'
});

// Ensure a faculty member can only have one ACTIVE session at a time
attendanceSessionSchema.index(
  { faculty: 1, status: 1 },
  { 
    unique: true, 
    partialFilterExpression: { status: 'ACTIVE' },
    name: 'unique_active_session_per_faculty'
  }
);

// Ensure a TeachingAssignment can only have one ACTIVE session at a time
attendanceSessionSchema.index(
  { teachingAssignment: 1, status: 1 },
  { 
    unique: true, 
    partialFilterExpression: { status: 'ACTIVE' },
    name: 'unique_active_session_per_assignment'
  }
);

module.exports = mongoose.model('AttendanceSession', attendanceSessionSchema);
