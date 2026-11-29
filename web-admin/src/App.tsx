import React, { useState, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/Login/LoginPage';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { AccountsPage } from './pages/Accounts/AccountsPage';
import { InvoicesPage } from './pages/Invoices/InvoicesPage';
import { PromotionsPage } from './pages/Promotions/PromotionsPage';
import { BannersPage } from './pages/Banners/BannersPage';
import { OtpPage } from './pages/Otp/OtpPage';
import initialPromotionsData from './data/promotions.json';
import initialBannersData from './data/banners.json';
import {
  initialUsers,
  initialOrders,
  initialVouchers,
  initialBanners,
} from './data/mockData';
import { User, Order, Voucher, AppBanner, OrderStatus } from './types';

// Helper: Tải orders từ localStorage -> mockData
const getStoredOrders = (): Order[] => {
  try {
    const saved = localStorage.getItem('jobflash_orders_cache');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Lỗi nạp orders từ localStorage:', err);
  }
  return initialOrders;
};

// Helper: Tải vouchers bền vững từ localStorage -> promotions.json -> mockData
const getStoredVouchers = (): Voucher[] => {
  try {
    const saved = localStorage.getItem('jobflash_vouchers');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Lỗi nạp vouchers từ localStorage:', err);
  }
  return (initialPromotionsData as Voucher[]) || initialVouchers;
};

// Helper: Tải banners từ localStorage -> banners.json -> mockData
const getStoredBanners = (): AppBanner[] => {
  try {
    const saved = localStorage.getItem('jobflash_banners');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Lỗi nạp banners từ localStorage:', err);
  }
  return (initialBannersData as AppBanner[]) || initialBanners;
};

const AdminApp: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [searchQuery, setSearchQuery] = useState('');

  // Lắng nghe thay đổi URL (hỗ trợ điều hướng route ẩn /otp)
  useEffect(() => {
    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Centralized interactive state matching Mobile App
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [orders, setOrders] = useState<Order[]>(getStoredOrders);
  const [vouchers, setVouchers] = useState<Voucher[]>(getStoredVouchers);
  const [banners, setBanners] = useState<AppBanner[]>(getStoredBanners);
  const [socketConnected, setSocketConnected] = useState(false);
  const [recentNewOrderIds, setRecentNewOrderIds] = useState<string[]>([]);

  // Lưu orders vào state & localStorage cache
  const saveOrders = (updater: Order[] | ((prev: Order[]) => Order[])) => {
    setOrders((prev) => {
      const updated = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem('jobflash_orders_cache', JSON.stringify(updated));
      } catch (err) {
        try {
          localStorage.setItem('jobflash_orders_cache', JSON.stringify(updated.slice(0, 500)));
        } catch (e) {
          console.warn('Lỗi lưu cache đơn hàng:', e);
        }
      }
      return updated;
    });
  };

  // Làm mới danh sách đơn hàng từ backend (toàn bộ, không giới hạn 1500)
  const refreshOrders = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/v1/admin/orders');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          saveOrders((prev) => {
            const dataMap = new Map<string, Order>();
            data.forEach((item: Order) => {
              dataMap.set(item.id, item);
              if (item.rawId) dataMap.set(item.rawId, item);
            });
            // Giữ lại các đơn hàng mới chỉ vừa xuất hiện ở phía client (chưa kịp đồng bộ với API)
            const clientOnly = prev.filter(
              (p) => !dataMap.has(p.id) && (!p.rawId || !dataMap.has(p.rawId))
            );
            const combined = [...clientOnly, ...data];
            combined.sort((a, b) => {
              const aIsReal = Boolean(a.rawId && !a.rawId.startsWith('job_'));
              const bIsReal = Boolean(b.rawId && !b.rawId.startsWith('job_'));
              if (aIsReal && !bIsReal) return -1;
              if (!aIsReal && bIsReal) return 1;
              const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
              const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
              return timeB - timeA;
            });
            return combined;
          });
        }
      }
    } catch (err) {
      console.warn('[WebAdmin] Lỗi làm mới danh sách đơn hàng:', err);
    }
  };

  // Hàm đồng bộ hai chiều vouchers: Lưu localStorage và gọi API ghi vào file đĩa
  const syncVouchers = (updatedList: Voucher[]) => {
    try {
      localStorage.setItem('jobflash_vouchers', JSON.stringify(updatedList));
    } catch (err) {
      console.error('Lỗi lưu vouchers vào localStorage:', err);
    }
    fetch('/api/sync-promotions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vouchers: updatedList }),
    }).catch((err) => {
      console.log('[WebAdmin] Đồng bộ nền sang file/app:', err);
    });

    fetch('http://localhost:3001/api/v1/admin/vouchers/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vouchers: updatedList }),
    }).catch(() => {});
  };

  // Hàm đồng bộ hai chiều banners: Lưu localStorage và gọi API ghi vào file đĩa
  const syncBanners = (updatedList: AppBanner[]) => {
    try {
      localStorage.setItem('jobflash_banners', JSON.stringify(updatedList));
    } catch (err) {
      console.error('Lỗi lưu banners vào localStorage:', err);
    }
    fetch('/api/sync-banners', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ banners: updatedList }),
    }).catch((err) => {
      console.log('[WebAdmin] Đồng bộ nền sang file banners/app:', err);
    });

    fetch('http://localhost:3001/api/v1/admin/banners/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ banners: updatedList }),
    }).catch(() => {});
  };

  // Khi tải trang: Nạp dữ liệu đồng bộ mới nhất từ server nếu có
  useEffect(() => {
    fetch('/api/sync-promotions')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const local = localStorage.getItem('jobflash_vouchers');
          if (!local) {
            setVouchers(data);
            localStorage.setItem('jobflash_vouchers', JSON.stringify(data));
          }
        }
      })
      .catch(() => {});

    fetch('/api/sync-banners')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const local = localStorage.getItem('jobflash_banners');
          if (!local) {
            setBanners(data);
            localStorage.setItem('jobflash_banners', JSON.stringify(data));
          }
        }
      })
      .catch(() => {});

    // Nạp danh sách tài khoản thực tế từ Database (30 khách + 20 thợ + 2 tài khoản chính)
    fetch('http://localhost:3001/api/v1/admin/users')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setUsers(data);
        }
      })
      .catch(() => {});

    // Nạp danh sách đơn hàng thực tế từ Database phục vụ Dashboard & Hóa đơn
    refreshOrders();

    // Kết nối Socket.io Realtime quản lý hóa đơn & trạng thái đơn hàng mới
    const socketUrl = 'http://localhost:3001';
    let socket: Socket | null = null;
    try {
      socket = io(socketUrl, {
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 20,
        reconnectionDelay: 1500,
      });

      socket.on('connect', () => {
        setSocketConnected(true);
        socket?.emit('admin:join');
      });

      socket.on('disconnect', () => {
        setSocketConnected(false);
      });

      // Lắng nghe hóa đơn mới được tạo từ Người thuê trên app
      socket.on('admin:order_created', (newOrder: any) => {
        if (newOrder && newOrder.id) {
          saveOrders((prev) => {
            const exists = prev.some(
              (o) =>
                o.id === newOrder.id ||
                (newOrder.rawId && (o.rawId === newOrder.rawId || o.id.includes(newOrder.rawId)))
            );
            if (exists) {
              return prev.map((o) =>
                o.id === newOrder.id || (newOrder.rawId && o.rawId === newOrder.rawId)
                  ? { ...o, ...newOrder }
                  : o
              );
            }
            return [newOrder, ...prev];
          });
          setRecentNewOrderIds((prev) => [newOrder.id, ...prev.slice(0, 9)]);
        }
      });

      // Lắng nghe cập nhật trạng thái đơn hàng tức thì (thợ nhận việc, đến nơi, hoàn thành, hủy)
      socket.on('admin:order_status_changed', (payload: any) => {
        if (payload?.orderId) {
          saveOrders((prev) =>
            prev.map((o) => {
              const match =
                o.id === payload.orderId ||
                o.id.includes(payload.orderId) ||
                payload.orderId.includes(o.id.replace('#JF-', '')) ||
                (o.rawId && o.rawId === payload.orderId);
              if (match) {
                return {
                  ...o,
                  status: payload.status,
                  ...(payload.acceptedAt ? { acceptedAt: payload.acceptedAt } : {}),
                  ...(payload.startedAt ? { startedAt: payload.startedAt } : {}),
                  ...(payload.completedAt ? { completedAt: payload.completedAt } : {}),
                  ...(payload.cancelledAt ? { cancelledAt: payload.cancelledAt } : {}),
                };
              }
              return o;
            })
          );
        }
      });

      // Lắng nghe thông báo cập nhật toàn diện danh sách đơn hàng
      socket.on('admin:orders_updated', () => {
        refreshOrders();
      });

      socket.on('jobs:updated', () => {
        refreshOrders();
      });
    } catch (err) {
      console.warn('[WebAdmin] Lỗi kết nối Socket.io orders:', err);
    }

    return () => {
      socket?.disconnect();
    };
  }, []);

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  // Tuyến đường bảo mật trực tiếp: http://localhost:5173/otp
  // Chỉ khả dụng sau khi Admin đăng nhập, không nằm trong thanh menu Sidebar quản lý
  const isOtpRoute = currentPath.toLowerCase().replace(/\/$/, '') === '/otp';
  if (isOtpRoute) {
    return <OtpPage />;
  }

  // Count active running orders
  const activeOrdersCount = orders.filter((o) =>
    ['FINDING_WORKERS', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'].includes(o.status)
  ).length;

  // Toggle user active / banned
  const handleToggleUserStatus = (userId: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const newStatus = u.status === 'BANNED' ? 'ACTIVE' : 'BANNED';
          return { ...u, status: newStatus };
        }
        return u;
      })
    );
  };

  // 3.3. Admin Force Cancel Order (Có gọi API backend & phát socket)
  const handleForceCancelOrder = (
    orderId: string,
    reason: string,
    refundFull: boolean,
    workerComp: number
  ) => {
    // Gọi API backend lưu trạng thái hủy vào Database
    fetch(`http://localhost:3001/api/v1/admin/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: `[Admin can thiệp]: ${reason}`, refundFull }),
    }).catch((err) => {
      console.warn('Lỗi gọi API hủy đơn backend:', err);
    });

    let targetOrder: Order | undefined;
    saveOrders((prev) =>
      prev.map((o) => {
        if (o.id === orderId) {
          targetOrder = o;
          return {
            ...o,
            status: 'CANCELLED',
            cancelledBy: 'ADMIN',
            cancelReason: `[Admin can thiệp]: ${reason}`,
            refundAmount: refundFull ? o.totalWage : 0,
            workerCompensation: workerComp,
          };
        }
        return o;
      })
    );

    if (targetOrder) {
      const orderWage = targetOrder.totalWage;
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id === targetOrder?.customerId) {
            const currentHeld = u.wallet.heldBalance || 0;
            const currentAvail = u.wallet.availableBalance || 0;
            const refund = refundFull ? orderWage : 0;
            return {
              ...u,
              wallet: {
                ...u.wallet,
                heldBalance: Math.max(0, currentHeld - orderWage),
                availableBalance: currentAvail + refund,
              },
            };
          }
          if (
            u.id === targetOrder?.workerId ||
            targetOrder?.assignedWorkers?.some((w) => w.id === u.id || w.name === u.fullName)
          ) {
            return {
              ...u,
              status: 'ACTIVE',
              wallet: {
                ...u.wallet,
                availableBalance: u.wallet.availableBalance + workerComp,
              },
            };
          }
          return u;
        })
      );
    }
  };

  // Toggle Voucher
  const handleToggleVoucher = (id: string) => {
    setVouchers((prev) => {
      const updated = prev.map((v) => (v.id === id ? { ...v, isActive: !v.isActive } : v));
      syncVouchers(updated);
      return updated;
    });
  };

  // Save / Add Voucher
  const handleSaveVoucher = (voucher: Voucher) => {
    setVouchers((prev) => {
      const exists = prev.some((v) => v.id === voucher.id);
      const updated = exists ? prev.map((v) => (v.id === voucher.id ? voucher : v)) : [voucher, ...prev];
      syncVouchers(updated);
      return updated;
    });
  };

  // Reorder Vouchers list
  const handleReorderVouchers = (newVouchers: Voucher[]) => {
    setVouchers(newVouchers);
    syncVouchers(newVouchers);
  };

  // Lưu hoặc tạo mới 1 banner
  const handleSaveBanner = (banner: AppBanner) => {
    setBanners((prev) => {
      const exists = prev.some((b) => b.id === banner.id);
      let updated: AppBanner[];
      if (exists) {
        updated = prev.map((b) => (b.id === banner.id ? banner : b));
      } else {
        updated = [...prev, { ...banner, order: prev.length + 1 }];
      }
      syncBanners(updated);
      return updated;
    });
  };

  // Bật/tắt hiển thị banner
  const handleToggleBanner = (id: string) => {
    setBanners((prev) => {
      const updated = prev.map((b) => (b.id === id ? { ...b, isActive: !b.isActive } : b));
      syncBanners(updated);
      return updated;
    });
  };

  // Xóa banner
  const handleDeleteBanner = (id: string) => {
    setBanners((prev) => {
      const updated = prev.filter((b) => b.id !== id).map((b, i) => ({ ...b, order: i + 1 }));
      syncBanners(updated);
      return updated;
    });
  };

  // Sắp xếp lại thứ tự banner
  const handleReorderBanners = (newBanners: AppBanner[]) => {
    const reordered = newBanners.map((b, idx) => ({ ...b, order: idx + 1 }));
    setBanners(reordered);
    syncBanners(reordered);
  };

  // Quick jump from Dashboard order click to Invoices page
  const handleOpenOrder = (order: Order) => {
    setCurrentTab('invoices');
    setSearchQuery(order.id);
  };

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex relative overflow-x-hidden">
      {/* Background Subtle Ambient Tints */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 -left-40 w-[600px] h-[600px] bg-blue-600/10 rounded-full blur-[140px]" />
        <div className="absolute top-1/3 -right-40 w-[550px] h-[550px] bg-sky-600/10 rounded-full blur-[150px]" />
        <div className="absolute -bottom-40 left-1/4 w-[500px] h-[500px] bg-blue-700/10 rounded-full blur-[160px]" />
      </div>

      {/* 280px Fixed Frosted Glass Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        ordersBadge={activeOrdersCount}
      />

      {/* Main Content Area */}
      <div className="flex-1 ml-[280px] flex flex-col min-h-screen relative z-10">
        {/* 64px Fixed Frosted Glass Top Header */}
        <TopHeader
          searchQuery={searchQuery}
          onSearch={setSearchQuery}
        />

        {/* Content Outlet */}
        <main className="flex-1 pt-20 px-6 sm:px-8 max-w-[1600px] w-full mx-auto">
          {currentTab === 'dashboard' && (
            <DashboardPage
              orders={orders}
              onOpenOrder={handleOpenOrder}
              onNavigateToAccounts={() => setCurrentTab('invoices')}
            />
          )}

          {currentTab === 'accounts' && (
            <AccountsPage
              users={users}
              orders={orders}
              onToggleUserStatus={handleToggleUserStatus}
              onForceCancelOrder={handleForceCancelOrder}
              selectedOrderIdFromGlobal={searchQuery.startsWith('#JF') ? searchQuery : null}
              onSyncUsers={(newUsers) => setUsers(newUsers)}
            />
          )}

          {currentTab === 'invoices' && (
            <InvoicesPage
              orders={orders}
              users={users}
              onForceCancelOrder={handleForceCancelOrder}
              selectedOrderIdFromGlobal={searchQuery}
              socketConnected={socketConnected}
              recentNewOrderIds={recentNewOrderIds}
              onRefreshOrders={refreshOrders}
              onNavigateToUser={(searchTerm) => {
                setCurrentTab('accounts');
                setSearchQuery(searchTerm);
              }}
            />
          )}

          {currentTab === 'promotions' && (
            <PromotionsPage
              vouchers={vouchers}
              onToggleVoucher={handleToggleVoucher}
              onSaveVoucher={handleSaveVoucher}
              onReorderVouchers={handleReorderVouchers}
            />
          )}

          {currentTab === 'banners' && (
            <BannersPage
              banners={banners}
              vouchers={vouchers}
              onToggleBanner={handleToggleBanner}
              onSaveBanner={handleSaveBanner}
              onDeleteBanner={handleDeleteBanner}
              onReorderBanners={handleReorderBanners}
              onSaveBanners={handleReorderBanners}
            />
          )}
        </main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AdminApp />
    </AuthProvider>
  );
}
