const ResumeAnalysis = require('../models/ResumeAnalysis');
const CareerRole = require('../models/CareerRole');
const ai = require('../services/aiClient');
const v = require('../middleware/validate');
const { HttpError } = require('../services/httpError');

exports.upload = async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Upload your resume (PDF, DOCX, TXT, PNG, JPG; field name "file").');
  const b = req.body || {};
  const targetRole = v.str(b.targetRole, { field: 'Target role', required: false, max: 80 }) || '';
  const jd = v.str(b.jobDescription, { field: 'Job description', required: false, max: 5000 });
  let role = null;
  if (targetRole) {
    role = await CareerRole.findOne({ name: targetRole }).lean();
    if (!role) throw new HttpError(400, 'Unknown target role.');
  }
  const result = await ai.analyzeResume(req.file, {
    target_role: targetRole, target_skills: role ? role.skills : undefined, job_description: jd,
    include_ai_tips: b.includeAiTips === 'true' ? 'true' : undefined,
  });
  const doc = await ResumeAnalysis.findOneAndUpdate({ user: req.user._id }, { user: req.user._id, fileName: req.file.originalname, targetRole, result }, { upsert: true, new: true });
  res.status(201).json({ resume: doc });
};

exports.mine = async (req, res) => res.json({ resume: await ResumeAnalysis.findOne({ user: req.user._id }).lean() });
