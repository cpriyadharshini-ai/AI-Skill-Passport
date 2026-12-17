const mongoose = require('mongoose');
const User = require('../models/User');
const CareerRole = require('../models/CareerRole');
const AssessmentAttempt = require('../models/AssessmentAttempt');
const GithubAnalysis = require('../models/GithubAnalysis');
const Certificate = require('../models/Certificate');
const ResumeAnalysis = require('../models/ResumeAnalysis');
const Application = require('../models/Application');
const Job = require('../models/Job');
const { buildPassport } = require('./passportBuilder');
const { HttpError } = require('./httpError');

async function latestAttempts(userId) {
  const rows = await AssessmentAttempt.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(userId)) } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$skill', doc: { $first: '$$ROOT' } } },
  ]);
  return rows.map((r) => r.doc);
}

async function loadPassport(userId) {
  const user = await User.findById(userId).lean();
  if (!user || user.role !== 'student') throw new HttpError(404, 'Student not found.');
  const [role, attempts, github, certificates, resume] = await Promise.all([
    user.careerRole ? CareerRole.findOne({ name: user.careerRole }).lean() : null,
    latestAttempts(userId),
    GithubAnalysis.findOne({ user: userId }).lean(),
    Certificate.find({ user: userId }).sort({ createdAt: -1 }).lean(),
    ResumeAnalysis.findOne({ user: userId }).lean(),
  ]);
  return buildPassport({ user, role, latestAttempts: attempts, github, certificates, resume });
}

// Who may open a student's passport?
//  - the student; HR if the student applied to one of that HR's jobs OR enabled sharing;
//  - college coordinator if same college AND student enabled sharing.
async function canView(viewer, studentId) {
  if (String(viewer._id) === String(studentId)) return true;
  const student = await User.findById(studentId).lean();
  if (!student || student.role !== 'student') return false;
  if (viewer.role === 'hr') {
    if (student.shareWithRecruiters) return true;
    const jobIds = (await Job.find({ postedBy: viewer._id }).select('_id').lean()).map((j) => j._id);
    return Boolean(await Application.exists({ student: studentId, job: { $in: jobIds } }));
  }
  if (viewer.role === 'college') {
    return student.shareWithRecruiters && viewer.collegeName && student.collegeName
      && viewer.collegeName.toLowerCase() === student.collegeName.toLowerCase();
  }
  return false;
}

module.exports = { loadPassport, canView, latestAttempts };
