const mongoose = require('mongoose');

module.exports = mongoose.model('GithubAnalysis', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  username: String,
  ownershipVerified: { type: Boolean, default: false },
  analysis: mongoose.Schema.Types.Mixed,   // see services/githubService.js for the shape
}, { timestamps: true }));
