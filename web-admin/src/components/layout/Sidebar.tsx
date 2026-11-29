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
    <aside className="w-[280px] flex-shrink-0 p-3 h-screen fixed left-0 top-0 z-30 select-none">
      <div className="h-full w-full rounded-3xl liquid-glass flex flex-col overflow-hidden text-slate-200">
        {/* Brand Header */}
        <div className="h-16 px-5 flex items-center gap-3 border-b border-white/10 bg-white/[0.03]">
          <div className="w-10 h-10 rounded-2xl overflow-hidden border border-white/25 shadow-lg shadow-blue-500/25 flex-shrink-0">
            <img src="/logo.png" alt="JobFlash" className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-black text-base tracking-tight text-white">JobFlash</span>
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-sky-400/20 text-sky-300 border border-sky-300/30">
                ADMIN
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium truncate">Hệ thống Điều Hành</p>
          </div>
        </div>

        {/* Navigation Links */}
        <div className="p-3 space-y-1.5 flex-1 overflow-y-auto">
          <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-400/80">
            Phân Hệ Quản Trị
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
                  isActive
                    ? 'liquid-btn-primary text-white'
                    : 'text-slate-300/85 hover:text-white hover:bg-white/[0.07] border border-transparent hover:border-white/10'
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
                        ? 'bg-white/25 text-white'
                        : 'bg-white/10 text-slate-200 border border-white/15'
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
        <div className="p-3 border-t border-white/10 bg-white/[0.02]">
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-rose-300 hover:text-white bg-rose-500/15 hover:bg-rose-500/80 border border-rose-400/25 hover:border-rose-300/40 rounded-2xl transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] group"
          >
            <LogOut className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
