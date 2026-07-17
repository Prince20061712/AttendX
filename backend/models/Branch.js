const mongoose = require('mongoose');

const branchSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  duration: {
    type: Number, // in years
    default: 4,
    min: 2,
    max: 5
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: [true, 'Department is required for branch creation']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
    // Temporarily removed required: true to fix branch creation
    // required: true
  }
}, {
  timestamps: true
});

// Indexes
branchSchema.index({ name: 1 });
branchSchema.index({ code: 1 });
branchSchema.index({ isActive: 1 });
branchSchema.index({ department: 1 });

// Static methods
branchSchema.statics.getActiveBranches = function() {
  return this.find({ isActive: true }).sort({ name: 1 });
};

// Virtual for auto-generating code from name
branchSchema.virtual('autoCode').get(function() {
  return this.name
    .split(' ')
    .map(word => word.charAt(0).toUpperCase())
    .join('')
    .substring(0, 4);
});

// Pre-save middleware to auto-generate code if not provided
branchSchema.pre('save', function(next) {
  if (!this.code && this.name) {
    // Generate code from name (e.g., "Computer Science" -> "CS")
    const code = this.name
      .split(' ')
      .map(word => word.charAt(0).toUpperCase())
      .join('')
      .substring(0, 4);
    
    // Check if code already exists and make it unique
    this.constructor.findOne({ code })
      .then(existing => {
        if (existing) {
          this.code = code + Math.floor(Math.random() * 100).toString().padStart(2, '0');
        } else {
          this.code = code;
        }
        next();
      })
      .catch(next);
  } else {
    next();
  }
});

module.exports = mongoose.model('Branch', branchSchema);