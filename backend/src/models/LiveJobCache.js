const mongoose = require('mongoose');

module.exports = mongoose.model('LiveJobCache', new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  query: String,
  where: String,
  fetchedAt: { type: Date, default: Date.now },
  total: Number,
  skillsAvailable: Boolean,
  jobs: [mongoose.Schema.Types.Mixed],
}));
