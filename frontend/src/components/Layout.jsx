import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const NAV = {
  student: [['/dashboard', 'Dashboard'], ['/career', 'Career & Skills'], ['/assessments', 'Assessments'], ['/github', 'GitHub'], ['/certificates', 'Certificates'], ['/resume', 'Resume / ATS'], ['/passport', 'Skill Passport'], ['/jobs', 'Jobs']],
  hr: [['/hr', 'HR Dashboard'], ['/hr/jobs', 'Jobs & Screening'], ['/metrics', 'Model Metrics']],
  college: [['/college', 'College Overview'], ['/metrics', 'Model Metrics']],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="shell">
      <header className="topbar">
        <strong>AI Skill Verification System</strong>
        <span className="spacer" />
        <span className="muted">{user.name} ({user.role})</span>
        <button className="btn small" onClick={() => { logout(); nav('/login'); }}>Logout</button>
      </header>
      <div className="body">
        <nav className="side">{NAV[user.role].map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'active' : '')}>{label}</NavLink>)}</nav>
        <main className="main"><Outlet /></main>
      </div>
    </div>
  );
}
