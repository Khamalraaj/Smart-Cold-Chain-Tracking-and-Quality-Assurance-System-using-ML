import React, { createContext, useContext, useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext();
const AUTH_TOKEN_KEY = 'cryosync_token';
const AUTH_USER_KEY = 'cryosync_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    const savedUser = localStorage.getItem(AUTH_USER_KEY);

    if (token) {
      try {
        const decoded = jwtDecode(token);
        setUser({ ...decoded, ...(savedUser ? JSON.parse(savedUser) : {}) });
      } catch (e) {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
      }
    }
    setLoading(false);
  }, []);

  const login = (token, role = 'manager', profile = {}) => {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    const decoded = (() => {
      try {
        return jwtDecode(token);
      } catch (error) {
        return { id: profile.id || 'demo', role }; 
      }
    })();
    const nextUser = { ...decoded, ...profile, role: profile.role || role };
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify({ name: nextUser.name, username: nextUser.username, email: nextUser.email, role: nextUser.role }));
    setUser(nextUser);
  };

  const logout = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    setUser(null);
  };

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#010408', color: '#94a3b8', fontFamily: 'Outfit, sans-serif', fontSize: '0.9rem', gap: '8px' }}>
      <span style={{ fontSize: '1.2rem' }}>❄</span> Loading CryoSync…
    </div>
  );

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
