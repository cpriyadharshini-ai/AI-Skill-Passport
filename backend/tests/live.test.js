// Unit tests for live jobs (mocked fetch, in-memory store; no network, no MongoDB).
const test = require('node:test');
const assert = require('node:assert/strict');
const { createLiveJobs, normalizeJob, buildUrl, stripHtml } = require('../src/services/liveJobsService');

function memoryStore(startUsage = 0) {
  const cache = new Map();
  let used = startUsage;
  return {
    getCache: async (k) => cache.get(k) || null,
    setCache: async (k, d) => { cache.set(k, { key: k, ...d }); },
    getUsage: async () => used,
    incUsage: async () => { used += 1; },
    peek: () => ({ used, cache }),
  };
}
const cfg = { appId: 'id', appKey: 'key', country: 'in', cacheHours: 24, callLimit: 25 };
const raw = (over = {}) => ({ id: 101, title: 'Front <strong>End</strong> Developer', description: 'Build UIs with <b>React</b> &amp; CSS', redirect_url: 'https://www.adzuna.in/land/ad/101', created: '2026-12-01T00:00:00Z', company: { display_name: 'Demo Corp' }, location: { display_name: 'Chennai, Tamil Nadu' }, salary_min: 300000, ...over });
const okFetch = (results, count) => { const f = async () => ({ status: 200, ok: true, json: async () => ({ count: count ?? results.length, results }) }); return f; };
const extract = async (texts) => texts.map((t) => (/react/i.test(t) ? [{ skill: 'React', mentions: 1 }, { skill: 'CSS', mentions: 1 }] : []));

test('stripHtml and normalizeJob clean text and drop unusable postings', () => {
  assert.equal(stripHtml('A <b>bold</b> &amp; plain'), 'A bold & plain');
  const j = normalizeJob(raw());
  assert.equal(j.title, 'Front End Developer'); assert.equal(j.company, 'Demo Corp'); assert.equal(j.description, 'Build UIs with React & CSS');
  assert.equal(normalizeJob(raw({ redirect_url: 'javascript:alert(1)' })), null, 'unsafe link dropped');
  assert.equal(normalizeJob(raw({ title: '' })), null);
  assert.equal(normalizeJob(raw({ company: undefined })).company, 'Company not stated');
});

test('buildUrl encodes the query and validates the country', () => {
  const u = buildUrl({ country: 'in', appId: 'a', appKey: 'b', what: 'front end developer', where: 'Chennai' });
  assert.ok(u.startsWith('https://api.adzuna.com/v1/api/jobs/in/search/1?'));
  assert.ok(u.includes('what=front+end+developer') && u.includes('where=Chennai') && u.includes('app_id=a'));
  assert.throws(() => buildUrl({ country: 'india', appId: 'a', appKey: 'b', what: 'x' }));
});

test('not configured => no call, clear message', async () => {
  let called = false;
  const svc = createLiveJobs({ fetchImpl: async () => { called = true; }, store: memoryStore(), cfg: { ...cfg, appId: '', appKey: '' }, extractSkills: extract });
  const r = await svc.search({ what: 'x' });
  assert.equal(r.configured, false); assert.equal(called, false); assert.match(r.message, /ADZUNA_APP_ID/);
});

test('fetch, extract skills, cache, then reuse the cache without another API call', async () => {
  const store = memoryStore();
  let calls = 0;
  const f = okFetch([raw(), raw({ id: 102, description: 'Sales role' })]);
  const svc = createLiveJobs({ fetchImpl: async (...a) => { calls += 1; return f(...a); }, store, cfg, extractSkills: extract });
  const first = await svc.search({ what: 'Front End Developer', where: 'Chennai' });
  assert.equal(first.cached, false); assert.equal(first.jobs.length, 2); assert.deepEqual(first.jobs[0].skills, ['React', 'CSS']); assert.deepEqual(first.jobs[1].skills, []);
  assert.deepEqual(first.usage, { used: 1, limit: 25 });
  const second = await svc.search({ what: 'front end developer', where: 'chennai' });
  assert.equal(second.cached, true); assert.equal(calls, 1); assert.equal(store.peek().used, 1);
});

test('expired cache triggers a new call; limit reached serves stale cache or errors', async () => {
  const store = memoryStore();
  let t = 1_000_000;
  const svc = createLiveJobs({ fetchImpl: okFetch([raw()]), store, cfg: { ...cfg, callLimit: 1 }, extractSkills: extract, now: () => t });
  await svc.search({ what: 'a' });
  t += 25 * 3600000; // cache expired but local limit (1) is used up
  const stale = await svc.search({ what: 'a' });
  assert.equal(stale.stale, true); assert.equal(stale.jobs.length, 1);
  await assert.rejects(svc.search({ what: 'never-searched' }), (e) => e.status === 429);
});

test('API errors become clean messages and never crash', async () => {
  const mk = (status) => createLiveJobs({ fetchImpl: async () => ({ status, ok: status < 400, json: async () => ({}) }), store: memoryStore(), cfg, extractSkills: extract });
  await assert.rejects(mk(401).search({ what: 'x' }), (e) => e.status === 502 && /keys/.test(e.message));
  await assert.rejects(mk(429).search({ what: 'x' }), (e) => e.status === 429);
  await assert.rejects(mk(500).search({ what: 'x' }), (e) => e.status === 502);
  const down = createLiveJobs({ fetchImpl: async () => { throw new Error('ECONNREFUSED'); }, store: memoryStore(), cfg, extractSkills: extract });
  await assert.rejects(down.search({ what: 'x' }), (e) => e.status === 502);
  const badJson = createLiveJobs({ fetchImpl: async () => ({ status: 200, ok: true, json: async () => { throw new Error('bad'); } }), store: memoryStore(), cfg, extractSkills: extract });
  await assert.rejects(badJson.search({ what: 'x' }), (e) => e.status === 502);
  await assert.rejects(createLiveJobs({ fetchImpl: okFetch([]), store: memoryStore(), cfg, extractSkills: extract }).search({ what: '  ' }), (e) => e.status === 400);
});

test('AI service down => jobs still returned, skillsAvailable false', async () => {
  const svc = createLiveJobs({ fetchImpl: okFetch([raw()]), store: memoryStore(), cfg, extractSkills: async () => { throw new Error('down'); } });
  const r = await svc.search({ what: 'x' });
  assert.equal(r.skillsAvailable, false); assert.equal(r.jobs.length, 1); assert.deepEqual(r.jobs[0].skills, []);
});
