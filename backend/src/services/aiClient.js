// Calls the Python AI service. Failures become readable HTTP errors (503), never crashes.
const { env } = require('../config/env');
const { HttpError } = require('./httpError');

async function call(path, { method = 'POST', json, form, timeoutMs = 90000 } = {}) {
  const headers = {};
  if (env.aiServiceKey) headers['X-AI-Service-Key'] = env.aiServiceKey;
  let body;
  if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(`${env.aiServiceUrl}${path}`, { method, headers, body, signal: ctrl.signal });
  } catch (e) {
    throw new HttpError(503, 'AI service is not reachable. Start it with scripts\\start-ai.bat (see README).');
  } finally { clearTimeout(timer); }
  let data = null;
  try { data = await res.json(); } catch (e) { /* non-JSON */ }
  if (!res.ok) throw new HttpError(res.status === 401 ? 502 : (res.status >= 500 ? 502 : res.status), (data && data.error) || `AI service error (HTTP ${res.status}).`);
  return data;
}

function fileForm(file, fields = {}) {
  const form = new FormData();
  form.append('file', new Blob([file.buffer], { type: file.mimetype || 'application/octet-stream' }), file.originalname);
  Object.entries(fields).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') form.append(k, typeof v === 'string' ? v : JSON.stringify(v)); });
  return form;
}

module.exports = {
  analyzeResume: (file, fields) => call('/resume/analyze', { form: fileForm(file, fields) }),
  extractCertificate: (file) => call('/certificate/extract', { form: fileForm(file) }),
  extractSkillsBatch: (texts) => call('/skills/extract-batch', { json: { texts }, timeoutMs: 30000 }),
  matchJobs: (candidate, jobs) => call('/match/jobs', { json: { candidate, jobs } }),
  metrics: () => call('/metrics', { method: 'GET', timeoutMs: 15000 }),
  health: () => call('/health', { method: 'GET', timeoutMs: 5000 }),
};
