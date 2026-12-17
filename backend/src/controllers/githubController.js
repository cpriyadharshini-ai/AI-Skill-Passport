const crypto = require('crypto');
const GithubAnalysis = require('../models/GithubAnalysis');
const { analyzeUser } = require('../services/githubService');
const { env } = require('../config/env');

exports.challenge = async (req, res) => {
  req.user.githubChallenge = `asv-${crypto.randomBytes(4).toString('hex')}`;
  await req.user.save();
  res.json({ code: req.user.githubChallenge, instructions: 'Temporarily add this code to your public GitHub profile bio, save, then press "Analyze". It proves you control that GitHub account. You can remove it afterwards.' });
};

exports.analyze = async (req, res) => {
  const analysis = await analyzeUser((req.body || {}).username, { token: env.githubToken, challenge: req.user.githubChallenge || null });
  await GithubAnalysis.findOneAndUpdate({ user: req.user._id }, { user: req.user._id, username: analysis.username, ownershipVerified: analysis.ownershipVerified, analysis }, { upsert: true, new: true });
  req.user.githubUsername = analysis.username;
  await req.user.save();
  res.json({ analysis });
};

exports.mine = async (req, res) => {
  const doc = await GithubAnalysis.findOne({ user: req.user._id }).lean();
  res.json({ analysis: doc ? doc.analysis : null });
};
