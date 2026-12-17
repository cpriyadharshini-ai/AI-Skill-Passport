const mongoose = require('mongoose');

module.exports = mongoose.model('AssessmentAttempt', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  skill: { type: String, required: true },
  score: { type: Number, min: 0, max: 100, required: true },
  correct: Number,
  total: Number,
  level: { type: String, enum: ['strong', 'developing', 'weak'], required: true },
  answers: [{ question: mongoose.Schema.Types.ObjectId, selected: Number, isCorrect: Boolean }],
}, { timestamps: true }));
