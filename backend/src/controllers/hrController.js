const Job = require('../models/Job');
const User = require('../models/User');
const Application = require('../models/Application');
const { loadPassport, canView } = require('../services/passportService');
const { skillSetsFromPassport, skillMatch } = require('../services/matchService');
const mailer = require('../services/mailerInstance');
const { notifyStatusChange } = require('../services/mailService');
const v = require('../middleware/validate');
const { HttpError } = require('../services/httpError');

function row(passport, job, extra = {}) {
  const { verified, supported } = skillSetsFromPassport(passport);
  const match = job ? skillMatch(job.requiredSkills, verified, supported) : null;
  return {
    studentId: passport.student.id, name: passport.student.name, collegeName: passport.student.collegeName, careerRole: passport.student.careerRole,
    verifiedSkills: passport.summary.verified, developingSkills: passport.summary.developing, weakSkills: passport.summary.weak,
    supportedSkills: passport.summary.supported, unverifiedSkills: passport.summary.unverified,
    atsScore: passport.resume ? passport.resume.atsScore : null,
    githubActivity: passport.github ? passport.github.stats.activityLevel : null,
    githubOwnershipVerified: passport.github ? passport.github.ownershipVerified : false,
    officialCertificates: passport.certificates.filter((c) => c.status === 'officially_verified').length,
    match, ...extra,
  };
}

exports.candidates = async (req, res) => {
  const job = await Job.findOne({ _id: v.objectId(req.params.jobId, 'job id'), postedBy: req.user._id }).lean();
  if (!job) throw new HttpError(404, 'Job not found.');
  const minMatch = Math.max(0, Math.min(100, Number(req.query.minMatch) || 0));
  const needSkill = typeof req.query.skill === 'string' ? req.query.skill : '';
  const apps = await Application.find({ job: job._id }).limit(100).lean();
  const rows = [];
  for (const a of apps) rows.push(row(await loadPassport(a.student), job, { source: 'applied', applicationId: a._id, applicationStatus: a.status }));
  if (req.query.includeShared === 'true') {
    const applied = new Set(apps.map((a) => String(a.student)));
    const shared = await User.find({ role: 'student', shareWithRecruiters: true }).limit(50).select('_id').lean();
    for (const s of shared.filter((x) => !applied.has(String(x._id)))) rows.push(row(await loadPassport(s._id), job, { source: 'shared', applicationId: null, applicationStatus: null }));
  }
  const beforeFilters = rows.length;
  const filtered = rows
    .filter((r) => r.match.verified_match_pct >= minMatch)
    .filter((r) => !needSkill || r.verifiedSkills.includes(needSkill))
    .sort((a, b) => b.match.verified_match_pct - a.match.verified_match_pct || b.match.evidence_match_pct - a.match.evidence_match_pct);
  res.json({ job, candidates: filtered, counts: { beforeFilters, shown: filtered.length } });
};

exports.updateApplication = async (req, res) => {
  const status = (req.body || {}).status;
  if (!['applied', 'shortlisted', 'rejected'].includes(status)) throw new HttpError(400, 'status must be applied, shortlisted or rejected.');
  const app = await Application.findById(v.objectId(req.params.id));
  const job = app && (await Job.findOne({ _id: app.job, postedBy: req.user._id }));
  if (!job) throw new HttpError(404, 'Application not found.');
  const previousStatus = app.status;
  app.status = status;
  await app.save();
  const student = await User.findById(app.student).select('name email emailNotifications').lean();
  const email = await notifyStatusChange({ mailer, student, job, previousStatus, newStatus: status });
  res.json({ application: app, email });
};

exports.compare = async (req, res) => {
  const ids = String(req.query.ids || '').split(',').filter(Boolean);
  if (ids.length < 2 || ids.length > 4) throw new HttpError(400, 'Choose 2 to 4 candidates to compare.');
  ids.forEach((i) => v.objectId(i, 'student id'));
  const job = req.query.jobId ? await Job.findOne({ _id: v.objectId(req.query.jobId, 'job id'), postedBy: req.user._id }).lean() : null;
  const out = [];
  for (const id of ids) {
    if (!(await canView(req.user, id))) throw new HttpError(403, 'One or more candidates have not shared their passport with you.');
    out.push(row(await loadPassport(id), job));
  }
  res.json({ job, candidates: out });
};

exports.stats = async (req, res) => {
  const jobs = await Job.find({ postedBy: req.user._id }).select('_id title active').lean();
  const apps = await Application.find({ job: { $in: jobs.map((j) => j._id) } }).select('status job').lean();
  const count = (s) => apps.filter((a) => a.status === s).length;
  res.json({
    jobs: jobs.length, activeJobs: jobs.filter((j) => j.active).length, applications: apps.length,
    byStatus: { applied: count('applied'), shortlisted: count('shortlisted'), rejected: count('rejected') },
    perJob: jobs.map((j) => ({ title: j.title, applications: apps.filter((a) => String(a.job) === String(j._id)).length })),
  });
};
