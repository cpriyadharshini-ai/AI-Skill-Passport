const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  skill: { type: String, required: true, index: true },
  text: { type: String, required: true },
  options: { type: [String], validate: (v) => v.length === 4 },
  correctIndex: { type: Number, min: 0, max: 3, required: true },
});
questionSchema.index({ skill: 1, text: 1 }, { unique: true });

module.exports = mongoose.model('Question', questionSchema);
