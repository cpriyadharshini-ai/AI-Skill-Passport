const mongoose = require('mongoose');

// Local counter of calls made to an external API (the provider's own dashboard is the authority).
module.exports = mongoose.model('ApiUsage', new mongoose.Schema({
  provider: { type: String, required: true, unique: true },
  calls: { type: Number, default: 0 },
}, { timestamps: true }));
