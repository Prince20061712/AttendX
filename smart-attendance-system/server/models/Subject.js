const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  code: {
    type: String,
    required: true,
    uppercase: true,
    trim: true
  },
  year: {
    type: Number,
    required: true,
    min: 1,
    max: 4
  },
  semester: {
    type: Number,
    required: true,
    min: 1,
    max: 8
  },
  branch: {
    type: String,
    required: true,
    trim: true
  },
  credits: {
    type: Number,
    default: 3
  },
  faculty: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Compound index for unique subject per branch, year, semester
subjectSchema.index({ code: 1, branch: 1, year: 1, semester: 1 }, { unique: true });

// Virtual for full subject identifier
subjectSchema.virtual('fullCode').get(function() {
  return `${this.code}-${this.branch}-Y${this.year}-S${this.semester}`;
});

module.exports = mongoose.model('Subject', subjectSchema);