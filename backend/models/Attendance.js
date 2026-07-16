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
    required: true
  },
  status: {
    type: String,
    enum: ['present', 'absent', 'late', 'excused'],
    default: 'present'
  },
  method: { // ✅ CHANGED from 'markedBy' to 'method' to match your controller
    type: String,
    enum: ['qr_scan', 'manual', 'manual_faculty', 'system'], // ✅ Updated values to match controller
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
  sessionId: { // ✅ CHANGED from 'session' to 'sessionId' to match your controller
    type: String
  },
  markedBy: { // ✅ ADDED: Keep for backward compatibility if needed
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// ✅ FIXED: Compound indexes for efficient queries
attendanceSchema.index({ student: 1, subject: 1, date: 1 });
attendanceSchema.index({ faculty: 1, date: 1 });
attendanceSchema.index({ subject: 1, date: 1 });
attendanceSchema.index({ sessionId: 1 });
attendanceSchema.index({ qrCode: 1 });

// ✅ FIXED: Pre-save middleware to handle date normalization
attendanceSchema.pre('save', function(next) {
  if (this.date && this.isModified('date')) {
    // Normalize date to start of day (remove time component)
    const dateOnly = new Date(this.date);
    dateOnly.setHours(0, 0, 0, 0);
    this.date = dateOnly;
  }
  next();
});

// ✅ FIXED: Static method to prevent duplicate attendance
attendanceSchema.statics.checkDuplicate = async function(studentId, subjectId, date) {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  const existingAttendance = await this.findOne({
    student: studentId,
    subject: subjectId,
    date: {
      $gte: startOfDay,
      $lte: endOfDay
    }
  });

  return existingAttendance;
};

// ✅ FIXED: Virtual for formatted date
attendanceSchema.virtual('formattedDate').get(function() {
  return this.date.toISOString().split('T')[0];
});

// ✅ FIXED: Instance method to check if attendance is for today
attendanceSchema.methods.isToday = function() {
  const today = new Date();
  const attendanceDate = new Date(this.date);
  
  return today.toDateString() === attendanceDate.toDateString();
};

// ✅ FIXED: Ensure virtual fields are included in JSON output
attendanceSchema.set('toJSON', { 
  virtuals: true,
  transform: function(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Attendance', attendanceSchema);