import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Career from './pages/Career.jsx';
import Assessments from './pages/Assessments.jsx';
import Github from './pages/Github.jsx';
import Certificates from './pages/Certificates.jsx';
import Resume from './pages/Resume.jsx';
import Passport from './pages/Passport.jsx';
import Jobs from './pages/Jobs.jsx';
import HrDashboard from './pages/HrDashboard.jsx';
import HrJobs from './pages/HrJobs.jsx';
import HrCandidates from './pages/HrCandidates.jsx';
import StudentPassport from './pages/StudentPassport.jsx';
import College from './pages/College.jsx';
import Metrics from './pages/Metrics.jsx';

const HOME = { student: '/dashboard', hr: '/hr', college: '/college' };

function Guard({ roles, children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="muted pad">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={HOME[user.role]} replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  const S = (el) => <Guard roles={['student']}>{el}</Guard>;
  const H = (el) => <Guard roles={['hr']}>{el}</Guard>;
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={HOME[user.role]} replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to={HOME[user.role]} replace /> : <Register />} />
      <Route element={<Guard><Layout /></Guard>}>
        <Route path="/dashboard" element={S(<Dashboard />)} />
        <Route path="/career" element={S(<Career />)} />
        <Route path="/assessments" element={S(<Assessments />)} />
        <Route path="/github" element={S(<Github />)} />
        <Route path="/certificates" element={S(<Certificates />)} />
        <Route path="/resume" element={S(<Resume />)} />
        <Route path="/passport" element={S(<Passport />)} />
        <Route path="/jobs" element={S(<Jobs />)} />
        <Route path="/hr" element={H(<HrDashboard />)} />
        <Route path="/hr/jobs" element={H(<HrJobs />)} />
        <Route path="/hr/jobs/:jobId/candidates" element={H(<HrCandidates />)} />
        <Route path="/hr/passport/:studentId" element={H(<StudentPassport />)} />
        <Route path="/college" element={<Guard roles={['college']}><College /></Guard>} />
        <Route path="/college/passport/:studentId" element={<Guard roles={['college']}><StudentPassport /></Guard>} />
        <Route path="/metrics" element={<Guard roles={['hr', 'college']}><Metrics /></Guard>} />
      </Route>
      <Route path="*" element={<Navigate to={user ? HOME[user.role] : '/login'} replace />} />
    </Routes>
  );
}
