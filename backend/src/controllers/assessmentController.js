const Question = require('../models/Question');
const AssessmentAttempt = require('../models/AssessmentAttempt');
const { gradeAttempt, QUESTIONS_PER_TEST } = require('../services/assessmentScoring');
const { latestAttempts } = require('../services/passportService');
const { HttpError } = require('../services/httpError');
const v = require('../middleware/validate');

const RETAKE_COOLDOWN_MS = 2 * 60 * 1000;

function shuffle(a) {
  const arr = [...a];
  for (let i = arr.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

function assertClaimed(user, skill) {
  if (!(user.claimedSkills || []).includes(skill)) throw new HttpError(400, 'Select this skill as claimed in "Career & Skills" first.');
}

exports.skills = async (req, res) => {
  const claimed = req.user.claimedSkills || [];
  if (!claimed.length) throw new HttpError(400, 'Choose a career role and the skills you claim first.');
  const [latest, counts] = await Promise.all([
    latestAttempts(req.user._id),
    Question.aggregate([{ $match: { skill: { $in: claimed } } }, { $group: { _id: '$skill', n: { $sum: 1 } } }]),
  ]);
  const lm = new Map(latest.map((a) => [a.skill, a]));
  const cm = new Map(counts.map((c) => [c._id, c.n]));
  res.json({ skills: claimed.map((s) => ({ skill: s, questionCount: cm.get(s) || 0, latest: lm.get(s) ? { score: lm.get(s).score, level: lm.get(s).level, takenAt: lm.get(s).createdAt } : null })) });
};

exports.start = async (req, res) => {
  const skill = req.params.skill;
  assertClaimed(req.user, skill);
  const bank = await Question.find({ skill }).lean();
  if (!bank.length) throw new HttpError(404, 'No questions available for this skill yet.');
  const picked = shuffle(bank).slice(0, QUESTIONS_PER_TEST);
  res.json({ skill, questions: picked.map((q) => ({ id: q._id, text: q.text, options: q.options })) });
};

exports.submit = async (req, res) => {
  const skill = req.params.skill;
  assertClaimed(req.user, skill);
  const answers = (req.body || {}).answers;
  if (!Array.isArray(answers) || !answers.length) throw new HttpError(400, 'answers must be a non-empty list.');
  answers.forEach((a) => { v.objectId(a && a.questionId, 'questionId'); });
  const bankSize = await Question.countDocuments({ skill });
  const expected = Math.min(QUESTIONS_PER_TEST, bankSize);
  if (answers.length !== expected) throw new HttpError(400, `Submit answers for exactly ${expected} questions.`);
  const last = await AssessmentAttempt.findOne({ user: req.user._id, skill }).sort('-createdAt').lean();
  if (last && Date.now() - new Date(last.createdAt).getTime() < RETAKE_COOLDOWN_MS) {
    throw new HttpError(429, 'Please wait 2 minutes before retaking this skill test.');
  }
  const questions = await Question.find({ _id: { $in: answers.map((a) => a.questionId) }, skill }).lean();
  if (questions.length !== answers.length) throw new HttpError(400, 'Some questions do not belong to this skill test.');
  let graded;
  try { graded = gradeAttempt(questions, answers); } catch (e) { throw new HttpError(400, e.message); }
  const attempt = await AssessmentAttempt.create({ user: req.user._id, skill, ...graded });
  res.status(201).json({
    skill, score: graded.score, level: graded.level, correct: graded.correct, total: graded.total,
    perQuestion: graded.answers.map((a) => ({ questionId: a.question, isCorrect: a.isCorrect })), attemptId: attempt._id,
    meaning: graded.level === 'strong' ? 'Skill marked Verified (assessment 70%+).' : graded.level === 'developing' ? 'Developing: 50-69%. Not marked verified.' : 'Weak skill: below 50%.',
  });
};

exports.results = async (req, res) => {
  const [latest, history] = await Promise.all([
    latestAttempts(req.user._id),
    AssessmentAttempt.find({ user: req.user._id }).sort('-createdAt').limit(50).select('skill score level createdAt').lean(),
  ]);
  res.json({ latest: latest.map((a) => ({ skill: a.skill, score: a.score, level: a.level, correct: a.correct, total: a.total, takenAt: a.createdAt })), history });
};
