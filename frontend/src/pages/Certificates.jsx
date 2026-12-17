import React, { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Badge, Card, fmtDate, Loading, useLoad } from '../components/ui.jsx';

const EMPTY = { title: '', providerId: 'other', credentialId: '', verificationUrl: '', holderName: '', skills: [] };

export default function Certificates() {
  const { user } = useAuth();
  const list = useLoad(() => api('/certificates'));
  const prov = useLoad(() => api('/certificates/providers'));
  const [f, setF] = useState({ ...EMPTY, holderName: user.name });
  const [file, setFile] = useState(null);
  const [hint, setHint] = useState(null);
  const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  if (list.loading || prov.loading) return <Loading />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggleSkill = (s) => setF({ ...f, skills: f.skills.includes(s) ? f.skills.filter((x) => x !== s) : [...f.skills, s] });

  const extract = async () => {
    setErr(''); setHint(null); setBusy(true);
    try { const form = new FormData(); form.append('file', file); setHint(await api('/certificates/extract', { method: 'POST', form })); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setMsg(''); setBusy(true);
    try {
      const form = new FormData();
      Object.entries(f).forEach(([k, v]) => form.append(k, k === 'skills' ? JSON.stringify(v) : v));
      if (file) form.append('file', file);
      const d = await api('/certificates', { method: 'POST', form });
      setMsg(`Result: ${d.certificate.statusDetail}`); setF({ ...EMPTY, holderName: user.name }); setFile(null); setHint(null); list.reload();
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  const act = async (fn) => { setErr(''); try { await fn(); list.reload(); } catch (e) { setErr(e.message); } };

  return (
    <>
      <h1>Certificates</h1>
      <Alert kind="info">A certificate counts only if the issuer's official page confirms it. Uploading a PDF/image alone is never treated as proof.</Alert>
      <Alert>{err}</Alert><Alert kind="ok">{msg}</Alert>
      <Card title="Add a certificate">
        <form onSubmit={submit}>
          <div className="row">
            <label>Title<input required value={f.title} onChange={set('title')} /></label>
            <label>Provider<select value={f.providerId} onChange={set('providerId')}><option value="other">Other / not listed</option>{prov.data.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          </div>
          <div className="row">
            <label>Credential ID<input value={f.credentialId} onChange={set('credentialId')} /></label>
            <label>Name printed on certificate<input value={f.holderName} onChange={set('holderName')} /></label>
          </div>
          <label>Official verification URL (https)<input value={f.verificationUrl} onChange={set('verificationUrl')} placeholder="https://www.credly.com/badges/..." /></label>
          <label>Skills this certificate relates to</label>
          <div style={{ marginBottom: 10 }}>{(user.claimedSkills || []).map((s) => <label key={s} className="inline"><input type="checkbox" checked={f.skills.includes(s)} onChange={() => toggleSkill(s)} />{s}</label>)}{!(user.claimedSkills || []).length && <span className="muted">Claim skills in Career &amp; Skills first.</span>}</div>
          <label>Certificate file (optional: PDF/PNG/JPG)<input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => { setFile(e.target.files[0] || null); setHint(null); }} /></label>
          {file && <button type="button" className="btn ghost small" disabled={busy} onClick={extract}>Find QR / link / ID in file</button>}
          {hint && (
            <Alert kind="info">
              <div>{hint.note}</div>
              {hint.urls.map((u) => <div key={u}>Link found: <button type="button" className="btn small ghost" onClick={() => setF({ ...f, verificationUrl: u })}>use</button> {u}</div>)}
              {hint.credential_id_candidates.map((c) => <div key={c}>ID candidate: <button type="button" className="btn small ghost" onClick={() => setF({ ...f, credentialId: c })}>use</button> {c}</div>)}
              {!hint.urls.length && !hint.credential_id_candidates.length && <div>No link or ID found.</div>}
              {hint.warnings.map((w) => <div key={w}>{w}</div>)}
            </Alert>
          )}
          <button className="btn" disabled={busy}>{busy ? 'Checking...' : 'Save and check'}</button>
        </form>
      </Card>
      <Card title="Your certificates">
        {!list.data.certificates.length ? <p className="muted">None yet.</p> : (
          <table><thead><tr><th>Title</th><th>Status</th><th>Details</th><th /></tr></thead>
            <tbody>{list.data.certificates.map((c) => (
              <tr key={c._id}><td>{c.title}<br /><span className="muted">{(c.skills || []).join(', ')}</span></td><td><Badge value={c.status} /></td>
                <td className="muted">{c.statusDetail}<br />{fmtDate(c.checkedAt)}</td>
                <td><button className="btn small ghost" onClick={() => act(() => api(`/certificates/${c._id}/reverify`, { method: 'POST' }))}>Re-check</button>{' '}
                  <button className="btn small danger" onClick={() => act(() => api(`/certificates/${c._id}`, { method: 'DELETE' }))}>Delete</button></td></tr>))}</tbody></table>
        )}
      </Card>
    </>
  );
}
