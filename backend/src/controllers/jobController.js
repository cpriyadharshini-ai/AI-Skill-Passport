const Job = require('../models/Job');
const Application = require('../models/Application');
const CareerRole = require('../models/CareerRole');
const { loadPassport } = require('../services/passportService');
const { skillSetsFromPassport, skillMatch, rankJobs } = require('../services/matchService');
const ai = require('../services/aiClient');
const v = require('../middleware/validate');
const { HttpError } = require('../services/httpError');

const toAi = (j) => ({ id: String(j._id), title: j.title, description: j.description, required_skills: j.requiredSkills });

exports.list = async (req, res) => res.json({ jobs: await Job.find({ active: true }).sort('-createdAt').lean() });

exports.recommendations = async (req, res) => {
  const passport = await loadPassport(req.user._id);
  const { verified, supported } = skillSetsFromPassport(passport);
  const jobs = await Job.find({ active: true }).lean();
  let engine = 'ai-service'; let ranked;
  try {
    ranked = (await ai.matchJobs({ verified, supported }, jobs.map(toAi))).results;
  } catch (e) {
    engine = 'node-fallback (AI service unavailable: semantic similarity not computed)';
    ranked = rankJobs(jobs.map(toAi), verified, supported);
  }
  const byId = new Map(jobs.map((j) => [String(j._id), j]));
  res.json({
    engine, verifiedSkills: verified, supportedSkills: supported,
    note: verified.length ? 'Match % counts only skills you passed in assessments; "evidence match" also counts repo/certificate-supported skills.' : 'You have no verified skills yet - take skill assessments to get meaningful matches.',
    recommendations: ranked.map((r) => ({ ...r, job: byId.get(String(r.job_id)) })).filter((r) => r.job),
  });
};

exports.apply = async (req, res) => {
  const job = await Job.findOne({ _id: v.objectId(req.params.id), active: true });
  if (!job) throw new HttpError(404, 'Job not found or closed.');
  const { verified, supported } = skillSetsFromPassport(await loadPassport(req.user._id));
  const m = skillMatch(job.requiredSkills, verified, supported);
  const app = await Application.create({ job: job._id, student: req.user._id, matchAtApply: { verifiedPct: m.verified_match_pct, evidencePct: m.evidence_match_pct } });
  res.status(201).json({ application: app });
};

exports.myApplications = async (req, res) => {
  const apps = await Application.find({ student: req.user._id }).populate('job', 'title company').sort('-createdAt').lean();
  res.json({ applications: apps });
};

function jobFields(b, partial = false) {
  const out = {};
  const req = !partial;
  if (b.title !== undefined || req) out.title = v.str(b.title, { field: 'Title', max: 120 });
  if (b.company !== undefined || req) out.company = v.str(b.company, { field: 'Company', max: 120 });
  if (b.description !== undefined) out.description = v.str(b.description, { field: 'Description', required: false, max: 3000 }) || '';
  if (b.location !== undefined) out.location = v.str(b.location, { field: 'Location', required: false, max: 100 });
  if (b.requiredSkills !== undefined || req) {
    out.requiredSkills = v.stringArray(b.requiredSkills || [], { field: 'Required skills', max: 20 });
    if (!out.requiredSkills.length) throw new HttpError(400, 'Add at least one required skill.');
  }
  if (b.active !== undefined) out.active = Boolean(b.active);
  return out;
}

exports.create = async (req, res) => {
  const job = await Job.create({ ...jobFields(req.body || {}), postedBy: req.user._id });
  res.status(201).json({ job });
};

exports.mine = async (req, res) => res.json({ jobs: await Job.find({ postedBy: req.user._id }).sort('-createdAt').lean() });

exports.update = async (req, res) => {
  const job = await Job.findOne({ _id: v.objectId(req.params.id), postedBy: req.user._id });
  if (!job) throw new HttpError(404, 'Job not found.');
  Object.assign(job, jobFields(req.body || {}, true));
  await job.save();
  res.json({ job });
};

exports.skillOptions = async (req, res) => {
  const roles = await CareerRole.find().lean();
  res.json({ skills: [...new Set(roles.flatMap((r) => r.skills))].sort() });
};
