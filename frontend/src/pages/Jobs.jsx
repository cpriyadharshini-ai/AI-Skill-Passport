import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Badge, Bar, Card, fmtDate, Loading, useLoad } from '../components/ui.jsx';
import ChartCanvas from '../components/ChartCanvas.jsx';

function LiveJobs() {
  const { user } = useAuth();
  const careers = useLoad(() => api('/careers'));
  const [role, setRole] = useState(user.careerRole || '');
  const [where, setWhere] = useState('');
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const search = async () => {
    setErr(''); setBusy(true);
    try { setData(await api(`/jobs/live?role=${encodeURIComponent(role)}&where=${encodeURIComponent(where)}&q=${encodeURIComponent(q)}`)); }
    catch (e) { setErr(e.message); setData(null); } finally { setBusy(false); }
  };
  if (careers.loading) return <Loading />;
  const roleValue = careers.data && careers.data.roles.some((r) => r.name === role) ? role : '';

  return (
    <>
      <Alert kind="info">Live postings come from Adzuna, a job aggregator. Search only runs when you press the button (each new search uses one API call; repeat searches within 24 hours reuse saved results).</Alert>
      <Card title="Search live jobs">
        <div className="row">
          <label>Career role<select value={roleValue} onChange={(e) => setRole(e.target.value)}><option value="">(choose a role)</option>{careers.data.roles.map((r) => <option key={r.name}>{r.name}</option>)}</select></label>
          <label>Location (optional)<input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="e.g. Chennai" /></label>
        </div>
        <label>Search words (optional, replaces the role search)<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. python developer cognizant" /></label>
        <p className="muted">Company names in the search words are matched as text only; Adzuna does not guarantee that a given company's jobs are included.</p>
        <button className="btn" disabled={busy || (!roleValue && !q.trim())} onClick={search}>{busy ? 'Searching...' : 'Search live jobs'}</button>
      </Card>
      <Alert>{err}</Alert>
      {data && !data.configured && <Alert kind="warn">{data.message}</Alert>}
      {data && data.configured && (<>
        <p className="muted">
          Source: Adzuna - searched "{data.searchedFor}"{data.where ? ` in ${data.where}` : ''} - {data.total} postings found, showing {data.jobs.length} -
          {data.cached ? ` saved results from ${fmtDate(data.fetchedAt)}${data.stale ? ' (older than 24 hours; call limit reached)' : ''}` : ' fresh results'} -
          API calls used here: {data.usage.used}{data.usage.limit ? ` / ${data.usage.limit}` : ''}
        </p>
        {!data.skillsAvailable && <Alert kind="warn">The AI service was not reachable, so skills could not be detected and no match % is shown.</Alert>}
        <Alert kind="info"><ul style={{ margin: 0 }}>{data.notes.map((n) => <li key={n}>{n}</li>)}</ul></Alert>
        {!data.jobs.length && <p className="muted">No postings found. Try another role or remove the location.</p>}
        {data.jobs.map((j) => (
          <Card key={j.externalId} title={`${j.title} - ${j.company}`} actions={<a className="btn small" href={j.url} target="_blank" rel="noopener noreferrer">Apply on source site</a>}>
            <p className="muted">{[j.location, j.contract, j.postedAt ? `posted ${new Date(j.postedAt).toLocaleDateString()}` : null, j.salaryMin ? `salary from ${Math.round(j.salaryMin)}` : null].filter(Boolean).join(' - ')}</p>
            <p>{j.description}</p>
            {j.match ? (<>
              <div className="row"><div><span className="muted">Your verified skills match (estimate)</span><Bar pct={j.match.verified_match_pct} color="green" /></div><div><span className="muted">With supported evidence</span><Bar pct={j.match.evidence_match_pct} /></div></div>
              <div className="chips"><strong>Skills found in posting:&nbsp;</strong>{j.skills.map((s) => <span key={s}>{s}{j.match.matched_verified.includes(s) ? ' (verified)' : ''}</span>)}</div>
              {j.match.missing_skills.length > 0 && <div className="chips red"><strong>Not verified yet:&nbsp;</strong>{j.match.missing_skills.map((s) => <span key={s}>{s}</span>)}</div>}
            </>) : <p className="muted">No skills from our 43-skill dictionary were found in this short posting text, so no match % is shown.</p>}
          </Card>
        ))}
        <p className="muted">Jobs by Adzuna.</p>
      </>)}
    </>
  );
}

function PlatformJobs() {
  const { user, refresh } = useAuth();
  const rec = useLoad(() => api('/jobs/recommendations'));
  const apps = useLoad(() => api('/jobs/applications/me'));
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  if (rec.loading || apps.loading) return <Loading />;
  if (rec.error) return <Alert>{rec.error}</Alert>;
  const applied = new Set(apps.data.applications.map((a) => String(a.job && a.job._id)));
  const toggleEmails = async () => {
    setErr('');
    try { await api('/auth/me', { method: 'PATCH', body: { emailNotifications: user.emailNotifications === false } }); await refresh(); } catch (e) { setErr(e.message); }
  };
  const apply = async (id) => {
    setErr(''); setMsg('');
    try { await api(`/jobs/${id}/apply`, { method: 'POST' }); setMsg('Application sent. The recruiter can now view your passport.'); apps.reload(); } catch (e) { setErr(e.message); }
  };
  const top = rec.data.recommendations.slice(0, 8);
  return (
    <>
      <Alert kind="info">{rec.data.note} Engine: {rec.data.engine}. Sample jobs are demo data. Need more verified skills? <Link to="/assessments">Take assessments</Link>.</Alert>
      <Alert kind="ok">{msg}</Alert><Alert>{err}</Alert>
      {top.length > 0 && <Card title="Match overview"><ChartCanvas type="bar" labels={top.map((r) => r.job.title)} datasets={[{ label: 'Verified match %', data: top.map((r) => r.verified_match_pct), backgroundColor: '#16a34a' }, { label: 'Incl. supported evidence %', data: top.map((r) => r.evidence_match_pct), backgroundColor: '#93c5fd' }]} options={{ scales: { y: { min: 0, max: 100 } } }} /></Card>}
      {rec.data.recommendations.map((r) => (
        <Card key={r.job._id} title={`${r.rank}. ${r.job.title} - ${r.job.company}`} actions={applied.has(String(r.job._id)) ? <Badge value="applied" /> : <button className="btn small" onClick={() => apply(r.job._id)}>Apply</button>}>
          <p className="muted">{r.job.description} {r.job.location && `(${r.job.location})`}</p>
          <div className="row"><div><span className="muted">Verified match</span><Bar pct={r.verified_match_pct} color="green" /></div><div><span className="muted">With supported evidence</span><Bar pct={r.evidence_match_pct} /></div></div>
          <p><strong>Required:</strong> {r.job.requiredSkills.join(', ')}</p>
          {r.missing_skills.length > 0 && <div className="chips red"><strong>Missing verified skills:&nbsp;</strong>{r.missing_skills.map((s) => <span key={s}>{s}</span>)}</div>}
        </Card>
      ))}
      <Card title="My applications" actions={<label className="inline" style={{ margin: 0 }}><input type="checkbox" checked={user.emailNotifications !== false} onChange={toggleEmails} />Email me when a recruiter shortlists/rejects</label>}>
        {!apps.data.applications.length ? <p className="muted">None yet.</p> : <table><tbody>{apps.data.applications.map((a) => <tr key={a._id}><td>{a.job ? `${a.job.title} - ${a.job.company}` : '(job removed)'}</td><td><Badge value={a.status} /></td><td className="muted">verified match at apply: {a.matchAtApply && a.matchAtApply.verifiedPct}%</td></tr>)}</tbody></table>}
      </Card>
    </>
  );
}

export default function Jobs() {
  const [tab, setTab] = useState('live');
  return (
    <>
      <h1>Jobs</h1>
      <div className="no-print" style={{ marginBottom: 12 }}>
        <button className={`btn ${tab === 'live' ? '' : 'ghost'}`} onClick={() => setTab('live')}>Live jobs (Adzuna)</button>{' '}
        <button className={`btn ${tab === 'platform' ? '' : 'ghost'}`} onClick={() => setTab('platform')}>Platform jobs (apply here)</button>
      </div>
      {tab === 'live' ? <LiveJobs /> : <PlatformJobs />}
    </>
  );
}
