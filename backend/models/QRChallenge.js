const mongoose = require('mongoose');

const qrChallengeSchema = new mongoose.Schema({
  session: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AttendanceSession',
    required: [true, 'QR Challenge must be linked to an attendance session'],
    index: true
  },
  challengeId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  issuedAt: {
    type: Date,
    default: Date.now,
    required: true
  },
  expiresAt: {
    type: Date,
    required: true,
    expires: 0 // TTL index to automatically drop expired challenges
  }
}, {
  timestamps: true
});

// Compound index to quickly find the latest challenge for a session
qrChallengeSchema.index({ session: 1, expiresAt: -1 });

const QRChallenge = mongoose.model('QRChallenge', qrChallengeSchema);

module.exports = QRChallenge;
