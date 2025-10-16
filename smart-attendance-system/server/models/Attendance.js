const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['present', 'absent', 'late', 'excused'],
    default: 'present'
  },
  markedBy: {
    type: String,
    enum: ['qr', 'manual', 'system'],
    required: true
  },
  qrCode: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'QRCode'
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      index: '2dsphere'
    }
  },
  faceVerified: {
    type: Boolean,
    default: false
  },
  notes: String,
  session: { // For grouping attendance records from the same QR session
    type: String
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
attendanceSchema.index({ student: 1, subject: 1, date: 1 });
attendanceSchema.index({ faculty: 1, date: 1 });
attendanceSchema.index({ subject: 1, date: 1 });
attendanceSchema.index({ session: 1 });

// Prevent duplicate attendance for same student, subject, and date
attendanceSchema.index({ 
  student: 1, 
  subject: 1, 
  date: { 
    $gte: new Date(new Date().setHours(0, 0, 0, 0)),
    $lt: new Date(new Date().setHours(23, 59, 59, 999))
  }
}, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);