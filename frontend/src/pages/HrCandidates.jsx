import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Alert, Badge, Bar, Card, Loading, useLoad } from '../components/ui.jsx';
import ChartCanvas from '../components/ChartCanvas.jsx';

export default function HrCandidates() {
  const { jobId } = useParams();
  const [filters, setFilters] = useState({ minMatch: 0, skill: '', includeShared: false });
  const [draftMin, setDraftMin] = useState('0');
  // wait until the HR stops typing before asking the server (avoids many requests and out-of-order results)
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (String(f.minMatch) === draftMin ? f : { ...f, minMatch: draftMin })), 400);
    return () => clearTimeout(t);
  }, [draftMin]);
  const qs = `minMatch=${filters.minMatch}&skill=${encodeURIComponent(filters.skill)}&includeShared=${filters.includeShared}`;
  const { data, error, loading, reload } = useLoad(() => api(`/hr/jobs/${jobId}/candidates?${qs}`), [jobId, qs]);
  const [sel, setSel] = useState([]);
  const [cmp, setCmp] = useState(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  if (loading && !data) return <Loading />;
  if (error) return <Alert>{error}</Alert>;
  const { job, candidates } = data;
  const total = data.counts ? data.counts.beforeFilters : candidates.length;
  const active = [Number(filters.minMatch) > 0 && `min verified match ${filters.minMatch}%`, filters.skill && `must have verified ${filters.skill}`, filters.includeShared && 'including students who shared their passport'].filter(Boolean);
  const resetFilters = () => { setFilters({ minMatch: 0, skill: '', includeShared: false }); setDraftMin('0'); };

  const setStatus = async (id, status) => {
    setErr(''); setNote('');
    try {
      const d = await api(`/hr/applications/${id}`, { method: 'PATCH', body: { status } });
      setNote(`Status set to ${status}. Email to student: ${d.email.status}${d.email.reason ? ` - ${d.email.reason}` : ''}`);
      reload();
    } catch (e) { setErr(e.message); }
  };
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 4 ? [...s, id] : s));
  const compare = async () => { setErr(''); try { setCmp((await api(`/hr/compare?ids=${sel.join(',')}&jobId=${jobId}`)).candidates); } catch (e) { setErr(e.message); } };

  return (
    <>
      <h1>Candidates for {job.title}</h1>
      <p className="muted">Required: {job.requiredSkills.join(', ')}. Match % uses only assessment-verified skills; "with evidence" also counts repo/certificate-supported skills.</p>
      <Alert>{err}</Alert><Alert kind="info">{note}</Alert>
      <Card title="Filters">
        <div className="row">
          <label>Min verified match %<input type="number" min="0" max="100" value={draftMin} onChange={(e) => setDraftMin(e.target.value)} /></label>
          <label>Must have verified skill<select value={filters.skill} onChange={(e) => setFilters({ ...filters, skill: e.target.value })}><option value="">(any)</option>{job.requiredSkills.map((s) => <option key={s}>{s}</option>)}</select></label>
        </div>
        <label className="inline"><input type="checkbox" checked={filters.includeShared} onChange={(e) => setFilters({ ...filters, includeShared: e.target.checked })} />Also include students who shared their passport (did not apply)</label>
        <p className="muted" style={{ marginBottom: 0 }}>
          {loading ? 'Updating...' : `Showing ${candidates.length} of ${total} candidates`}{active.length ? ` - filters applied: ${active.join('; ')}` : ' - no filters applied'}
          {active.length > 0 && <> <button className="btn small ghost" onClick={resetFilters}>Reset filters</button></>}
        </p>
        {!loading && candidates.length === 0 && total > 0 && <Alert kind="warn">No candidate matches these filters. Lower the minimum match or choose another skill.</Alert>}
      </Card>
      {candidates.length > 0 && <Card title="Verified match by candidate"><ChartCanvas type="bar" labels={candidates.map((c) => c.name)} datasets={[{ label: 'Verified %', data: candidates.map((c) => c.match.verified_match_pct), backgroundColor: '#16a34a' }, { label: 'With evidence %', data: candidates.map((c) => c.match.evidence_match_pct), backgroundColor: '#93c5fd' }]} options={{ scales: { y: { min: 0, max: 100 } } }} /></Card>}
      <Card title={`Candidates (${candidates.length})`} actions={<button className="btn small" disabled={sel.length < 2} onClick={compare}>Compare selected ({sel.length})</button>}>
        {!candidates.length ? <p className="muted">No candidates match these filters.</p> : (
          <table>
            <thead><tr><th /><th>Candidate</th><th>Verified match</th><th>Missing</th><th>ATS</th><th>GitHub</th><th>Status</th><th /></tr></thead>
            <tbody>{candidates.map((c) => (
              <tr key={c.studentId}>
                <td><input type="checkbox" checked={sel.includes(c.studentId)} onChange={() => toggle(c.studentId)} /></td>
                <td><strong>{c.name}</strong><br /><span className="muted">{c.collegeName || ''} {c.source === 'shared' ? '(shared passport)' : ''}</span></td>
                <td style={{ minWidth: 130 }}><Bar pct={c.match.verified_match_pct} color="green" /><span className="muted">with evidence {c.match.evidence_match_pct}%</span></td>
                <td className="muted">{c.match.missing_skills.join(', ') || '-'}</td>
                <td>{c.atsScore ?? '-'}</td>
                <td>{c.githubActivity ? <Badge value={c.githubActivity} /> : '-'}</td>
                <td>{c.applicationStatus ? <Badge value={c.applicationStatus} /> : '-'}</td>
                <td><Link className="btn small ghost" to={`/hr/passport/${c.studentId}`}>Passport</Link>
                  {c.applicationId && <><br /><button className="btn small" onClick={() => setStatus(c.applicationId, 'shortlisted')}>Shortlist</button>{' '}<button className="btn small danger" onClick={() => setStatus(c.applicationId, 'rejected')}>Reject</button></>}</td>
              </tr>))}</tbody>
          </table>
        )}
      </Card>
      {cmp && (
        <Card title="Side-by-side comparison" actions={<button className="btn small ghost" onClick={() => setCmp(null)}>Close</button>}>
          <table>
            <thead><tr><th /> {cmp.map((c) => <th key={c.studentId}>{c.name}</th>)}</tr></thead>
            <tbody>
              <tr><td>Verified match %</td>{cmp.map((c) => <td key={c.studentId}>{c.match.verified_match_pct}%</td>)}</tr>
              <tr><td>With evidence %</td>{cmp.map((c) => <td key={c.studentId}>{c.match.evidence_match_pct}%</td>)}</tr>
              <tr><td>Verified skills</td>{cmp.map((c) => <td key={c.studentId}>{c.verifiedSkills.join(', ') || '-'}</td>)}</tr>
              <tr><td>Weak / developing</td>{cmp.map((c) => <td key={c.studentId}>{[...c.weakSkills, ...c.developingSkills].join(', ') || '-'}</td>)}</tr>
              <tr><td>Supported only</td>{cmp.map((c) => <td key={c.studentId}>{c.supportedSkills.join(', ') || '-'}</td>)}</tr>
              <tr><td>Missing for job</td>{cmp.map((c) => <td key={c.studentId}>{c.match.missing_skills.join(', ') || '-'}</td>)}</tr>
              <tr><td>ATS score</td>{cmp.map((c) => <td key={c.studentId}>{c.atsScore ?? '-'}</td>)}</tr>
              <tr><td>GitHub activity</td>{cmp.map((c) => <td key={c.studentId}>{c.githubActivity || '-'}{c.githubOwnershipVerified ? ' (owner verified)' : ''}</td>)}</tr>
              <tr><td>Official certificates</td>{cmp.map((c) => <td key={c.studentId}>{c.officialCertificates}</td>)}</tr>
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
