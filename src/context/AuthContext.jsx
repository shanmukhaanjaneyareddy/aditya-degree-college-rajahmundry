import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AuthContext = createContext(null);
const AUTH_STORAGE_KEY = 'adcrjy_admin_logged_in';

// Set your admin email/ID and password (or configure via .env)
const DEFAULT_ADMIN_ID = import.meta.env.VITE_ADMIN_ID || 'adityaadmin@aditya.ac.in';
const DEFAULT_ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'admin@123';

export const AuthProvider = ({ children }) => {
  const [isAdmin, setIsAdmin] = useState(() => {
    try {
      return localStorage.getItem(AUTH_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [loading, setLoading] = useState(true);
  const [sessionExpiredRedirect, setSessionExpiredRedirect] = useState(false);

  // Hydrate persistent state on mount without auto-logout on tab switch
  useEffect(() => {
    try {
      const persisted = localStorage.getItem(AUTH_STORAGE_KEY) === 'true';
      setIsAdmin(persisted);
    } catch {
      setIsAdmin(false);
    } finally {
      setLoading(false);
    }
  }, []);

  // Sync login/logout across open tabs
  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key === AUTH_STORAGE_KEY) {
        const loggedIn = event.newValue === 'true';
        setIsAdmin(loggedIn);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const loginAdmin = useCallback(async (adminId, password) => {
    const inputId = String(adminId ?? '').trim().toLowerCase();
    const expectedId = String(DEFAULT_ADMIN_ID).trim().toLowerCase();
    const inputPassword = String(password ?? '');
    const expectedPassword = String(DEFAULT_ADMIN_PASSWORD);

    if (inputId === expectedId && inputPassword === expectedPassword) {
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, 'true');
      } catch {
        // Ignore storage errors
      }
      setSessionExpiredRedirect(false);
      setIsAdmin(true);
      return true;
    }

    throw new Error('Invalid Admin ID or Password.');
  }, []);

  const logoutAdmin = useCallback(() => {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setIsAdmin(false);
  }, []);

  const clearRedirectFlag = useCallback(() => {
    setSessionExpiredRedirect(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isAdmin,
        isAuthenticated: isAdmin,
        loading,
        sessionExpiredRedirect,
        clearRedirectFlag,
        loginAdmin,
        logoutAdmin,
        login: loginAdmin,
        logout: logoutAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};