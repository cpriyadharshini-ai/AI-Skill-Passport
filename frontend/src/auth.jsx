import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from './api.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setReady(true); return; }
    try { setUser((await api('/auth/me')).user); } catch (e) { setToken(null); setUser(null); }
    setReady(true);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const login = async (email, password) => { const d = await api('/auth/login', { method: 'POST', body: { email, password } }); setToken(d.token); setUser(d.user); return d.user; };
  const register = async (payload) => { const d = await api('/auth/register', { method: 'POST', body: payload }); setToken(d.token); setUser(d.user); return d.user; };
  const logout = () => { setToken(null); setUser(null); };

  return <AuthCtx.Provider value={{ user, ready, login, register, logout, refresh }}>{children}</AuthCtx.Provider>;
}
