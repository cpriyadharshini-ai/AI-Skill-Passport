import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Alert } from '../components/ui.jsx';

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ role: 'student', name: '', email: '', password: '', collegeName: '', department: '', company: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const u = await register(f); nav(u.role === 'hr' ? '/hr' : '/dashboard'); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  return (
    <div className="auth">
      <h1>Create account</h1>
      <Alert>{err}</Alert>
      <form onSubmit={submit}>
        <label>I am a<select value={f.role} onChange={set('role')}><option value="student">Student</option><option value="hr">HR / Recruiter</option></select></label>
        <label>Full name<input required value={f.name} onChange={set('name')} /></label>
        <label>Email<input type="email" required value={f.email} onChange={set('email')} /></label>
        <label>Password (8+ chars, letters and numbers)<input type="password" required minLength={8} value={f.password} onChange={set('password')} /></label>
        {f.role === 'student' ? (<>
          <label>College<input value={f.collegeName} onChange={set('collegeName')} /></label>
          <label>Department<input value={f.department} onChange={set('department')} /></label>
        </>) : <label>Company<input required value={f.company} onChange={set('company')} /></label>}
        <button className="btn" disabled={busy}>{busy ? 'Creating...' : 'Register'}</button>
      </form>
      <p className="muted">Already registered? <Link to="/login">Login</Link></p>
    </div>
  );
}
