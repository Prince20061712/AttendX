const mongoose = require('mongoose');

const qrChallengeSchema = new mongoose.Schema({
  session: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AttendanceSession',
    index: true
  },
  attendanceSession: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AttendanceSession',
    index: true
  },
  challengeId: {
    type: String,
    index: true
  },
  token: {
    type: String,
    index: true
  },
  issuedAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    expires: 0
  }
}, {
  timestamps: true
});

qrChallengeSchema.pre('validate', function(next) {
  if (!this.session && this.attendanceSession) {
    this.session = this.attendanceSession;
  }
  if (!this.attendanceSession && this.session) {
    this.attendanceSession = this.session;
  }
  if (!this.challengeId && this.token) {
    this.challengeId = this.token;
  }
  if (!this.token && this.challengeId) {
    this.token = this.challengeId;
  }
  if (!this.challengeId) {
    this.challengeId = require('crypto').randomBytes(16).toString('hex');
    this.token = this.challengeId;
  }
  if (!this.expiresAt) {
    this.expiresAt = new Date(Date.now() + 300 * 1000);
  }
  next();
});

// Compound index to quickly find the latest challenge for a session
qrChallengeSchema.index({ session: 1, expiresAt: -1 });

const QRChallenge = mongoose.model('QRChallenge', qrChallengeSchema);

module.exports = QRChallenge;
