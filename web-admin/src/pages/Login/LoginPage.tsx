import React, { useState } from 'react';
import { Zap, Lock, User as UserIcon, AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await login(username, password);
      if (!result.success) {
        setError(result.message || 'Đăng nhập không thành công.');
      }
    } catch {
      setError('Đã xảy ra lỗi khi đăng nhập.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050814] flex flex-col justify-center items-center px-4 relative overflow-hidden">
      {/* Liquid Mesh Ambient Orbs */}
      <div className="absolute top-1/5 -left-32 w-[540px] h-[540px] bg-sky-500/20 rounded-full blur-[150px] pointer-events-none"></div>
      <div className="absolute bottom-1/5 -right-32 w-[540px] h-[540px] bg-indigo-500/20 rounded-full blur-[160px] pointer-events-none"></div>

      <div className="w-full max-w-md relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl overflow-hidden border border-white/30 shadow-xl shadow-blue-500/30 mb-4">
            <img src="/logo.png" alt="JobFlash" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center justify-center gap-2">
            JobFlash <span className="text-sky-400">Admin</span>
          </h1>
          <p className="text-xs text-slate-300/80 mt-1">
            Cổng Điều Hành Quản Trị Hệ Thống Dịch Vụ Hỏa Tốc
          </p>
        </div>

        {/* Liquid Glass Login Card */}
        <div className="glass-card-glow rounded-3xl p-8">
          {error && (
            <div className="mb-5 p-3 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-300 text-xs flex items-center gap-2 backdrop-blur-md">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5 flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5 text-sky-400" />
                <span>Tài khoản Admin</span>
              </label>
              <div className="relative flex items-center">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập admin"
                  required
                  autoComplete="username"
                  className="w-full glass-input rounded-2xl pl-10 pr-4 py-2.5 text-xs placeholder-slate-400 font-mono focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-sky-400" />
                <span>Mật khẩu</span>
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  required
                  autoComplete="current-password"
                  className="w-full glass-input rounded-2xl pl-10 pr-10 py-2.5 text-xs placeholder-slate-400 font-mono focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors focus:outline-none"
                  title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4 text-slate-200" />
                  ) : (
                    <Eye className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-2xl liquid-btn-primary text-white font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <span>Đang xác thực...</span>
              ) : (
                <>
                  <span>Đăng nhập</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <div className="mt-5 text-center">
          <a
            href="/gioi-thieu"
            className="inline-flex items-center gap-2 glass-pill px-4 py-2 rounded-full text-xs font-semibold text-sky-300 hover:bg-white/15 transition"
          >
            <span>Xem trang Giới thiệu dự án (/gioi-thieu)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
