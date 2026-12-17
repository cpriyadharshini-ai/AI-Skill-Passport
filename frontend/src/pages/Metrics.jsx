import React from 'react';
import { api } from '../api.js';
import { Alert, Card, Loading, useLoad } from '../components/ui.jsx';

export default function Metrics() {
  const { data, error, loading } = useLoad(() => api('/metrics/model'));
  if (loading) return <Loading />;
  if (error) return <Alert>{error}</Alert>;
  if (!data.available) return <><h1>Performance Evaluation</h1><Alert kind="warn">{data.message}</Alert></>;
  const se = data.skill_extraction; const rc = data.role_classifier;
  return (
    <>
      <h1>Performance Evaluation</h1>
      <Alert kind="warn">Demo results on small test sets. Not real-world hiring accuracy.</Alert>
      <Card title="Skill Extraction Performance">
        <div className="grid"><div><div className="stat">{se.precision}</div>precision</div><div><div className="stat">{se.recall}</div>recall</div><div><div className="stat">{se.f1}</div>F1</div></div>
        <p className="muted">Tested on {se.documents} sample resumes written by the project team.</p>
      </Card>
      <Card title="Job Role Classification Performance">
        {rc ? (<>
          <div className="grid"><div><div className="stat">{rc.accuracy}</div>accuracy</div><div><div className="stat">{rc.macro_precision}</div>macro precision</div><div><div className="stat">{rc.macro_recall}</div>macro recall</div><div><div className="stat">{rc.macro_f1}</div>macro F1</div></div>
          <p className="muted">Trained and tested on generated (synthetic) resumes, so these numbers show how the pipeline works, not real hiring accuracy.</p>
          <table><thead><tr><th>Role</th><th>Precision</th><th>Recall</th><th>F1</th></tr></thead><tbody>{Object.entries(rc.per_role).map(([r, m]) => <tr key={r}><td>{r}</td><td>{m.precision}</td><td>{m.recall}</td><td>{m['f1-score']}</td></tr>)}</tbody></table>
        </>) : <p className="muted">Classifier not trained yet.</p>}
      </Card>
      <p className="muted">Report generated: {data.generated_at}</p>
    </>
  );
}
