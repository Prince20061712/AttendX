const mongoose = require('mongoose');

const facultySubjectSchema = new mongoose.Schema({
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  branch: {
    type: String,
    required: true
  },
  year: {
    type: Number,
    required: true
  },
  semester: {
    type: Number,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  assignedAt: {
    type: Date,
    default: Date.now
  }
});

// Compound index to ensure unique faculty-subject assignment
facultySubjectSchema.index({ faculty: 1, subject: 1 }, { unique: true });

module.exports = mongoose.model('FacultySubject', facultySubjectSchema);