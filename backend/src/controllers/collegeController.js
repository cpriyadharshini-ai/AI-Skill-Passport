// NOT in the approved report/PPT (they cover students and HR only). Included because the build brief lists a
// "College module". Read-only aggregate analytics; individual rows only for students who opted in to sharing.
// To remove: delete this file, its line in routes/index.js and frontend/src/pages/College.jsx.
const User = require('../models/User');
const Application = require('../models/Application');
const AssessmentAttempt = require('../models/AssessmentAttempt');
const ResumeAnalysis = require('../models/ResumeAnalysis');
const GithubAnalysis = require('../models/GithubAnalysis');
const { HttpError } = require('../services/httpError');

exports.overview = async (req, res) => {
  const college = req.user.collegeName;
  if (!college) throw new HttpError(400, 'Your coordinator account has no college name set.');
  const esc = college.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const students = await User.find({ role: 'student', collegeName: new RegExp(`^${esc}$`, 'i') }).select('name careerRole shareWithRecruiters').lean();
  const ids = students.map((s) => s._id);
  const latest = await AssessmentAttempt.aggregate([
    { $match: { user: { $in: ids } } }, { $sort: { createdAt: -1 } },
    { $group: { _id: { user: '$user', skill: '$skill' }, level: { $first: '$level' }, score: { $first: '$score' } } },
  ]);
  const perStudent = new Map();
  const weakCount = {};
  for (const r of latest) {
    const k = String(r._id.user);
    const p = perStudent.get(k) || { verified: 0, weak: 0 };
    if (r.level === 'strong') p.verified += 1; else p.weak += 1;
    perStudent.set(k, p);
    if (r.level !== 'strong') weakCount[r._id.skill] = (weakCount[r._id.skill] || 0) + 1;
  }
  const [resumes, githubs, apps] = await Promise.all([
    ResumeAnalysis.countDocuments({ user: { $in: ids } }),
    GithubAnalysis.countDocuments({ user: { $in: ids } }),
    Application.find({ student: { $in: ids } }).select('status').lean(),
  ]);
  const byRole = {};
  students.forEach((s) => { const k = s.careerRole || 'Not selected'; byRole[k] = (byRole[k] || 0) + 1; });
  const assessed = perStudent.size;
  const totalVerified = [...perStudent.values()].reduce((a, p) => a + p.verified, 0);
  res.json({
    college,
    totals: { students: students.length, assessedStudents: assessed, resumesAnalyzed: resumes, githubAnalyzed: githubs, applications: apps.length },
    avgVerifiedSkillsPerAssessedStudent: assessed ? Math.round((totalVerified / assessed) * 10) / 10 : 0,
    byRole,
    commonSkillGaps: Object.entries(weakCount).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([skill, students]) => ({ skill, students })),
    placementPipeline: { applied: apps.filter((a) => a.status === 'applied').length, shortlisted: apps.filter((a) => a.status === 'shortlisted').length, rejected: apps.filter((a) => a.status === 'rejected').length },
    sharedStudents: students.filter((s) => s.shareWithRecruiters).map((s) => ({ id: s._id, name: s.name, careerRole: s.careerRole, ...(perStudent.get(String(s._id)) || { verified: 0, weak: 0 }) })),
    note: 'Individual rows appear only for students who enabled passport sharing.',
  });
};
