const mongoose = require('mongoose');

module.exports = mongoose.model('Job', new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  company: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 3000, default: '' },
  location: { type: String, trim: true, maxlength: 100 },
  requiredSkills: [{ type: String, required: true }],
  postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  isDemo: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
}, { timestamps: true }));
