import React, { useCallback, useEffect, useRef, useState } from 'react';

export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const latest = useRef(0);
  const run = useCallback(async () => {
    const id = ++latest.current; // only the newest request may update the screen
    setState((s) => ({ ...s, loading: true, error: '' }));
    try { const data = await fn(); if (id === latest.current) setState({ data, error: '', loading: false }); }
    catch (e) { if (id === latest.current) setState({ data: null, error: e.message, loading: false }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { run(); }, [run]);
  return { ...state, reload: run };
}

export const Alert = ({ kind = 'error', children }) => (children ? <div className={`alert ${kind}`}>{children}</div> : null);
export const Loading = ({ text = 'Loading...' }) => <p className="muted">{text}</p>;
export const Card = ({ title, children, actions }) => (
  <section className="card">
    {(title || actions) && <div className="card-head"><h3>{title}</h3><div>{actions}</div></div>}
    {children}
  </section>
);

const COLORS = {
  verified: 'green', strong: 'green', officially_verified: 'green',
  developing: 'amber', supported: 'blue', page_found_unconfirmed: 'amber', active: 'green', moderate: 'amber',
  weak: 'red', not_found: 'red', check_failed: 'red', inactive: 'red', rejected: 'red',
  unverified: 'grey', self_declared: 'grey', unsupported_provider: 'grey', applied: 'blue', shortlisted: 'green',
};
const LABELS = {
  officially_verified: 'Officially verified', page_found_unconfirmed: 'Page found - not confirmed', not_found: 'Not found',
  check_failed: 'Check failed', unsupported_provider: 'Unsupported provider (manual review)', self_declared: 'Self-declared',
};
export const Badge = ({ value }) => <span className={`badge ${COLORS[value] || 'grey'}`}>{LABELS[value] || value}</span>;

export const Bar = ({ pct, color = 'blue' }) => (
  <div className="bar"><div className={`bar-fill ${color}`} style={{ width: `${Math.max(0, Math.min(100, pct || 0))}%` }} /><span>{pct ?? 0}%</span></div>
);

export const fmtDate = (d) => (d ? new Date(d).toLocaleString() : '-');
