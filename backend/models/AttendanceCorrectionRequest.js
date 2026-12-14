const mongoose = require('mongoose');

const attendanceCorrectionRequestSchema = new mongoose.Schema({
  session: {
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
  requestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  targetStatus: {
    type: String,
    enum: ['PRESENT', 'ABSENT', 'EXCUSED', 'LATE'],
    required: true
  },
  reason: {
    type: String,
    required: [true, 'A justification reason is required for attendance correction'],
    trim: true,
    minlength: [5, 'Reason must be at least 5 characters long']
  },
  status: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    default: 'PENDING',
    index: true
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: {
    type: Date
  },
  adminNotes: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('AttendanceCorrectionRequest', attendanceCorrectionRequestSchema);

