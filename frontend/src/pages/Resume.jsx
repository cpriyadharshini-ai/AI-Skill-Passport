import React, { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Card, fmtDate, Loading, useLoad } from '../components/ui.jsx';
import ChartCanvas from '../components/ChartCanvas.jsx';

export default function Resume() {
  const { user } = useAuth();
  const prev = useLoad(() => api('/resume/me'));
  const roles = useLoad(() => api('/careers'));
  const [file, setFile] = useState(null);
  const [role, setRole] = useState(user.careerRole || '');
  const [jd, setJd] = useState('');
  const [tips, setTips] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  if (prev.loading || roles.loading) return <Loading />;
  const roleValue = roles.data.roles.some((x) => x.name === role) ? role : '';
  const roleInfo = roles.data.roles.find((x) => x.name === roleValue);
  const doc = prev.data && prev.data.resume;
  const r = doc && doc.result;

  const upload = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file); form.append('targetRole', roleValue); if (jd) form.append('jobDescription', jd); if (tips) form.append('includeAiTips', 'true');
      await api('/resume', { method: 'POST', form }); await prev.reload();
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };

  return (
    <>
      <h1>Resume Upload &amp; ATS Analysis</h1>
      <Alert>{err}</Alert>
      <Card title="Upload resume">
        <form onSubmit={upload}>
          <label>Resume file (PDF, DOCX, TXT, PNG, JPG - max 5 MB)<input type="file" required accept=".pdf,.docx,.txt,.png,.jpg,.jpeg" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
          <label>Target role<select value={roleValue} onChange={(e) => setRole(e.target.value)}><option value="">(none)</option>{roles.data.roles.map((x) => <option key={x.name}>{x.name}</option>)}</select></label>
          {roleInfo && <p className="muted">Keywords checked for this role: {roleInfo.skills.join(', ')}</p>}
          <label>Job description (optional - overrides role keywords)<textarea rows={4} value={jd} onChange={(e) => setJd(e.target.value)} /></label>
          <label className="inline"><input type="checkbox" checked={tips} onChange={(e) => setTips(e.target.checked)} />Ask Gemini for extra tips (needs GEMINI_API_KEY on the AI service)</label><br />
          <button className="btn" disabled={busy || !file}>{busy ? 'Analysing...' : 'Analyze resume'}</button>
        </form>
      </Card>
      {r && (<>
        <p className="muted">Last analysis: {doc.fileName} - {fmtDate(doc.updatedAt)} - text extracted via {r.extraction.method}</p>
        <div className="grid">
          <Card title="ATS-style score">
            <ChartCanvas type="doughnut" height={180} labels={['Score', 'Remaining']} datasets={[{ data: [r.ats.score, 100 - r.ats.score], backgroundColor: ['#2563eb', '#e5e7eb'] }]} options={{ cutout: '70%', plugins: { legend: { display: false } } }} />
            <div className="stat" style={{ textAlign: 'center' }}>{r.ats.score} / 100</div>
            <p className="muted">{r.ats.method}</p>
          </Card>
          <Card title="Score breakdown">
            <table><tbody>{r.ats.breakdown.map((b) => <tr key={b.name}><td>{b.name}<br /><span className="muted">{b.detail}</span></td><td>{b.earned}/{b.max}</td></tr>)}</tbody></table>
          </Card>
        </div>
        <div className="grid">
          <Card title="Keywords">
            <p><strong>Matched</strong></p><div className="chips">{r.ats.matched_keywords.map((k) => <span key={k}>{k}</span>)}</div>
            <p><strong>Missing for target</strong></p><div className="chips red">{r.ats.missing_keywords.map((k) => <span key={k}>{k}</span>)}</div>
            {r.ats.semantic_similarity !== null && <p className="muted">Semantic similarity {r.ats.semantic_similarity} ({r.ats.semantic_method})</p>}
          </Card>
          <Card title="Suggestions">{r.ats.suggestions.length ? <ul>{r.ats.suggestions.map((s) => <li key={s}>{s}</li>)}</ul> : <p>No issues found.</p>}
            {r.ai_tips && <Alert kind="info">{r.ai_tips.available ? r.ai_tips.tips : `Gemini tips unavailable: ${r.ai_tips.reason}`}</Alert>}</Card>
        </div>
        <Card title="Parsed details">
          <p><strong>Name:</strong> {r.parsed.name || '-'} &nbsp; <strong>Email:</strong> {r.parsed.contact.email || '-'} &nbsp; <strong>Phone:</strong> {r.parsed.contact.phone || '-'}</p>
          <p><strong>Sections found:</strong> {r.parsed.sections_found.join(', ') || 'none'} &nbsp; <strong>Projects:</strong> {r.parsed.projects_count} &nbsp; <strong>Internship mentioned:</strong> {r.parsed.experience.internship_mentioned ? 'yes' : 'no'} &nbsp; <strong>CGPA:</strong> {r.parsed.cgpa ?? '-'}</p>
          <p><strong>Listed in your Skills section</strong> <span className="muted">(dictionary matching; these are claims, not verification)</span></p>
          <div className="chips">{r.parsed.skills.filter((s) => s.in_skills_section).map((s) => <span key={s.skill}>{s.skill}</span>)}{!r.parsed.skills.some((s) => s.in_skills_section) && <em className="muted">none</em>}</div>
          <p><strong>Found in projects / summary (not in your Skills section)</strong> <span className="muted">- weaker evidence. If you genuinely use these, consider adding them to your Skills section. Check each one: a word can match by mistake.</span></p>
          <div className="chips">{r.parsed.skills.filter((s) => !s.in_skills_section).map((s) => <span key={s.skill} title={(s.found_in || []).join(', ')}>{s.skill}{s.found_in ? ` (${s.found_in.join(', ')})` : ''}</span>)}{!r.parsed.skills.some((s) => !s.in_skills_section) && <em className="muted">none</em>}</div>
          {r.parsed.education.length > 0 && <><p><strong>Education lines</strong></p><ul>{r.parsed.education.map((e) => <li key={e.line}>{e.line}</li>)}</ul></>}
          <p className="muted">Entities: {r.parsed.entities.method}</p>
        </Card>
        <Card title="Role classifier (ML)">
          {r.role_classifier.trained ? <p>Closest role: <strong>{r.role_classifier.predictions[0].role}</strong> (margin {r.role_classifier.predictions[0].score}){r.role_classifier.predictions[1] && <>, then {r.role_classifier.predictions[1].role}</>}</p> : <p className="muted">Not trained yet.</p>}
          <p className="muted">{r.role_classifier.note}</p>
        </Card>
      </>)}
    </>
  );
}
