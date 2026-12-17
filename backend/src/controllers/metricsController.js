const ai = require('../services/aiClient');

exports.model = async (req, res) => res.json(await ai.metrics());

exports.health = async (req, res) => {
  const mongoose = require('mongoose');
  let aiStatus;
  try { aiStatus = await ai.health(); } catch (e) { aiStatus = { status: 'unreachable', error: e.message }; }
  res.json({ api: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'not connected', ai: aiStatus });
};
