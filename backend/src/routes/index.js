const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireAuth, requireRole } = require('../middleware/auth');
const wrap = require('../middleware/asyncHandler');
const { resumeUpload, certUpload } = require('../middleware/upload');
const auth = require('../controllers/authController');
const career = require('../controllers/careerController');
const assess = require('../controllers/assessmentController');
const gh = require('../controllers/githubController');
const cert = require('../controllers/certificateController');
const resume = require('../controllers/resumeController');
const passport = require('../controllers/passportController');
const jobs = require('../controllers/jobController');
const liveJobs = require('../controllers/liveJobController');
const hr = require('../controllers/hrController');
const college = require('../controllers/collegeController');
const metrics = require('../controllers/metricsController');

const router = express.Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again in 15 minutes.' } });
const heavyLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many analysis requests this hour.' } });
const student = [requireAuth, requireRole('student')];
const hrOnly = [requireAuth, requireRole('hr')];

router.get('/health', wrap(metrics.health));

// auth
router.post('/auth/register', authLimiter, wrap(auth.register));
router.post('/auth/login', authLimiter, wrap(auth.login));
router.get('/auth/me', requireAuth, wrap(auth.me));
router.patch('/auth/me', requireAuth, wrap(auth.updateMe));

// career + assessments (student)
router.get('/careers', requireAuth, wrap(career.list));
router.put('/careers/select', ...student, wrap(career.select));
router.get('/assessments/skills', ...student, wrap(assess.skills));
router.get('/assessments/results', ...student, wrap(assess.results));
router.post('/assessments/:skill/start', ...student, wrap(assess.start));
router.post('/assessments/:skill/submit', ...student, wrap(assess.submit));

// github
router.get('/github/challenge', ...student, wrap(gh.challenge));
router.post('/github/analyze', ...student, heavyLimiter, wrap(gh.analyze));
router.get('/github/me', ...student, wrap(gh.mine));

// certificates
router.get('/certificates/providers', ...student, wrap(cert.providers));
router.get('/certificates', ...student, wrap(cert.list));
router.post('/certificates/extract', ...student, heavyLimiter, certUpload.single('file'), wrap(cert.extract));
router.post('/certificates', ...student, heavyLimiter, certUpload.single('file'), wrap(cert.create));
router.post('/certificates/:id/reverify', ...student, heavyLimiter, wrap(cert.reverify));
router.delete('/certificates/:id', ...student, wrap(cert.remove));

// resume
router.post('/resume', ...student, heavyLimiter, resumeUpload.single('file'), wrap(resume.upload));
router.get('/resume/me', ...student, wrap(resume.mine));

// passport
router.get('/passport/me', ...student, wrap(passport.mine));
router.patch('/passport/sharing', ...student, wrap(passport.setSharing));
router.get('/passport/student/:studentId', requireAuth, requireRole('hr', 'college'), wrap(passport.forStudent));

// jobs
router.get('/jobs', requireAuth, wrap(jobs.list));
router.get('/jobs/skill-options', ...hrOnly, wrap(jobs.skillOptions));
router.get('/jobs/live', ...student, heavyLimiter, wrap(liveJobs.search));
router.get('/jobs/recommendations', ...student, wrap(jobs.recommendations));
router.get('/jobs/applications/me', ...student, wrap(jobs.myApplications));
router.get('/jobs/mine', ...hrOnly, wrap(jobs.mine));
router.post('/jobs', ...hrOnly, wrap(jobs.create));
router.patch('/jobs/:id', ...hrOnly, wrap(jobs.update));
router.post('/jobs/:id/apply', ...student, wrap(jobs.apply));

// HR
router.get('/hr/stats', ...hrOnly, wrap(hr.stats));
router.get('/hr/compare', ...hrOnly, wrap(hr.compare));
router.get('/hr/jobs/:jobId/candidates', ...hrOnly, wrap(hr.candidates));
router.patch('/hr/applications/:id', ...hrOnly, wrap(hr.updateApplication));

// college (optional module, see controller header)
router.get('/college/overview', requireAuth, requireRole('college'), wrap(college.overview));

// model performance monitoring
router.get('/metrics/model', requireAuth, requireRole('hr', 'college'), wrap(metrics.model));

module.exports = router;
