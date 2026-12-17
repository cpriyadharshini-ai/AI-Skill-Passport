// End-to-end smoke test. Start MongoDB + all three services first (scripts\start-all.bat) and run seed.
//   node tests\e2e-smoke.mjs            (Node 18+)
// It creates throw-away users. GitHub analysis is skipped (needs internet + rate limit).
const API = process.env.API_BASE || 'http://localhost:5000/api';
const PASS = `Smoke-${Math.random().toString(36).slice(2, 10)}9`;
let failures = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' - ' + extra : ''}`); if (!cond) failures += 1; };

async function call(path, { method = 'GET', body, form, token } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  let data = null; try { data = await res.json(); } catch { /* none */ }
  return { status: res.status, data };
}

const stamp = Date.now();
const health = await call('/health');
ok('health endpoint', health.status === 200 && health.data.database === 'connected', `ai=${health.data?.ai?.status || health.data?.ai?.error}`);

const reg = await call('/auth/register', { method: 'POST', body: { role: 'student', name: 'Smoke Student', email: `smoke${stamp}@example.com`, password: PASS, collegeName: 'Smoke College' } });
ok('student registers', reg.status === 201);
ok('duplicate email rejected', (await call('/auth/register', { method: 'POST', body: { role: 'student', name: 'X', email: `smoke${stamp}@example.com`, password: PASS } })).status === 409);
ok('weak password rejected', (await call('/auth/register', { method: 'POST', body: { name: 'X', email: `w${stamp}@example.com`, password: 'abc' } })).status === 400);
const login = await call('/auth/login', { method: 'POST', body: { email: `smoke${stamp}@example.com`, password: PASS } });
ok('login works', login.status === 200 && login.data.token);
ok('wrong password rejected', (await call('/auth/login', { method: 'POST', body: { email: `smoke${stamp}@example.com`, password: 'wrongpass1' } })).status === 401);
const t = login.data.token;
ok('protected route needs token', (await call('/passport/me')).status === 401);

const sel = await call('/careers/select', { method: 'PUT', token: t, body: { careerRole: 'Front End Development', claimedSkills: ['HTML', 'CSS'] } });
ok('career + skills saved', sel.status === 200);
ok('skill outside role rejected', (await call('/careers/select', { method: 'PUT', token: t, body: { careerRole: 'Front End Development', claimedSkills: ['Deep Learning'] } })).status === 400);

const start = await call('/assessments/HTML/start', { method: 'POST', token: t });
ok('assessment starts, answers hidden', start.status === 200 && start.data.questions.length === 5 && !('correctIndex' in start.data.questions[0]));
const sub = await call('/assessments/HTML/submit', { method: 'POST', token: t, body: { answers: start.data.questions.map((q) => ({ questionId: q.id, selected: 0 })) } });
ok('assessment graded', sub.status === 201 && typeof sub.data.score === 'number', `score=${sub.data?.score}`);
ok('immediate retake blocked (cooldown)', (await call('/assessments/HTML/submit', { method: 'POST', token: t, body: { answers: start.data.questions.map((q) => ({ questionId: q.id, selected: 0 })) } })).status === 429);
ok('unclaimed skill test blocked', (await call('/assessments/React/start', { method: 'POST', token: t })).status === 400);

const cert = await call('/certificates', { method: 'POST', token: t, form: (() => { const f = new FormData(); f.append('title', 'Self declared course'); f.append('skills', '["HTML"]'); return f; })() });
ok('certificate without official link stays self_declared', cert.status === 201 && cert.data.certificate.status === 'self_declared');

const form = new FormData();
form.append('file', new Blob([`Smoke Student\nsmoke@example.com +91 90000 00000\nSKILLS\nHTML, CSS, JavaScript, React, Git\nEDUCATION\nB.Tech AIML, Smoke College\nPROJECTS\nPortfolio\n- built with React\n${'Worked on web pages. '.repeat(40)}`], { type: 'text/plain' }), 'cv.txt');
form.append('targetRole', 'Front End Development');
const rs = await call('/resume', { method: 'POST', token: t, form });
ok('resume analysed by AI service', rs.status === 201 && rs.data.resume.result.ats.score > 0, rs.status === 503 ? 'AI service not running' : `score=${rs.data?.resume?.result?.ats?.score}`);

const pass = await call('/passport/me', { token: t });
ok('passport built with evidence lists', pass.status === 200 && Array.isArray(pass.data.passport.skills));
const rec = await call('/jobs/recommendations', { token: t });
ok('job recommendations returned', rec.status === 200 && rec.data.recommendations.length > 0, `engine=${rec.data?.engine}`);

const hr = await call('/auth/register', { method: 'POST', body: { role: 'hr', name: 'Smoke HR', email: `smokehr${stamp}@example.com`, password: PASS, company: 'Smoke Co' } });
ok('hr registers', hr.status === 201);
const h = hr.data.token;
ok('student cannot use HR route', (await call('/hr/stats', { token: t })).status === 403);
const job = await call('/jobs', { method: 'POST', token: h, body: { title: 'Smoke Job', company: 'Smoke Co', requiredSkills: ['HTML', 'CSS'] } });
ok('hr posts job', job.status === 201);
const jobId = job.data.job._id;
const sid = pass.data.passport.student.id;
ok('hr cannot open passport before apply/share', (await call(`/passport/student/${sid}`, { token: h })).status === 403);
ok('student applies', (await call(`/jobs/${jobId}/apply`, { method: 'POST', token: t })).status === 201);
ok('duplicate application rejected', (await call(`/jobs/${jobId}/apply`, { method: 'POST', token: t })).status === 409);
const cands = await call(`/hr/jobs/${jobId}/candidates`, { token: h });
ok('hr sees applicant with match', cands.status === 200 && cands.data.candidates.length === 1);
ok('hr can open applicant passport', (await call(`/passport/student/${sid}`, { token: h })).status === 200);

console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll smoke checks passed');
process.exit(failures ? 1 : 0);
