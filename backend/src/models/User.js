const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['student', 'hr', 'college'], default: 'student' },
  // student fields
  collegeName: { type: String, trim: true, maxlength: 150 },
  department: { type: String, trim: true, maxlength: 100 },
  careerRole: { type: String, trim: true },
  claimedSkills: [{ type: String, trim: true }],
  githubUsername: { type: String, trim: true },
  githubChallenge: { type: String },
  shareWithRecruiters: { type: Boolean, default: false },
  emailNotifications: { type: Boolean, default: true },
  // hr field
  company: { type: String, trim: true, maxlength: 150 },
}, { timestamps: true });

userSchema.methods.toSafe = function toSafe() {
  return {
    id: this._id, name: this.name, email: this.email, role: this.role, collegeName: this.collegeName,
    department: this.department, careerRole: this.careerRole, claimedSkills: this.claimedSkills,
    githubUsername: this.githubUsername, shareWithRecruiters: this.shareWithRecruiters, emailNotifications: this.emailNotifications !== false, company: this.company,
  };
};

module.exports = mongoose.model('User', userSchema);
