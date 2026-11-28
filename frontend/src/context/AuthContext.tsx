import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getStoredToken } from '../lib/api';
import type { DbUser } from '../lib/api';

interface AuthResponse {
  message?: string;
  user: DbUser;
  token?: string;
  access_token?: string;
}

interface AuthContextType {
  user: DbUser | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<DbUser>;
  register: (name: string, email: string, password: string) => Promise<DbUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updateProfileName: (name: string) => Promise<DbUser>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => useContext(AuthContext);

function readCachedUser(): DbUser | null {
  try {
    const raw = localStorage.getItem('user');
    return raw ? (JSON.parse(raw) as DbUser) : null;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<DbUser | null>(() => readCachedUser());
  const [loading, setLoading] = useState<boolean>(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const currentToken = getStoredToken();
    if (!currentToken) {
      clearSession();
      setLoading(false);
      return;
    }

    try {
      const profile = await apiRequest<DbUser>('/users/me');
      setToken(currentToken);
      setUser(profile);
      localStorage.setItem('user', JSON.stringify(profile));
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const persistSession = (data: AuthResponse): DbUser => {
    const authToken = data.token || data.access_token;
    if (!authToken) {
      throw new Error('El servidor no devolvió un token de acceso válido.');
    }
    localStorage.setItem('access_token', authToken);
    localStorage.setItem('user', JSON.stringify(data.user));
    setToken(authToken);
    setUser(data.user);
    return data.user;
  };

  const login = async (email: string, password: string): Promise<DbUser> => {
    const data = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password }),
    });
    return persistSession(data);
  };

  const register = async (
    name: string,
    email: string,
    password: string,
  ): Promise<DbUser> => {
    const data = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
    });
    return persistSession(data);
  };

  const updateProfileName = async (name: string): Promise<DbUser> => {
    const updated = await apiRequest<DbUser>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify({ name: name.trim() }),
    });
    setUser(updated);
    localStorage.setItem('user', JSON.stringify(updated));
    return updated;
  };

  const logout = () => {
    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshUser,
        updateProfileName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
