import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Badge, Card, Loading, useLoad } from '../components/ui.jsx';

export default function HrJobs() {
  const { user } = useAuth();
  const jobs = useLoad(() => api('/jobs/mine'));
  const opts = useLoad(() => api('/jobs/skill-options'));
  const [f, setF] = useState({ title: '', company: user.company || '', location: '', description: '', requiredSkills: [] });
  const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  if (jobs.loading || opts.loading) return <Loading />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const tog = (s) => setF({ ...f, requiredSkills: f.requiredSkills.includes(s) ? f.requiredSkills.filter((x) => x !== s) : [...f.requiredSkills, s] });
  const create = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try { await api('/jobs', { method: 'POST', body: f }); setMsg('Job posted.'); setF({ ...f, title: '', description: '', requiredSkills: [] }); jobs.reload(); } catch (ex) { setErr(ex.message); }
  };
  const toggleActive = async (j) => { try { await api(`/jobs/${j._id}`, { method: 'PATCH', body: { active: !j.active } }); jobs.reload(); } catch (ex) { setErr(ex.message); } };
  return (
    <>
      <h1>Jobs &amp; Screening</h1>
      <Alert>{err}</Alert><Alert kind="ok">{msg}</Alert>
      <Card title="Post a job">
        <form onSubmit={create}>
          <div className="row"><label>Title<input required value={f.title} onChange={set('title')} /></label><label>Company<input required value={f.company} onChange={set('company')} /></label><label>Location<input value={f.location} onChange={set('location')} /></label></div>
          <label>Description<textarea rows={3} value={f.description} onChange={set('description')} /></label>
          <label>Required skills (these can be assessed by the platform)</label>
          <div style={{ marginBottom: 10 }}>{opts.data.skills.map((s) => <label key={s} className="inline"><input type="checkbox" checked={f.requiredSkills.includes(s)} onChange={() => tog(s)} />{s}</label>)}</div>
          <button className="btn" disabled={!f.requiredSkills.length}>Post job</button>
        </form>
      </Card>
      <Card title="My jobs">
        {!jobs.data.jobs.length ? <p className="muted">No jobs yet.</p> : (
          <table><thead><tr><th>Job</th><th>Skills</th><th>Status</th><th /></tr></thead>
            <tbody>{jobs.data.jobs.map((j) => (
              <tr key={j._id}><td>{j.title}<br /><span className="muted">{j.company}</span></td><td>{j.requiredSkills.join(', ')}</td><td><Badge value={j.active ? 'active' : 'inactive'} /></td>
                <td><Link className="btn small" to={`/hr/jobs/${j._id}/candidates`}>Screen candidates</Link>{' '}<button className="btn small ghost" onClick={() => toggleActive(j)}>{j.active ? 'Close' : 'Reopen'}</button></td></tr>))}</tbody></table>
        )}
      </Card>
    </>
  );
}
