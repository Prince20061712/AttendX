const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
    enum: ['approve', 'reject', 'deactivate', 'reactivate', 'lock', 'unlock', 'create', 'update', 'session_started', 'session_ended', 'session_finalized', 'enrollment_created', 'enrollment_updated', 'enrollment_deactivated', 'enrollment_reactivated', 'attendance_marked', 'attendance_duplicate_attempt'],
    index: true
  },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  targetUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  reason: {
    type: String,
    trim: true
  },
  metadata: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  ipAddress: String,
  userAgent: String
}, {
  timestamps: true
});

module.exports = mongoose.model('AuditLog', auditLogSchema);
