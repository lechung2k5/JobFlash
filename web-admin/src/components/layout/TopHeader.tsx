import React, { useState, useEffect, useCallback } from 'react';
import { Clock, Bell, AlertTriangle, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { Order } from '../../types';
import { BACKEND_URL, ADMIN_API, adminFetch } from '../../utils/api';

interface AdminNotification {
  id: string;
  title: string;
  desc: string;
  time: string;
  type: 'complaint' | 'kyc' | 'system';
}

interface TopHeaderProps {
  onSearch?: (query: string) => void;
  searchQuery?: string;
  onSelectOrder?: (order: Order) => void;
}

export const TopHeader: React.FC<TopHeaderProps> = () => {
  const [currentTime, setCurrentTime] = useState<string>('');
  const [showNotif, setShowNotif] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);

  const loadImportantNotifications = useCallback(async () => {
    try {
      const [ticketsRes, kycRes] = await Promise.all([
        adminFetch(`${ADMIN_API}/tickets`).then((r) => (r.ok ? r.json() : [])),
        adminFetch(`${ADMIN_API}/kyc`).then((r) => (r.ok ? r.json() : [])),
      ]);

      const items: AdminNotification[] = [];

      if (Array.isArray(ticketsRes)) {
        ticketsRes
          .filter((t: any) => t.status === 'OPEN' || t.status === 'IN_PROGRESS')
          .slice(0, 6)
          .forEach((t: any) => {
            items.push({
              id: `ticket-${t.id}`,
              title: `Khiếu nại / Hỗ trợ: ${t.subject || t.category || 'Yêu cầu xử lý'}`,
              desc: `${t.user?.fullName || 'Người dùng'} (${t.user?.phone || ''}): ${t.description || t.message || 'Cần admin kiểm tra.'}`,
              time: t.createdAt
                ? new Date(t.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                : '',
              type: 'complaint',
            });
          });
      }

      if (Array.isArray(kycRes)) {
        kycRes
          .filter((k: any) => k.user?.status === 'PENDING_KYC')
          .slice(0, 5)
          .forEach((k: any) => {
            items.push({
              id: `kyc-${k.userId || k.id}`,
              title: `Hồ sơ eKYC chờ duyệt: ${k.user?.fullName || 'Thợ mới'}`,
              desc: `SĐT ${k.user?.phone || ''} vừa gửi hồ sơ xác minh danh tính cần phê duyệt.`,
              time: k.updatedAt
                ? new Date(k.updatedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                : '',
              type: 'kyc',
            });
          });
      }

      setNotifications(items);
    } catch {
      // giữ nguyên danh sách hiện tại nếu backend tạm thời chưa phản hồi
    }
  }, []);

  useEffect(() => {
    loadImportantNotifications();
    const ioFn = (window as any).io;
    const socket = typeof ioFn === 'function' ? ioFn(BACKEND_URL) : null;
    if (socket) {
      socket.on('connect', () => {
        socket.emit('admin:join');
      });
      socket.on('tickets:updated', loadImportantNotifications);
      socket.on('kyc:updated', loadImportantNotifications);
      socket.on('admin:order_status_changed', (payload: any) => {
        if (payload?.status === 'CANCELLED' && payload?.reason) {
          setNotifications((prev) => [
            {
              id: `cancel-${payload.orderId}-${Date.now()}`,
              title: `Cảnh báo hủy đơn #${String(payload.orderId).slice(-6).toUpperCase()}`,
              desc: payload.reason,
              time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
              type: 'system',
            },
            ...prev.slice(0, 9),
          ]);
        }
      });
    }
    return () => {
      socket?.disconnect();
    };
  }, [loadImportantNotifications]);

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
    <header className="h-16 fixed top-3 right-6 left-[292px] z-[60] rounded-2xl liquid-glass px-5 flex items-center justify-between">
      {/* Left Spacer */}
      <div />

      {/* Right Controls: Live Clock, Notifications */}
      <div className="flex items-center gap-3">
        {/* Live Clock Widget */}
        <div className="hidden lg:flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-pill text-xs font-mono text-slate-200">
          <Clock className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
          <span>{currentTime || 'Đang đồng bộ...'}</span>
        </div>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setShowNotif(!showNotif)}
            className="relative p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-full transition-all border border-white/10 hover:border-white/25"
            title="Thông báo hệ thống & Khiếu nại"
          >
            <Bell className="w-5 h-5" />
            {notifications.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-slate-900"></span>
            )}
          </button>

          {showNotif && (
            <>
              <div
                className="fixed inset-0 z-[65]"
                onClick={() => setShowNotif(false)}
              />
              <div
                style={{
                  background: 'rgba(10, 15, 30, 0.94)',
                  backdropFilter: 'blur(32px) saturate(180%)',
                  WebkitBackdropFilter: 'blur(32px) saturate(180%)',
                }}
                className="absolute right-0 mt-3 w-96 rounded-3xl border border-white/20 shadow-[0_24px_60px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.2)] p-4 z-[70] animate-in fade-in zoom-in-95 duration-150 text-slate-100"
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/15 px-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Cảnh báo hệ thống & Khiếu nại
                  </span>
                  <span className="text-[10px] font-bold text-sky-300 bg-sky-400/20 px-2.5 py-0.5 rounded-full border border-sky-300/30">
                    {notifications.length} cần xử lý
                  </span>
                </div>

                {notifications.length === 0 ? (
                  <div className="py-8 px-4 text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                    <p className="text-xs font-semibold text-slate-200">
                      Hệ thống đang vận hành ổn định
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Hiện chưa có khiếu nại, hồ sơ eKYC hay cảnh báo khẩn cấp nào.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className="p-3 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] transition-colors border border-white/10 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2 font-semibold text-white">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {n.type === 'complaint' ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
                            ) : (
                              <ShieldAlert className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                            )}
                            <span className="truncate">{n.title}</span>
                          </div>
                          {n.time && (
                            <span className="text-[10px] font-mono text-slate-400 flex-shrink-0">
                              {n.time}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-300/85 mt-1.5 leading-relaxed">
                          {n.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
