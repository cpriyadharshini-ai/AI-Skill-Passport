// Run: npm test   (uses Node's built-in test runner; no network, no MongoDB)
const test = require('node:test');
const assert = require('node:assert/strict');

const { gradeAttempt, levelFor } = require('../src/services/assessmentScoring');
const { skillMatch, rankJobs, skillSetsFromPassport } = require('../src/services/matchService');
const { analyzeUser, validateUsername } = require('../src/services/githubService');
const { verifyCertificate, buildVerificationUrl, nameMatches, trustedHosts } = require('../src/services/certificateService');
const { isPrivateIp } = require('../src/services/urlSafety');
const { buildPassport } = require('../src/services/passportBuilder');
const v = require('../src/middleware/validate');

// ---------- assessment scoring ----------
test('levelFor thresholds', () => {
  assert.equal(levelFor(100), 'strong'); assert.equal(levelFor(70), 'strong');
  assert.equal(levelFor(60), 'developing'); assert.equal(levelFor(50), 'developing');
  assert.equal(levelFor(40), 'weak'); assert.equal(levelFor(0), 'weak');
});

test('gradeAttempt scores, counts unanswered as wrong, rejects bad ids', () => {
  const qs = [{ _id: 'a', correctIndex: 1 }, { _id: 'b', correctIndex: 2 }, { _id: 'c', correctIndex: 0 }, { _id: 'd', correctIndex: 3 }, { _id: 'e', correctIndex: 1 }];
  const r = gradeAttempt(qs, [
    { questionId: 'a', selected: 1 }, { questionId: 'b', selected: 2 }, { questionId: 'c', selected: 0 },
    { questionId: 'd', selected: null }, { questionId: 'e', selected: 3 }]);
  assert.deepEqual([r.correct, r.total, r.score, r.level], [3, 5, 60, 'developing']);
  assert.throws(() => gradeAttempt(qs, [{ questionId: 'zzz', selected: 0 }]));
  assert.throws(() => gradeAttempt(qs, [{ questionId: 'a', selected: 1 }, { questionId: 'a', selected: 1 }]));
});

// ---------- matching ----------
test('skillMatch separates verified and supported evidence', () => {
  const m = skillMatch(['React', 'CSS', 'HTML', 'Git'], ['React', 'CSS'], ['HTML', 'React']);
  assert.equal(m.verified_match_pct, 50); assert.equal(m.evidence_match_pct, 75);
  assert.deepEqual(m.missing_skills, ['HTML', 'Git']);
  assert.equal(skillMatch([], ['x']).verified_match_pct, 0);
});

test('rankJobs orders by verified match', () => {
  const r = rankJobs([{ id: 1, title: 'A', required_skills: ['Python'] }, { id: 2, title: 'B', required_skills: ['React', 'CSS'] }], ['React', 'CSS'], []);
  assert.equal(r[0].job_id, '2'); assert.equal(r[0].rank, 1);
});

// ---------- github (mocked fetch) ----------
function mockGithub(routes) {
  return async (url) => {
    const path = url.replace('https://api.github.com', '');
    const key = Object.keys(routes).find((k) => path.startsWith(k));
    const r = key ? routes[key] : { status: 404, body: {} };
    return { status: r.status || 200, ok: (r.status || 200) < 400, headers: { get: (h) => (r.headers || {})[h.toLowerCase()] || null },
      json: async () => r.body, text: async () => (typeof r.body === 'string' ? r.body : JSON.stringify(r.body)) };
  };
}

test('github username validation', () => {
  assert.equal(validateUsername(' octocat '), 'octocat');
  for (const bad of ['', 'a--b', '-abc', 'has space', 'x'.repeat(40), 5]) assert.throws(() => validateUsername(bad));
});

test('github analysis builds evidence and ownership check', async () => {
  const now = new Date('2026-10-14T00:00:00Z');
  const fetchImpl = mockGithub({
    '/users/asha/repos': { body: [
      { name: 'shop', full_name: 'asha/shop', html_url: 'u1', description: 'MERN shop', fork: false, language: 'JavaScript', stargazers_count: 3, pushed_at: '2026-09-20T00:00:00Z', topics: ['react', 'mongodb'] },
      { name: 'fork1', full_name: 'asha/fork1', fork: true, pushed_at: '2026-09-21T00:00:00Z' },
      { name: 'ml-notes', full_name: 'asha/ml-notes', html_url: 'u2', description: '', fork: false, language: 'Jupyter Notebook', stargazers_count: 0, pushed_at: '2025-01-01T00:00:00Z', topics: [] }] },
    '/users/asha': { body: { login: 'asha', html_url: 'https://github.com/asha', bio: 'student asv-abc123', public_repos: 3, followers: 2, created_at: '2022-01-01T00:00:00Z' } },
    '/repos/asha/shop/languages': { body: { JavaScript: 9000, CSS: 1000 } },
    '/repos/asha/shop/readme': { body: 'Built with Express.js and MongoDB' },
    '/repos/asha/ml-notes/languages': { body: { 'Jupyter Notebook': 5000 } },
    '/repos/asha/ml-notes/readme': { status: 404, body: {} },
  });
  const a = await analyzeUser('asha', { fetchImpl, now, challenge: 'asv-abc123' });
  assert.equal(a.ownershipVerified, true);
  assert.equal(a.stats.originalRepos, 2); assert.equal(a.stats.forkedRepos, 1);
  assert.equal(a.stats.activityLevel, 'active');
  assert.equal(a.languages[0].name, 'JavaScript');
  const skills = Object.fromEntries(a.skillEvidence.map((e) => [e.skill, e]));
  assert.ok(skills.JavaScript && skills.React && skills.MongoDB && skills['Express.js'] && skills.Python);
  assert.ok(skills.CSS, 'CSS is 10% of shop bytes');
  const notOwner = await analyzeUser('asha', { fetchImpl, now, challenge: 'other-code' });
  assert.equal(notOwner.ownershipVerified, false);
});

test('github 404 and rate limit become clean errors', async () => {
  await assert.rejects(analyzeUser('ghostuser', { fetchImpl: mockGithub({}) }), (e) => e.status === 404);
  const limited = mockGithub({ '/users/': { status: 403, headers: { 'x-ratelimit-remaining': '0' }, body: {} } });
  await assert.rejects(analyzeUser('asha', { fetchImpl: limited }), (e) => e.status === 429);
  const down = async () => { throw new Error('ECONNREFUSED'); };
  await assert.rejects(analyzeUser('asha', { fetchImpl: down }), (e) => e.status === 502);
});

// ---------- certificates (mocked fetch + DNS) ----------
const publicDns = async () => [{ address: '104.18.0.1', family: 4 }];
const page = (text, status = 200, headers = {}) => async () => ({ status, ok: status < 400, headers: { get: (h) => headers[h.toLowerCase()] || null }, text: async () => `<html><body>${text}</body></html>` });

test('certificate: no link => self_declared (upload is not proof)', async () => {
  const r = await verifyCertificate({ title: 'X', holderName: 'Asha Kumar' }, { lookup: publicDns });
  assert.equal(r.status, 'self_declared');
});

test('certificate: official page with name + id => officially_verified', async () => {
  const r = await verifyCertificate({ verificationUrl: 'https://www.credly.com/badges/abc-123', credentialId: 'abc-123', holderName: 'Asha Kumar' },
    { fetchImpl: page('<h1>Awarded to Asha Kumar</h1> badge abc-123'), lookup: publicDns });
  assert.equal(r.status, 'officially_verified'); assert.equal(r.providerId, 'credly');
});

test('certificate: page without the name => page_found_unconfirmed (not verified)', async () => {
  const r = await verifyCertificate({ verificationUrl: 'https://www.udemy.com/certificate/UC-1/', holderName: 'Asha Kumar' },
    { fetchImpl: page('Some other person'), lookup: publicDns });
  assert.equal(r.status, 'page_found_unconfirmed');
});

test('certificate: 404, 403, unknown host, http, private IP, redirect to other host', async () => {
  const base = { holderName: 'Asha Kumar', credentialId: 'x1' };
  assert.equal((await verifyCertificate({ ...base, verificationUrl: 'https://www.credly.com/badges/x1' }, { fetchImpl: page('', 404), lookup: publicDns })).status, 'not_found');
  assert.equal((await verifyCertificate({ ...base, verificationUrl: 'https://www.credly.com/badges/x1' }, { fetchImpl: page('', 403), lookup: publicDns })).status, 'check_failed');
  assert.equal((await verifyCertificate({ ...base, verificationUrl: 'https://random-site.example/cert' }, { fetchImpl: page('Asha Kumar x1'), lookup: publicDns })).status, 'unsupported_provider');
  assert.equal((await verifyCertificate({ ...base, verificationUrl: 'http://www.credly.com/badges/x1' }, { lookup: publicDns })).status, 'check_failed');
  const priv = await verifyCertificate({ ...base, verificationUrl: 'https://www.credly.com/badges/x1' }, { fetchImpl: page('Asha Kumar x1'), lookup: async () => [{ address: '10.0.0.5', family: 4 }] });
  assert.equal(priv.status, 'check_failed');
  const redirect = await verifyCertificate({ ...base, verificationUrl: 'https://www.credly.com/badges/x1' },
    { fetchImpl: page('', 302, { location: 'https://evil.example/' }), lookup: publicDns });
  assert.equal(redirect.status, 'check_failed');
});

test('certificate: network failure is reported, not thrown', async () => {
  const r = await verifyCertificate({ verificationUrl: 'https://www.credly.com/badges/x1', holderName: 'A B' }, { fetchImpl: async () => { throw new Error('boom'); }, lookup: publicDns });
  assert.equal(r.status, 'check_failed');
});

test('certificate helpers', () => {
  assert.equal(buildVerificationUrl('credly', 'abc'), 'https://www.credly.com/badges/abc');
  assert.equal(buildVerificationUrl('freecodecamp', 'abc'), null);
  assert.ok(nameMatches('awarded to asha kumar today', 'Asha Kumar')); assert.ok(!nameMatches('asha only', 'Asha Kumar')); assert.ok(!nameMatches('x', ''));
  assert.ok(trustedHosts().has('www.credly.com'));
  for (const ip of ['127.0.0.1', '10.1.1.1', '192.168.0.1', '172.20.0.1', '169.254.1.1', '::1', 'fd00::1', '::ffff:10.0.0.1']) assert.ok(isPrivateIp(ip), ip);
  for (const ip of ['8.8.8.8', '104.18.0.1']) assert.ok(!isPrivateIp(ip), ip);
});

// ---------- passport ----------
test('passport keeps evidence types separate and statuses honest', () => {
  const user = { _id: 'u1', name: 'Asha', claimedSkills: ['React', 'CSS', 'Node.js', 'HTML'] };
  const role = { name: 'Full Stack Developer', skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js'] };
  const attempts = [{ skill: 'React', score: 80, level: 'strong', correct: 4, total: 5 }, { skill: 'CSS', score: 40, level: 'weak', correct: 2, total: 5 }];
  const github = { analysis: { username: 'asha', languages: [], stats: {}, skillEvidence: [{ skill: 'Node.js', repoCount: 2, sources: [] }, { skill: 'CSS', repoCount: 1, sources: [] }] } };
  const certs = [{ _id: 'c1', title: 'HTML Course', status: 'officially_verified', skills: ['HTML'] }, { _id: 'c2', title: 'Fake', status: 'self_declared', skills: ['Node.js'] }];
  const p = buildPassport({ user, role, latestAttempts: attempts, github, certificates: certs, resume: null });
  const st = Object.fromEntries(p.skills.map((s) => [s.skill, s.status]));
  assert.equal(st.React, 'verified');
  assert.equal(st.CSS, 'weak', 'a failed assessment is not overridden by repository evidence');
  assert.equal(st['Node.js'], 'supported', 'repo evidence only => supported, never verified');
  assert.equal(st.HTML, 'supported', 'official certificate only => supported');
  assert.equal(p.roleFit.verifiedPct, 20);
  const sets = skillSetsFromPassport(p);
  assert.deepEqual(sets.verified, ['React']);
  const plain = buildPassport({ user: { _id: 'u2', name: 'B', claimedSkills: ['Docker'] }, role: null, latestAttempts: [], github: null, certificates: [], resume: null });
  assert.equal(plain.skills[0].status, 'unverified');
});

// ---------- validators ----------
test('validators', () => {
  assert.equal(v.email(' A@B.com '), 'a@b.com');
  assert.throws(() => v.email('nope'));
  for (const bad of ['a@b.com(x)', '"a b"@c.com', 'a@b.com,c@d.com', 'a@b.com;c@d.com', 'a@b.c', '<a@b.com>', 'a@@b.com', 'a b@c.com']) assert.throws(() => v.email(bad), bad);
  for (const good of ['student@demo.local', 'priya.dharshini+test1@gmail.com', 'a_b-c@sub.example.co.in']) assert.equal(v.email(good), good.toLowerCase()); assert.throws(() => v.password('short1')); assert.throws(() => v.password('longpasswordnodigits'));
  assert.equal(v.password('abcdefg1'), 'abcdefg1');
  assert.deepEqual(v.stringArray(['a', 'a', 'b'], { field: 'x' }), ['a', 'b']);
  assert.throws(() => v.objectId('123')); assert.equal(v.objectId('a'.repeat(24)), 'a'.repeat(24));
});

// ---------- roles / question bank / AI taxonomy stay consistent ----------
test('10 roles; every role skill has a full question bank and exists in the AI taxonomy', () => {
  const fs = require('fs');
  const path = require('path');
  const roles = require('../src/seed/roles');
  const { buildQuestions } = require('../src/seed/buildQuestions');
  const taxonomy = fs.readFileSync(path.join(__dirname, '../../ai-service/asv_ai/taxonomy.py'), 'utf8');
  assert.equal(roles.length, 10);
  assert.equal(new Set(roles.map((r) => r.name)).size, 10);
  const qs = buildQuestions();
  const perSkill = {};
  qs.forEach((q) => { perSkill[q.skill] = (perSkill[q.skill] || 0) + 1; });
  for (const q of qs) {
    assert.equal(q.options.length, 4); assert.equal(new Set(q.options).size, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
  }
  for (const r of roles) {
    assert.ok(taxonomy.includes(`"${r.name}": [`), `AI ROLE_SKILLS missing role ${r.name}`);
    for (const skill of r.skills) {
      assert.ok((perSkill[skill] || 0) >= 5, `${r.name}: no question bank for ${skill}`);
      assert.ok(taxonomy.includes(`"${skill}": [`), `AI taxonomy missing skill ${skill}`);
    }
  }
});
