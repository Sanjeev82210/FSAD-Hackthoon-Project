import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { UserRole } from '@/data/types';
import { logoutUser } from '@/lib/api';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  loginState: (user: User, token: string) => void;
  logoutState: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Decode JWT payload without verifying signature (browser-side check only).
 * Real verification happens on the server.
 */
function decodeJwt(token: string): { exp?: number; id?: number; role?: string } | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
}

function isTokenExpired(token: string): boolean {
  const decoded = decodeJwt(token);
  if (!decoded?.exp) return true;
  // exp is in seconds, Date.now() in milliseconds
  return Date.now() >= decoded.exp * 1000;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = () => {
      const storedUser = localStorage.getItem('user');
      const storedToken = localStorage.getItem('token');

      if (storedUser && storedToken) {
        // Check if token is expired before restoring session
        if (isTokenExpired(storedToken)) {
          // Token expired — clear and force re-login
          localStorage.removeItem('user');
          localStorage.removeItem('token');
          setUser(null);
          setRole(null);
        } else {
          try {
            const parsedUser = JSON.parse(storedUser);
            setUser(parsedUser);
            setRole(parsedUser.role as UserRole);
          } catch {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
          }
        }
      }
      setLoading(false);
    };

    initAuth();

    // Check token expiry when user returns to the tab (more efficient than polling)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const token = localStorage.getItem('token');
        if (token && isTokenExpired(token)) {
          logoutUser();
          setUser(null);
          setRole(null);
          window.location.href = '/login';
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const loginState = (newUser: User, token: string) => {
    localStorage.setItem('user', JSON.stringify(newUser));
    localStorage.setItem('token', token);
    setUser(newUser);
    setRole(newUser.role as UserRole);
  };

  const logoutState = () => {
    logoutUser();
    setUser(null);
    setRole(null);
  };

  return (
    <AuthContext.Provider value={{ user, role, loginState, logoutState, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
