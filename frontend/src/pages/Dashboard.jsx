import React from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Alert, Badge, Card, fmtDate, Loading, useLoad } from '../components/ui.jsx';
import ChartCanvas, { PALETTE } from '../components/ChartCanvas.jsx';

export default function Dashboard() {
  const { data, error, loading } = useLoad(() => api('/passport/me'));
  const apps = useLoad(() => api('/jobs/applications/me'));
  if (loading) return <Loading />;
  if (error) return <Alert>{error}</Alert>;
  const p = data.passport;
  const assessed = p.skills.filter((s) => s.evidence.assessment);
  const counts = ['verified', 'developing', 'weak', 'supported', 'unverified'].map((k) => p.summary[k].length);
  return (
    <>
      <h1>Welcome, {p.student.name}</h1>
      {!p.student.careerRole && <Alert kind="info">Start by choosing your career role in <Link to="/career">Career &amp; Skills</Link>.</Alert>}
      <div className="grid">
        <Card title="Career role"><div className="stat" style={{ fontSize: '1.2rem' }}>{p.student.careerRole || 'Not selected'}</div></Card>
        <Card title="Verified skills"><div className="stat">{p.summary.verified.length}</div><span className="muted">of {p.skills.length} tracked skills</span></Card>
        <Card title="Resume ATS score"><div className="stat">{p.resume ? p.resume.atsScore : '-'}</div><span className="muted">{p.resume ? 'rule-based heuristic' : 'upload a resume'}</span></Card>
        <Card title="GitHub activity">{p.github ? <Badge value={p.github.stats.activityLevel} /> : <span className="muted">not analysed</span>}</Card>
      </div>
      <div className="grid">
        <Card title="Assessment scores">
          {assessed.length ? <ChartCanvas type="bar" labels={assessed.map((s) => s.skill)} datasets={[{ label: 'Score %', data: assessed.map((s) => s.evidence.assessment.score), backgroundColor: assessed.map((s) => (s.status === 'verified' ? '#16a34a' : s.status === 'developing' ? '#f59e0b' : '#dc2626')) }]} options={{ scales: { y: { min: 0, max: 100 } }, plugins: { legend: { display: false } } }} /> : <p className="muted">No assessments taken yet. <Link to="/assessments">Take one</Link>.</p>}
        </Card>
        <Card title="Skill status mix">
          {p.skills.length ? <ChartCanvas type="doughnut" labels={['Verified', 'Developing', 'Weak', 'Supported', 'Unverified']} datasets={[{ data: counts, backgroundColor: ['#16a34a', '#f59e0b', '#dc2626', '#2563eb', '#9ca3af'] }]} /> : <p className="muted">Claim skills first.</p>}
        </Card>
        {p.github && <Card title="GitHub languages"><ChartCanvas type="doughnut" labels={p.github.languages.map((l) => l.name)} datasets={[{ data: p.github.languages.map((l) => l.pct), backgroundColor: PALETTE }]} /></Card>}
      </div>
      <Card title="My applications" actions={<Link to="/jobs">Open Jobs</Link>}>
        {apps.loading ? <span className="muted">Loading...</span> : apps.error ? <span className="muted">Could not load applications.</span>
          : !apps.data.applications.length ? <p className="muted">No applications yet. Apply to a platform job in <Link to="/jobs">Jobs</Link>.</p>
          : <table><tbody>{apps.data.applications.slice(0, 5).map((a) => (
            <tr key={a._id} style={a.status === 'shortlisted' ? { background: '#f0fdf4' } : undefined}>
              <td>{a.job ? `${a.job.title} - ${a.job.company}` : '(job removed)'}</td>
              <td><Badge value={a.status} /></td>
              <td className="muted">updated {fmtDate(a.updatedAt)}</td>
            </tr>))}</tbody></table>}
      </Card>
      {p.roleFit && <Card title={`Role fit: ${p.roleFit.role}`}><p>{p.roleFit.verifiedCount} of {p.roleFit.requiredSkills.length} required skills verified ({p.roleFit.verifiedPct}%).</p>{p.roleFit.notYetAssessed.length > 0 && <p className="muted">Not yet assessed: {p.roleFit.notYetAssessed.join(', ')}</p>}</Card>}
    </>
  );
}
