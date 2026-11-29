import React, { createContext, useContext, useState } from 'react';
import { ADMIN_API } from '../utils/api';

export interface AdminUser {
  id: string;
  username: string;
  fullName: string;
  role: string;
  avatarUrl: string;
}

interface AuthContextType {
  user: AdminUser | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AdminUser | null>(() => {
    const saved = localStorage.getItem('jobflash_admin_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  const isAuthenticated = !!user;

  const login = async (username: string, password: string): Promise<{ success: boolean; message?: string }> => {
    // 1. Gọi Backend API xác thực Admin
    try {
      const res = await fetch(`${ADMIN_API}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        const data = await res.json();
        localStorage.setItem('jobflash_admin_token', data.token);
        localStorage.setItem('jobflash_admin_user', JSON.stringify(data.user));
        setUser(data.user);
        return { success: true };
      }
      const errData = await res.json().catch(() => null);
      return {
        success: false,
        message: errData?.message || 'Tài khoản hoặc mật khẩu Quản trị viên không chính xác!',
      };
    } catch {
      return {
        success: false,
        message: 'Không thể kết nối tới máy chủ xác thực Admin.',
      };
    }
  };

  const logout = () => {
    localStorage.removeItem('jobflash_admin_token');
    localStorage.removeItem('jobflash_admin_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
