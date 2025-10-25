const mongoose = require('mongoose');

const QRSessionSchema = new mongoose.Schema({
  faculty: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
  code: { type: String },
  isActive: { type: Boolean, default: true },
  meta: { type: Object }
}, { timestamps: true });

module.exports = mongoose.model('QRSession', QRSessionSchema);
