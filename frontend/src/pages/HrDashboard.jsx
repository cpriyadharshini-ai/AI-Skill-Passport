import React from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Alert, Card, Loading, useLoad } from '../components/ui.jsx';
import ChartCanvas from '../components/ChartCanvas.jsx';

export default function HrDashboard() {
  const { data, error, loading } = useLoad(() => api('/hr/stats'));
  if (loading) return <Loading />;
  if (error) return <Alert>{error}</Alert>;
  const s = data;
  return (
    <>
      <h1>HR Dashboard</h1>
      <div className="grid">
        <Card title="Jobs"><div className="stat">{s.jobs}</div><span className="muted">{s.activeJobs} active</span></Card>
        <Card title="Applications"><div className="stat">{s.applications}</div></Card>
        <Card title="Shortlisted"><div className="stat">{s.byStatus.shortlisted}</div></Card>
      </div>
      <div className="grid">
        <Card title="Pipeline"><ChartCanvas type="doughnut" labels={['Applied', 'Shortlisted', 'Rejected']} datasets={[{ data: [s.byStatus.applied, s.byStatus.shortlisted, s.byStatus.rejected], backgroundColor: ['#2563eb', '#16a34a', '#dc2626'] }]} /></Card>
        <Card title="Applications per job">{s.perJob.length ? <ChartCanvas type="bar" labels={s.perJob.map((j) => j.title)} datasets={[{ label: 'Applications', data: s.perJob.map((j) => j.applications), backgroundColor: '#2563eb' }]} options={{ plugins: { legend: { display: false } } }} /> : <p className="muted">No jobs yet.</p>}</Card>
      </div>
      <p><Link className="btn" to="/hr/jobs">Manage jobs &amp; screen candidates</Link></p>
    </>
  );
}
