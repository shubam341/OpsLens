import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TOKEN_KEY } from '../services/api';
import { authApi } from '../services/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY));

  useEffect(() => {
    let cancelled = false;
    if (!localStorage.getItem(TOKEN_KEY)) return undefined;
    authApi
      .me()
      .then((res) => !cancelled && setUser(res.data.user))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('opslens:unauthorized', onUnauthorized);
    return () => window.removeEventListener('opslens:unauthorized', onUnauthorized);
  }, []);

  const establish = (res) => {
    localStorage.setItem(TOKEN_KEY, res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const login = useCallback(async (credentials) => establish(await authApi.login(credentials)), []);
  const register = useCallback(async (payload) => establish(await authApi.register(payload)), []);
  const logout = useCallback(async () => {
    try { await authApi.logout(); } catch { /* token may already be invalid */ }
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);
  const updateToken = useCallback((token) => localStorage.setItem(TOKEN_KEY, token), []);

  const value = useMemo(() => {
    const role = user?.role;
    return {
      user, loading, login, register, logout, setUser, updateToken,
      isAuthenticated: !!user,
      isAdmin: role === 'ADMIN',
      isEngineer: role === 'ENGINEER',
      canOperate: role === 'ADMIN' || role === 'ENGINEER', // create incidents, acknowledge alerts, simulate
    };
  }, [user, loading, login, register, logout, updateToken]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
