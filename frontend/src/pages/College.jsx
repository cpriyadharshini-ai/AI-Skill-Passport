import React from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Alert, Card, Loading, useLoad } from '../components/ui.jsx';
import ChartCanvas, { PALETTE } from '../components/ChartCanvas.jsx';

// NOTE: the College module is NOT in the approved report/PPT; it is a minimal read-only analytics view.
export default function College() {
  const { data, error, loading } = useLoad(() => api('/college/overview'));
  if (loading) return <Loading />;
  if (error) return <Alert>{error}</Alert>;
  const d = data;
  return (
    <>
      <h1>{d.college} - Overview</h1>
      <Alert kind="info">Aggregate view of registered students. Individual passports are visible only for students who enabled sharing.</Alert>
      <div className="grid">
        <Card title="Students"><div className="stat">{d.totals.students}</div></Card>
        <Card title="Took assessments"><div className="stat">{d.totals.assessedStudents}</div><span className="muted">avg {d.avgVerifiedSkillsPerAssessedStudent} verified skills</span></Card>
        <Card title="Resumes analysed"><div className="stat">{d.totals.resumesAnalyzed}</div></Card>
        <Card title="Applications"><div className="stat">{d.totals.applications}</div></Card>
      </div>
      <div className="grid">
        <Card title="Students by career role">{Object.keys(d.byRole).length ? <ChartCanvas type="doughnut" labels={Object.keys(d.byRole)} datasets={[{ data: Object.values(d.byRole), backgroundColor: PALETTE }]} /> : <p className="muted">No data.</p>}</Card>
        <Card title="Most common skill gaps (students below 70%)">{d.commonSkillGaps.length ? <ChartCanvas type="bar" labels={d.commonSkillGaps.map((g) => g.skill)} datasets={[{ label: 'Students', data: d.commonSkillGaps.map((g) => g.students), backgroundColor: '#dc2626' }]} options={{ plugins: { legend: { display: false } } }} /> : <p className="muted">No assessments yet.</p>}</Card>
        <Card title="Placement pipeline"><ChartCanvas type="bar" labels={['Applied', 'Shortlisted', 'Rejected']} datasets={[{ label: 'Applications', data: [d.placementPipeline.applied, d.placementPipeline.shortlisted, d.placementPipeline.rejected], backgroundColor: ['#2563eb', '#16a34a', '#dc2626'] }]} options={{ plugins: { legend: { display: false } } }} /></Card>
      </div>
      <Card title="Students who shared their passport">
        {!d.sharedStudents.length ? <p className="muted">None yet.</p> : <table><thead><tr><th>Name</th><th>Role</th><th>Verified</th><th>Weak/dev.</th><th /></tr></thead><tbody>{d.sharedStudents.map((s) => <tr key={s.id}><td>{s.name}</td><td>{s.careerRole || '-'}</td><td>{s.verified}</td><td>{s.weak}</td><td><Link to={`/college/passport/${s.id}`}>View passport</Link></td></tr>)}</tbody></table>}
      </Card>
    </>
  );
}
