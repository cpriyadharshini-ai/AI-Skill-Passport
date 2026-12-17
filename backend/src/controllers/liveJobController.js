const { env } = require('../config/env');
const { createLiveJobs } = require('../services/liveJobsService');
const store = require('../services/liveJobsStore');
const ai = require('../services/aiClient');
const { loadPassport } = require('../services/passportService');
const { skillSetsFromPassport, skillMatch } = require('../services/matchService');
const queries = require('../seed/liveJobQueries');
const v = require('../middleware/validate');
const { HttpError } = require('../services/httpError');

const live = createLiveJobs({
  store,
  cfg: { appId: env.adzunaAppId, appKey: env.adzunaAppKey, country: env.adzunaCountry, cacheHours: env.adzunaCacheHours, callLimit: env.adzunaCallLimit },
  extractSkills: async (texts) => (await ai.extractSkillsBatch(texts)).results,
});

exports.search = async (req, res) => {
  const role = v.str(req.query.role, { field: 'Role', required: false, max: 80 }) || req.user.careerRole || '';
  const custom = v.str(req.query.q, { field: 'Search', required: false, max: 80 });
  const what = custom || queries[role];
  if (!what) throw new HttpError(400, 'Choose a career role (or type a search) first.');
  const where = v.str(req.query.where, { field: 'Location', required: false, max: 80 }) || '';

  const out = await live.search({ what, where });
  if (!out.configured) return res.json(out);

  const { verified, supported } = skillSetsFromPassport(await loadPassport(req.user._id));
  const jobs = out.jobs.map((j) => ({ ...j, match: j.skills && j.skills.length ? skillMatch(j.skills, verified, supported) : null }))
    .sort((a, b) => (b.match ? b.match.verified_match_pct : -1) - (a.match ? a.match.verified_match_pct : -1)
      || new Date(b.postedAt || 0) - new Date(a.postedAt || 0));
  res.json({
    ...out, jobs, searchedFor: what, where, source: 'Adzuna', verifiedSkills: verified,
    notes: [
      'Postings come from Adzuna (an aggregator). Always confirm on the employer site; a posting may be expired.',
      'Required skills are detected from the short posting text using our 43-skill dictionary, so the match % is an estimate.',
      'You apply on the source site. Applications made there are not visible in this system.',
    ],
  });
};
