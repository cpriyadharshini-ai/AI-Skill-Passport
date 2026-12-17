import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Alert, Badge, Card, fmtDate, Loading, useLoad } from '../components/ui.jsx';
import ChartCanvas, { PALETTE } from '../components/ChartCanvas.jsx';

export default function Github() {
  const { data, loading, reload } = useLoad(() => api('/github/me'));
  const [username, setUsername] = useState('');
  const [code, setCode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (data && data.analysis) setUsername(data.analysis.username); }, [data]);
  if (loading) return <Loading />;
  const a = data && data.analysis;

  const analyze = async () => {
    setErr(''); setBusy(true);
    try { await api('/github/analyze', { method: 'POST', body: { username } }); await reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const getCode = async () => { setErr(''); try { setCode((await api('/github/challenge')).code); } catch (e) { setErr(e.message); } };

  return (
    <>
      <h1>GitHub Repository Analysis</h1>
      <Alert>{err}</Alert>
      <Card title="Public profile">
        <label>GitHub username<input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. octocat" /></label>
        <div className="row" style={{ alignItems: 'center' }}>
          <button className="btn" disabled={busy || !username} onClick={analyze}>{busy ? 'Analysing (can take ~20s)...' : 'Analyze public repositories'}</button>
          <button className="btn ghost" onClick={getCode}>Get ownership code</button>
        </div>
        {code && <Alert kind="info">Put <strong>{code}</strong> in your public GitHub profile bio, save it, then press Analyze. This proves the account is yours. Remove it afterwards.</Alert>}
        <p className="muted">Only public data is used. Without the ownership code the username is just claimed.</p>
      </Card>
      {a && (<>
        <Card title={`@${a.username}`} actions={a.ownershipVerified ? <Badge value="verified" /> : <span className="badge grey">Ownership not verified</span>}>
          <div className="grid">
            <div><div className="stat">{a.stats.originalRepos}</div><span className="muted">original repos ({a.stats.forkedRepos} forks)</span></div>
            <div><div className="stat">{a.stats.totalStars}</div><span className="muted">stars</span></div>
            <div><Badge value={a.stats.activityLevel} /><br /><span className="muted">{a.stats.reposPushedLast90Days} repos pushed in 90 days</span></div>
            <div><div className="stat">{a.stats.readmeCoverage}</div><span className="muted">analysed repos with README</span></div>
          </div>
          <p className="muted">Analysed {fmtDate(a.analyzedAt)}</p>
        </Card>
        {a.warnings.length > 0 && <Alert kind="warn">{a.warnings.join(' ')}</Alert>}
        <div className="grid">
          <Card title="Languages (by code bytes)">{a.languages.length ? <ChartCanvas type="doughnut" labels={a.languages.map((l) => l.name)} datasets={[{ data: a.languages.map((l) => l.pct), backgroundColor: PALETTE }]} /> : <p className="muted">No language data.</p>}</Card>
          <Card title="Skill evidence from repositories">
            {a.skillEvidence.length ? <table><tbody>{a.skillEvidence.map((e) => <tr key={e.skill}><td><strong>{e.skill}</strong></td><td>{e.repoCount} repo(s)<br /><span className="muted">{e.sources.map((s) => `${s.repo}: ${s.detail}`).join('; ')}</span></td></tr>)}</tbody></table> : <p className="muted">No skills detected.</p>}
          </Card>
        </div>
        <Card title="Repositories analysed">
          <table><thead><tr><th>Name</th><th>Language</th><th>Stars</th><th>README</th><th>Last push</th></tr></thead>
            <tbody>{a.repos.map((r) => <tr key={r.name}><td><a href={r.url} target="_blank" rel="noreferrer">{r.name}</a><br /><span className="muted">{r.description}</span></td><td>{r.language || '-'}</td><td>{r.stars}</td><td>{r.hasReadme ? `${r.readmeChars} chars` : 'none'}</td><td>{fmtDate(r.pushedAt)}</td></tr>)}</tbody></table>
        </Card>
        <Card title="Limitations"><ul>{a.limitations.map((l) => <li key={l} className="muted">{l}</li>)}</ul></Card>
      </>)}
    </>
  );
}
