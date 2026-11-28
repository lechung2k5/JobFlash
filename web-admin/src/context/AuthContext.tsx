import React, { createContext, useContext, useState, useEffect } from 'react';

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
    // 1. Thử gọi backend API trước nếu có kết nối
    try {
      const res = await fetch('http://localhost:3001/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        const data = await res.json();
        localStorage.setItem('jobflash_admin_token', data.token || 'jwt_admin_token');
        localStorage.setItem('jobflash_admin_user', JSON.stringify(data.user));
        setUser(data.user);
        return { success: true };
      }
    } catch {
      // Backend offline hoặc port khác -> Fallback client validation
    }

    // 2. Client validation chuẩn yêu cầu: tk: admin / mk: admin123
    if (username.trim() === 'admin' && password === 'admin123') {
      const adminData: AdminUser = {
        id: 'ADM-001',
        username: 'admin',
        fullName: 'Quản Trị Viên JobFlash',
        role: 'ROLE_ADMIN',
        avatarUrl: '',
      };
      localStorage.setItem('jobflash_admin_token', 'jobflash_admin_jwt_role_admin_2026_secured_token');
      localStorage.setItem('jobflash_admin_user', JSON.stringify(adminData));
      setUser(adminData);
      return { success: true };
    }

    return {
      success: false,
      message: 'Tài khoản hoặc mật khẩu không chính xác! Vui lòng dùng tk: admin / mk: admin123',
    };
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
