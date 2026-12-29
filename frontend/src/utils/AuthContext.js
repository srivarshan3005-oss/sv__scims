import React, {
  createContext, useContext, useState, useEffect, useCallback
} from 'react';
import { authAPI } from '../api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser]     = useState(null);
  const [token, setToken]   = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session from localStorage on first load
  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser  = localStorage.getItem('user');
    if (storedToken && storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setToken(storedToken);
        setUser(parsedUser);
      } catch (e) {
        // If stored JSON is corrupt, clear storage rather than crashing
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
    setLoading(false);
  }, []);

  const login = useCallback(async (email, password, portal) => {
    const response = await authAPI.login({ email, password, portal });
    const responseData = response.data.data;   // { token, id, fullName, email, role, departmentId, departmentName }
    const { token: jwt, refreshToken, expiresInSeconds, ...userData } = responseData;

    localStorage.setItem('token', jwt);
    if (refreshToken) localStorage.setItem('refreshToken', refreshToken); else localStorage.removeItem('refreshToken');
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(jwt);
    setUser(userData);
    return userData;   // caller uses .role to redirect
  }, []);

  const logout = useCallback(() => {
    // Best effort: tell the server to revoke this device's refresh token; local sign-out never waits for it.
    const rt = localStorage.getItem('refreshToken');
    if (rt) authAPI.logout(rt).catch(() => {});
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  }, []);

  // Revoke every session of this account (all devices), then sign out here too.
  const logoutAll = useCallback(async () => {
    await authAPI.logoutAll();
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  }, []);

  // Convenience role checks used throughout the app
  const isAdmin    = user?.role === 'ROLE_ADMIN';
  const isSubAdmin = user?.role === 'ROLE_SUB_ADMIN';
  const isCitizen  = user?.role === 'ROLE_CITIZEN';

  return (
    <AuthContext.Provider value={{
      user, token, loading,
      login, logout, logoutAll,
      isAdmin, isSubAdmin, isCitizen,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
};
