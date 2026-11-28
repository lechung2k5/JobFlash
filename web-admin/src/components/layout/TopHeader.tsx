import React, { useState, useEffect } from 'react';
import { Clock, Bell } from 'lucide-react';
import { Order } from '../../types';

interface TopHeaderProps {
  onSearch?: (query: string) => void;
  searchQuery?: string;
  onSelectOrder?: (order: Order) => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  onSearch,
  searchQuery = '',
  onSelectOrder,
}) => {
  const [currentTime, setCurrentTime] = useState<string>('');
  const [showNotif, setShowNotif] = useState(false);
  const [notifications, setNotifications] = useState([
    {
      id: '1',
      title: 'Đơn #JF-2048 đang phục vụ tại White Palace',
      desc: 'Thợ trưởng Nguyễn Trần Dân Quân và 2 thợ phụ đã check-in tại sảnh Diamond',
      time: '14:25',
      type: 'info',
    },
    {
      id: '2',
      title: 'Đơn #JF-20261127-01 đang quét radar',
      desc: 'Yêu cầu thợ sửa chữa hỏa tốc tại Q. Phú Nhuận',
      time: '14:38',
      type: 'warning',
    },
    {
      id: '3',
      title: 'Voucher FLASH20K được kích hoạt',
      desc: 'Khách hàng mới áp dụng mã giảm giá 20.000đ',
      time: '14:15',
      type: 'success',
    },
  ]);

  // Live Clock theo giờ Việt Nam
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const timeStr = now.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
      const dayName = days[now.getDay()];
      const dateStr = now.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
      setCurrentTime(`${timeStr} • ${dayName}, ${dateStr}`);
    };

    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="h-16 fixed top-0 right-0 left-[280px] z-20 bg-[#0d111f]/90 backdrop-blur-2xl border-b border-slate-800/80 px-6 flex items-center justify-between shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
      {/* Left Spacer */}
      <div />

      {/* Right Controls: Live Clock, Notifications */}
      <div className="flex items-center gap-3.5">
        {/* Live Clock Widget */}
        <div className="hidden lg:flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#131827] border border-slate-800 text-xs font-mono text-slate-300 shadow-inner">
          <Clock className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
          <span>{currentTime || 'Đang đồng bộ...'}</span>
        </div>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setShowNotif(!showNotif)}
            className="relative p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all border border-transparent hover:border-slate-700"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-[#0d111f]"></span>
          </button>

          {showNotif && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#131827] backdrop-blur-3xl border border-slate-800 shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150 text-slate-200">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 px-1">
                <span className="text-xs font-bold uppercase text-slate-400">Thông báo vận hành</span>
                <span className="text-[10px] font-bold text-blue-400 bg-blue-500/20 px-2 py-0.5 rounded-full border border-blue-500/30">
                  {notifications.length} mới
                </span>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/80 transition-colors border border-slate-800 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-200">
                      <span>{n.title}</span>
                      <span className="text-[10px] font-mono text-slate-400">{n.time}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{n.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
