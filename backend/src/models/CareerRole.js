const mongoose = require('mongoose');

module.exports = mongoose.model('CareerRole', new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: String,
  skills: [{ type: String, required: true }],
}));
