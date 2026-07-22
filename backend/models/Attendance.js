const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  attendanceSession: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AttendanceSession',
    required: true,
    index: true
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  teachingAssignment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TeachingAssignment',
    required: true
  },
  enrollment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'StudentEnrollment',
    required: true
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  branch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Branch',
    required: true
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: true
  },
  semester: {
    type: Number,
    required: true
  },
  division: {
    type: String
  },
  academicYear: {
    type: String,
    required: true
  },
  markedAt: {
    type: Date,
    required: true,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['PRESENT', 'ABSENT', 'EXCUSED'],
    default: 'PRESENT',
    required: true
  },
  source: {
    type: String,
    enum: ['QR', 'MANUAL', 'FACE', 'GPS'],
    default: 'QR',
    required: true
  },
  verificationMethod: {
    qr: { type: Boolean, default: false },
    face: { type: Boolean, default: false },
    gps: { type: Boolean, default: false },
    liveness: { type: Boolean, default: false }
  }
}, {
  timestamps: true
});

// Guarantee one attendance record per student per session
attendanceSchema.index({ attendanceSession: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);