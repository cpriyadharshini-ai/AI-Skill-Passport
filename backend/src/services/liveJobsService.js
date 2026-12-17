// Live job postings from the Adzuna API (an aggregator). Pure logic: fetch, cache store and skill extractor are injected,
// so it is unit-tested with mocks. Not tested against the real Adzuna API in the build environment.
const { HttpError } = require('./httpError');

const API_BASE = 'https://api.adzuna.com/v1/api/jobs';

function stripHtml(s) {
  return String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
}

function safeUrl(u) {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.toString() : null;
  } catch (e) { return null; }
}

function normalizeJob(raw) {
  if (!raw || raw.id === undefined || !raw.title) return null;
  const url = safeUrl(raw.redirect_url);
  if (!url) return null; // without a link the student cannot apply, so skip it
  const num = (n) => (Number.isFinite(n) ? n : null);
  return {
    externalId: String(raw.id),
    title: stripHtml(raw.title).slice(0, 160),
    company: stripHtml(raw.company && raw.company.display_name) || 'Company not stated',
    location: stripHtml(raw.location && raw.location.display_name),
    description: stripHtml(raw.description).slice(0, 600),
    url,
    postedAt: raw.created || null,
    salaryMin: num(raw.salary_min),
    salaryMax: num(raw.salary_max),
    contract: raw.contract_time || raw.contract_type || null,
    category: (raw.category && raw.category.label) || null,
    skills: [],
  };
}

function buildUrl({ country, appId, appKey, what, where, page = 1, perPage = 15, maxDaysOld = 30 }) {
  if (!/^[a-z]{2}$/.test(country)) throw new HttpError(500, 'ADZUNA_COUNTRY must be a 2-letter country code such as "in".');
  const p = new URLSearchParams({ app_id: appId, app_key: appKey, results_per_page: String(perPage), what, 'content-type': 'application/json' });
  if (where) p.set('where', where);
  if (maxDaysOld) p.set('max_days_old', String(maxDaysOld));
  return `${API_BASE}/${country}/search/${page}?${p.toString()}`;
}

function createLiveJobs({ fetchImpl = fetch, store, cfg, extractSkills, now = () => Date.now() }) {
  const configured = () => Boolean(cfg.appId && cfg.appKey);
  const usage = async () => ({ used: await store.getUsage(), limit: cfg.callLimit });

  async function search({ what, where = '' }) {
    if (!configured()) {
      return { configured: false, jobs: [], message: 'Live jobs are not set up. Add ADZUNA_APP_ID and ADZUNA_APP_KEY to backend/.env and restart the backend.' };
    }
    what = String(what || '').trim();
    where = String(where || '').trim();
    if (!what) throw new HttpError(400, 'Choose a career role or type what to search for.');
    const key = `${cfg.country}|${what.toLowerCase()}|${where.toLowerCase()}`;

    const cached = await store.getCache(key);
    const fresh = cached && now() - new Date(cached.fetchedAt).getTime() < cfg.cacheHours * 3600000;
    if (fresh) return { configured: true, cached: true, stale: false, fetchedAt: cached.fetchedAt, total: cached.total, skillsAvailable: cached.skillsAvailable, jobs: cached.jobs, usage: await usage() };

    const u = await usage();
    if (cfg.callLimit > 0 && u.used >= cfg.callLimit) {
      if (cached) return { configured: true, cached: true, stale: true, fetchedAt: cached.fetchedAt, total: cached.total, skillsAvailable: cached.skillsAvailable, jobs: cached.jobs, usage: u };
      throw new HttpError(429, `Local Adzuna call limit reached (${u.used}/${u.limit}). Raise ADZUNA_CALL_LIMIT after upgrading your Adzuna plan.`);
    }

    await store.incUsage();
    let res;
    try {
      res = await fetchImpl(buildUrl({ country: cfg.country, appId: cfg.appId, appKey: cfg.appKey, what, where }), { headers: { Accept: 'application/json' } });
    } catch (e) {
      throw new HttpError(502, 'Could not reach Adzuna. Check your internet connection and try again.');
    }
    if (res.status === 401 || res.status === 403) throw new HttpError(502, 'Adzuna rejected the keys or the plan limit is over. Check ADZUNA_APP_ID / ADZUNA_APP_KEY in backend/.env and the Stats page on developer.adzuna.com.');
    if (res.status === 429) throw new HttpError(429, 'Adzuna rate limit reached. Try again later.');
    if (!res.ok) throw new HttpError(502, `Adzuna returned HTTP ${res.status}.`);
    let data;
    try { data = await res.json(); } catch (e) { throw new HttpError(502, 'Adzuna returned an unreadable response.'); }

    const jobs = (Array.isArray(data.results) ? data.results : []).map(normalizeJob).filter(Boolean);
    let skillsAvailable = true;
    try {
      const lists = jobs.length ? await extractSkills(jobs.map((j) => `${j.title}. ${j.description}`)) : [];
      jobs.forEach((j, i) => { j.skills = (lists[i] || []).map((s) => s.skill); });
    } catch (e) {
      skillsAvailable = false; // AI service down: jobs are still shown, without skill matching
    }
    const doc = { query: what, where, fetchedAt: new Date(now()), total: Number.isFinite(data.count) ? data.count : jobs.length, skillsAvailable, jobs };
    await store.setCache(key, doc);
    return { configured: true, cached: false, stale: false, fetchedAt: doc.fetchedAt, total: doc.total, skillsAvailable, jobs, usage: await usage() };
  }

  return { search, configured };
}

module.exports = { createLiveJobs, normalizeJob, buildUrl, stripHtml };
