import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Card, Loading, useLoad } from '../components/ui.jsx';

export default function Career() {
  const { user, refresh } = useAuth();
  const { data, error, loading } = useLoad(() => api('/careers'));
  const [role, setRole] = useState(user.careerRole || '');
  const [claimed, setClaimed] = useState(user.claimedSkills || []);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { setRole(user.careerRole || ''); setClaimed(user.claimedSkills || []); }, [user]);
  if (loading) return <Loading />;
  if (error) return <Alert>{error}</Alert>;
  const current = data.roles.find((r) => r.name === role);
  const toggle = (s) => setClaimed((c) => (c.includes(s) ? c.filter((x) => x !== s) : [...c, s]));
  const save = async () => {
    setMsg(''); setErr('');
    try { await api('/careers/select', { method: 'PUT', body: { careerRole: role, claimedSkills: claimed } }); await refresh(); setMsg('Saved. You can now take assessments for the skills you claimed.'); }
    catch (e) { setErr(e.message); }
  };
  return (
    <>
      <h1>Career &amp; Skills</h1>
      <Alert kind="ok">{msg}</Alert><Alert>{err}</Alert>
      <Card title="1. Choose your target career role">
        {data.roles.map((r) => (
          <label key={r.name} className="inline"><input type="radio" name="role" checked={role === r.name} onChange={() => { setRole(r.name); setClaimed([]); }} />{r.name}</label>
        ))}
        {current && <p className="muted">{current.description}</p>}
      </Card>
      {current && (
        <Card title="2. Required skills - tick the ones you claim to have">
          {current.skills.map((s) => <label key={s} className="inline"><input type="checkbox" checked={claimed.includes(s)} onChange={() => toggle(s)} />{s}</label>)}
          <p className="muted">Claimed skills are only self-declared until you pass the assessment for them.</p>
          <button className="btn" disabled={!claimed.length} onClick={save}>Save selection</button>
        </Card>
      )}
    </>
  );
}
