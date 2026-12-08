import { createContext, useContext, useEffect, useState } from 'react';
import {
  adminApi,
  clearStoredSession,
  getStoredSession,
  saveStoredSession,
} from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredSession().user);
  const [loading, setLoading] = useState(Boolean(getStoredSession().accessToken));

  useEffect(() => {
    const { accessToken } = getStoredSession();
    if (!accessToken) {
      setLoading(false);
      return;
    }

    adminApi
      .getMe()
      .then((res) => {
        if (res.data?.user?.role !== 'SUPER_ADMIN') {
          clearStoredSession();
          setUser(null);
        } else {
          setUser(res.data.user);
          saveStoredSession({ user: res.data.user });
        }
      })
      .catch(() => {
        clearStoredSession();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await adminApi.login({ email, password });
    const loggedInUser = res.data.user;

    if (loggedInUser.role !== 'SUPER_ADMIN') {
      throw new Error('Access restricted: Only Super Admin accounts can sign in to this console.');
    }

    saveStoredSession({
      accessToken: res.data.tokens.accessToken,
      refreshToken: res.data.tokens.refreshToken,
      user: loggedInUser,
    });
    setUser(loggedInUser);
    return loggedInUser;
  }

  async function logout() {
    const { refreshToken } = getStoredSession();
    try {
      await adminApi.logout(refreshToken);
    } catch {
      // Clear local session regardless of network outcome
    } finally {
      clearStoredSession();
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
