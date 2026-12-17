// Usage: npm run seed        (idempotent: adds missing roles/questions/jobs/demo users)
//        npm run seed:reset  (drops this app's collections first)
const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { env } = require('../config/env');
const CareerRole = require('../models/CareerRole');
const Question = require('../models/Question');
const Job = require('../models/Job');
const User = require('../models/User');
const AssessmentAttempt = require('../models/AssessmentAttempt');
const GithubAnalysis = require('../models/GithubAnalysis');
const Certificate = require('../models/Certificate');
const ResumeAnalysis = require('../models/ResumeAnalysis');
const Application = require('../models/Application');
const roles = require('./roles');
const { buildQuestions } = require('./buildQuestions');
const jobs = require('./jobs');

async function main() {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000 });
  if (process.argv.includes('--reset')) {
    for (const M of [CareerRole, Question, Job, User, AssessmentAttempt, GithubAnalysis, Certificate, ResumeAnalysis, Application]) await M.deleteMany({});
    console.log('Collections cleared.');
  }
  for (const r of roles) await CareerRole.updateOne({ name: r.name }, { $set: r }, { upsert: true });
  const names = roles.map((r) => r.name);
  const removed = await CareerRole.deleteMany({ name: { $nin: names } });
  const reset = await User.updateMany({ role: 'student', careerRole: { $exists: true, $nin: names } }, { $unset: { careerRole: 1 }, $set: { claimedSkills: [] } });
  if (removed.deletedCount || reset.modifiedCount) console.log(`Old roles removed: ${removed.deletedCount}; students who must pick a new role: ${reset.modifiedCount}`);
  let q = 0;
  for (const item of buildQuestions()) {
    const res = await Question.updateOne({ skill: item.skill, text: item.text }, { $set: item }, { upsert: true });
    q += res.upsertedCount || 0;
  }
  let j = 0;
  for (const job of jobs) {
    const res = await Job.updateOne({ title: job.title, company: job.company }, { $setOnInsert: { ...job, isDemo: true, active: true } }, { upsert: true });
    j += res.upsertedCount || 0;
  }

  let password = process.env.SEED_DEFAULT_PASSWORD;
  let generated = false;
  if (!password) { password = `Demo-${crypto.randomBytes(5).toString('hex')}9`; generated = true; }
  const hash = await bcrypt.hash(password, 10);
  const demos = [
    { name: 'Demo Student', email: 'student@demo.local', role: 'student', collegeName: 'Demo Engineering College', department: 'AIML' },
    { name: 'Demo HR', email: 'hr@demo.local', role: 'hr', company: 'Demo Recruiters Pvt Ltd' },
    { name: 'Demo College Coordinator', email: 'college@demo.local', role: 'college', collegeName: 'Demo Engineering College' },
  ];
  const created = [];
  for (const d of demos) {
    const exists = await User.findOne({ email: d.email });
    if (!exists) { await User.create({ ...d, passwordHash: hash }); created.push(d.email); }
  }
  console.log(`Seed done: ${roles.length} roles, ${q} new questions, ${j} new demo jobs.`);
  if (created.length) {
    console.log('Demo accounts created:', created.join(', '));
    console.log(generated ? `Password for these demo accounts (shown once): ${password}` : 'Password = value of SEED_DEFAULT_PASSWORD in backend\\.env');
  } else console.log('Demo accounts already exist (passwords unchanged).');
  await mongoose.disconnect();
}

if (require.main === module) main().catch((e) => { console.error('Seed failed:', e.message); process.exit(1); });
module.exports = { main };
