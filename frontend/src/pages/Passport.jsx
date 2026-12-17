import React, { useState } from 'react';
import { api } from '../api.js';
import { Alert, Loading, useLoad } from '../components/ui.jsx';
import PassportView from '../components/PassportView.jsx';

export default function Passport() {
  const { data, error, loading, reload } = useLoad(() => api('/passport/me'));
  const [err, setErr] = useState('');
  if (loading) return <Loading />;
  if (error) return <Alert>{error}</Alert>;
  const toggle = async () => { setErr(''); try { await api('/passport/sharing', { method: 'PATCH', body: { share: !data.sharing } }); reload(); } catch (e) { setErr(e.message); } };
  return (
    <>
      <h1>My Skill Passport</h1>
      <Alert>{err}</Alert>
      <div className="no-print" style={{ marginBottom: 12 }}>
        <label className="inline"><input type="checkbox" checked={data.sharing} onChange={toggle} />Share my passport with recruiters and my college</label>
        <button className="btn ghost small" onClick={() => window.print()}>Print / Save as PDF</button>
        <p className="muted">Recruiters can always see the passport of students who applied to their jobs. Turn sharing on to let HR and your college coordinator find you.</p>
      </div>
      <PassportView passport={data.passport} />
    </>
  );
}
