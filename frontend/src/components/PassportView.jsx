import React from 'react';
import { Alert, Badge, Card, fmtDate } from './ui.jsx';
import ChartCanvas from './ChartCanvas.jsx';

export default function PassportView({ passport: p }) {
  const assessed = p.skills.filter((s) => s.evidence.assessment);
  return (
    <>
      <Card title="Digital Skill Passport">
        <h2 style={{ margin: 0 }}>{p.student.name}</h2>
        <p className="muted">{p.student.careerRole || 'No career role'}{p.student.collegeName ? ` - ${p.student.collegeName}` : ''} - generated {fmtDate(p.generatedAt)}</p>
        {p.roleFit && <p>Role fit: <strong>{p.roleFit.verifiedCount}/{p.roleFit.requiredSkills.length}</strong> required skills verified ({p.roleFit.verifiedPct}%)</p>}
        <div className="chips"><strong>Verified:&nbsp;</strong>{p.summary.verified.map((s) => <span key={s}>{s}</span>)}{!p.summary.verified.length && <em className="muted">none</em>}</div>
        <div className="chips red"><strong>Weak / developing:&nbsp;</strong>{[...p.summary.weak, ...p.summary.developing].map((s) => <span key={s}>{s}</span>)}{!(p.summary.weak.length + p.summary.developing.length) && <em className="muted">none</em>}</div>
      </Card>
      <Card title="Skill evidence (kept separate)">
        <table>
          <thead><tr><th>Skill</th><th>Status</th><th>Self-declared</th><th>Assessment</th><th>Resume</th><th>GitHub repos</th><th>Certificates</th></tr></thead>
          <tbody>{p.skills.map((s) => (
            <tr key={s.skill}><td><strong>{s.skill}</strong><br /><span className="muted">{s.reason}</span></td><td><Badge value={s.status} /></td>
              <td>{s.evidence.selfDeclared ? 'yes' : '-'}</td>
              <td>{s.evidence.assessment ? `${s.evidence.assessment.score}%` : '-'}</td>
              <td>{s.evidence.resumeMention ? 'mentioned' : '-'}</td>
              <td>{s.evidence.repository ? s.evidence.repository.repoCount : '-'}</td>
              <td>{s.evidence.certificates.length ? s.evidence.certificates.map((c) => <div key={c.id}><Badge value={c.status} /></div>) : '-'}</td></tr>
          ))}</tbody>
        </table>
        {!p.skills.length && <p className="muted">No skills tracked yet.</p>}
      </Card>
      {assessed.length > 0 && <Card title="Assessment chart"><ChartCanvas type="bar" labels={assessed.map((s) => s.skill)} datasets={[{ label: 'Score %', data: assessed.map((s) => s.evidence.assessment.score), backgroundColor: '#2563eb' }]} options={{ scales: { y: { min: 0, max: 100 } }, plugins: { legend: { display: false } } }} /></Card>}
      <div className="grid">
        <Card title="GitHub">{p.github ? (<><p>@{p.github.username} {p.github.ownershipVerified ? <Badge value="verified" /> : <span className="badge grey">ownership not verified</span>}</p><p>{p.github.stats.originalRepos} original repos, activity: <Badge value={p.github.stats.activityLevel} /></p><p className="muted">Top languages: {p.github.languages.map((l) => `${l.name} ${l.pct}%`).join(', ')}</p></>) : <p className="muted">Not analysed.</p>}</Card>
        <Card title="Resume">{p.resume ? (<><p>ATS-style score: <strong>{p.resume.atsScore}</strong></p><p className="muted">{p.resume.skillCount} skills found, {p.resume.projectsCount} projects{p.resume.missingKeywords && p.resume.missingKeywords.length ? `, missing: ${p.resume.missingKeywords.join(', ')}` : ''}</p></>) : <p className="muted">No resume analysed.</p>}</Card>
        <Card title="Certificates">{p.certificates.length ? p.certificates.map((c) => <p key={c.id}>{c.title} <Badge value={c.status} /></p>) : <p className="muted">None.</p>}</Card>
      </div>
      <Alert kind="info"><strong>How to read this passport</strong><ul style={{ margin: '4px 0 0' }}>{p.legend.map((l) => <li key={l}>{l}</li>)}</ul></Alert>
    </>
  );
}
