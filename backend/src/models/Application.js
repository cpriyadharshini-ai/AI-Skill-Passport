const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['applied', 'shortlisted', 'rejected'], default: 'applied' },
  matchAtApply: { verifiedPct: Number, evidencePct: Number },
}, { timestamps: true });
schema.index({ job: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('Application', schema);
