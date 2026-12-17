import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Alert, Badge, Card, Loading, useLoad } from '../components/ui.jsx';

export default function Assessments() {
  const { data, error, loading, reload } = useLoad(() => api('/assessments/skills'));
  const [test, setTest] = useState(null);      // { skill, questions }
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');

  const start = async (skill) => {
    setErr(''); setResult(null); setAnswers({});
    try { setTest(await api(`/assessments/${encodeURIComponent(skill)}/start`, { method: 'POST' })); } catch (e) { setErr(e.message); }
  };
  const submit = async () => {
    setErr('');
    try {
      const body = { answers: test.questions.map((q) => ({ questionId: q.id, selected: answers[q.id] ?? null })) };
      setResult(await api(`/assessments/${encodeURIComponent(test.skill)}/submit`, { method: 'POST', body }));
      setTest(null); reload();
    } catch (e) { setErr(e.message); }
  };

  if (loading) return <Loading />;
  if (error) return <><Alert>{error}</Alert><Link to="/career">Go to Career &amp; Skills</Link></>;

  return (
    <>
      <h1>Skill Assessments</h1>
      <Alert>{err}</Alert>
      {result && <Alert kind={result.level === 'strong' ? 'ok' : 'warn'}>{result.skill}: {result.score}% ({result.correct}/{result.total}) - {result.meaning}</Alert>}
      {test ? (
        <Card title={`${test.skill} test`} actions={<button className="btn ghost small" onClick={() => setTest(null)}>Cancel</button>}>
          {test.questions.map((q, i) => (
            <div className="question" key={q.id}>
              <strong>{i + 1}. {q.text}</strong>
              <div>{q.options.map((o, oi) => <label key={oi} className="inline" style={{ display: 'flex', marginTop: 6 }}><input type="radio" name={q.id} checked={answers[q.id] === oi} onChange={() => setAnswers({ ...answers, [q.id]: oi })} />{o}</label>)}</div>
            </div>
          ))}
          <button className="btn" onClick={submit}>Submit answers</button>
          <p className="muted">Unanswered questions count as wrong. Assessments are not proctored.</p>
        </Card>
      ) : (
        <Card title="Your claimed skills">
          <table>
            <thead><tr><th>Skill</th><th>Questions</th><th>Latest result</th><th /></tr></thead>
            <tbody>{data.skills.map((s) => (
              <tr key={s.skill}><td>{s.skill}</td><td>{s.questionCount}</td>
                <td>{s.latest ? <><Badge value={s.latest.level} /> {s.latest.score}%</> : <span className="muted">not taken</span>}</td>
                <td><button className="btn small" disabled={!s.questionCount} onClick={() => start(s.skill)}>{s.latest ? 'Retake' : 'Start'}</button></td></tr>
            ))}</tbody>
          </table>
          <p className="muted">Scoring: 70%+ strong (Verified), 50-69% developing, below 50% weak. Retake cooldown: 2 minutes.</p>
        </Card>
      )}
    </>
  );
}
