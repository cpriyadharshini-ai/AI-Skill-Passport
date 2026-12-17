const mongoose = require('mongoose');

module.exports = mongoose.model('ResumeAnalysis', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  fileName: String,
  targetRole: String,
  result: mongoose.Schema.Types.Mixed, // AI service response (parsed + ats + role_classifier). Resume text/file not stored.
}, { timestamps: true }));
