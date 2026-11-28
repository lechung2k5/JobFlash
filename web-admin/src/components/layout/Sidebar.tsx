import React from 'react';
import {
  LayoutDashboard,
  Users,
  Receipt,
  TicketPercent,
  Image,
  LogOut,
  Zap,
  Radio,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export type NavTab = 'dashboard' | 'accounts' | 'invoices' | 'promotions' | 'banners';

interface SidebarProps {
  currentTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  ordersBadge?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onTabChange,
  ordersBadge = 4,
}) => {
  const { logout } = useAuth();

  const navItems: { id: NavTab; label: string; icon: any; badge?: string }[] = [
    {
      id: 'dashboard' as NavTab,
      label: 'Tổng quan',
      icon: LayoutDashboard,
    },
    {
      id: 'accounts' as NavTab,
      label: 'Quản lý Tài khoản',
      icon: Users,
    },
    {
      id: 'invoices' as NavTab,
      label: 'Quản lý Hóa đơn',
      icon: Receipt,
    },
    {
      id: 'promotions' as NavTab,
      label: 'Quản lý Khuyến mãi',
      icon: TicketPercent,
    },
    {
      id: 'banners' as NavTab,
      label: 'Quản lý Banner App',
      icon: Image,
    },
  ];

  return (
    <aside className="w-[280px] flex-shrink-0 bg-[#0d111f]/95 backdrop-blur-2xl border-r border-slate-800/80 flex flex-col h-screen fixed left-0 top-0 z-30 select-none shadow-[4px_0_24px_rgba(0,0,0,0.3)] text-slate-300">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-800/80 bg-[#0d111f]/80 backdrop-blur-md">
        <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/30 text-white font-black text-xl border border-blue-400/30 flex-shrink-0">
          <Zap className="w-5 h-5 fill-white text-white drop-shadow" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-black text-base tracking-tight text-white">JobFlash</span>
            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
              ADMIN
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium truncate">Hệ thống Điều Hành</p>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="p-3 space-y-1.5 flex-1 overflow-y-auto">
        <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Phân Hệ Quản Trị
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
                isActive
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 border border-blue-400/40'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge && (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-800 text-slate-300 border border-slate-700'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Logout Button */}
      <div className="p-3 border-t border-slate-800/80 bg-[#0d111f]/90 backdrop-blur-md">
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-600 border border-rose-500/20 hover:border-rose-500 rounded-xl transition-all shadow-sm group"
        >
          <LogOut className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
};
