const mongoose = require('mongoose');

module.exports = mongoose.model('Certificate', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  providerId: { type: String, default: 'other' },
  credentialId: { type: String, trim: true, maxlength: 100 },
  verificationUrl: { type: String, trim: true, maxlength: 500 },
  holderName: { type: String, trim: true, maxlength: 100 },
  skills: [{ type: String, trim: true }],
  uploadedFileName: String,   // the file itself is NOT stored; an uploaded file is never proof
  status: {
    type: String,
    enum: ['self_declared', 'officially_verified', 'page_found_unconfirmed', 'not_found', 'unsupported_provider', 'check_failed'],
    default: 'self_declared',
  },
  statusDetail: String,
  checkedUrl: String,
  checkedAt: Date,
}, { timestamps: true }));
