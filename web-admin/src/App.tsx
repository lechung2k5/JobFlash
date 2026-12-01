import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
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
import { IntroLandingPage } from './pages/Intro/IntroLandingPage';
import initialPromotionsData from './data/promotions.json';
import initialBannersData from './data/banners.json';
import {
  initialVouchers,
  initialBanners,
} from './data/mockData';
import { User, Order, Voucher, AppBanner, OrderStatus, PaymentMethod } from './types';
import { BACKEND_URL, ADMIN_API, adminFetch } from './utils/api';

const CATEGORY_LABELS: Record<string, string> = {
  'van-chuyen': 'Vận chuyển & Giao hàng',
  've-sinh-don-dep': 'Vệ sinh & Dọn dẹp',
  'viec-nang': 'Bốc xếp & Việc nặng',
  'sua-chua': 'Sửa chữa & Cứu hộ',
  'phuc-vu': 'Phục vụ & Sự kiện',
  'cham-soc': 'Chăm sóc & Hỗ trợ',
  'chuyen-mon': 'Chuyên môn & Kỹ thuật',
  khac: 'Việc khác',
};

function mapBackendUsers(data: any[]): User[] {
  return data.map((item: any) => {
    const isWorker = item.role === 'WORKER' || item.role === 'BOTH' || item.activeRole === 'worker';
    const createdJobs = Array.isArray(item.createdJobs) ? item.createdJobs : [];
    const assignments = Array.isArray(item.assignments) ? item.assignments : [];

    const totalOrders = isWorker ? assignments.length : createdJobs.length;
    const completedOrders = isWorker
      ? assignments.filter((a: any) => a.status === 'COMPLETED').length
      : createdJobs.filter((j: any) => j.status === 'COMPLETED').length;

    const wp = item.workerProfile;
    return {
      id: item.id,
      fullName: item.fullName || 'Người dùng JobFlash',
      phone: item.phone || '',
      email: item.email || undefined,
      avatarUrl: item.avatarUrl || '',
      role: item.activeRole === 'worker' ? 'WORKER' : item.activeRole === 'requester' ? 'CUSTOMER' : isWorker ? 'WORKER' : 'CUSTOMER',
      status: item.status || 'ACTIVE',
      lockReason: item.lockReason || undefined,
      lockedUntil: item.lockedUntil || undefined,
      wallet: {
        availableBalance: Number(item.wallet?.depositBalance || 0),
        heldBalance: Number(item.wallet?.earningsBalance || 0),
        earningsBalance: Number(item.wallet?.earningsBalance || 0),
        debtBalance: Number(item.wallet?.debtBalance || 0),
      },
      totalOrders,
      completedOrders,
      ratingAvg: Number(wp?.ratingAvg ?? 5.0),
      address: item.address || wp?.currentAddress || 'Chưa cập nhật',
      isOnline: Boolean(wp?.isOnline),
      workerKyc: wp
        ? {
            idCardNumber: wp.idCardNumber || '',
            idCardFrontUrl: wp.idCardFrontUrl || undefined,
            idCardBackUrl: wp.idCardBackUrl || undefined,
            portraitUrl: wp.portraitUrl || undefined,
            driverLicenseNumber: wp.driverLicenseNumber || undefined,
            driverLicenseType: wp.driverLicenseType || undefined,
            specialistBio: wp.specialistBio || undefined,
            specialistCertUrl: wp.specialistCertUrl || undefined,
            skills: Array.isArray(wp.preferredCategories) ? wp.preferredCategories : [],
            isVerified: item.status === 'ACTIVE',
          }
        : undefined,
      createdAt: item.createdAt ? String(item.createdAt).slice(0, 10) : '',
    };
  });
}

function mapBackendOrders(data: any[]): Order[] {
  return data.map((j: any) => {
    const assigns = Array.isArray(j.assignments) ? j.assignments : [];
    const first = assigns[0];

    let mappedStatus: OrderStatus = 'FINDING_WORKERS';
    if (j.status === 'COMPLETED') mappedStatus = 'COMPLETED';
    else if (j.status === 'CANCELLED') mappedStatus = 'CANCELLED';
    else if (j.status === 'ARRIVED') mappedStatus = 'ARRIVED';
    else if (j.status === 'IN_PROGRESS') mappedStatus = 'IN_PROGRESS';
    else if (j.status === 'ON_THE_WAY' || j.status === 'ASSIGNED') mappedStatus = 'ON_THE_WAY';
    else if (j.status === 'ONDUTY') {
      const hasArrived = assigns.some((a: any) => a.status === 'ARRIVED');
      const hasWorking = assigns.some((a: any) => a.status === 'IN_PROGRESS');
      mappedStatus = hasWorking ? 'IN_PROGRESS' : hasArrived ? 'ARRIVED' : 'ON_THE_WAY';
    }

    const rawPm = String(j.paymentMethod || 'CASH').toUpperCase();
    const paymentMethod: PaymentMethod =
      rawPm === 'WALLET' || rawPm.includes('JOBFLASH')
        ? 'VÍ JOBFLASH'
        : rawPm === 'CASH' || rawPm.includes('TIỀN MẶT')
          ? 'TIỀN MẶT'
          : 'THẺ NGÂN HÀNG';

    const createdIso = j.createdAt ? String(j.createdAt) : new Date().toISOString();
    const ratedAssign = assigns.find((a: any) => typeof a.rating === 'number');

    const assignedWorkers = Array.isArray(j.assignedWorkers)
      ? j.assignedWorkers
      : assigns.map((a: any, idx: number) => ({
          id: a.workerId || a.worker?.id || String(idx),
          name: a.worker?.fullName || 'Đối tác thợ',
          phone: a.worker?.phone || '',
          avatarUrl: a.worker?.avatarUrl || '',
          roleType: idx === 0 ? 'Trưởng nhóm' : 'Thợ thực hiện',
          wage: Number(j.wagePerWorker || 0),
          statusText:
            a.status === 'COMPLETED'
              ? 'Đã hoàn tất nghiệm thu'
              : a.status === 'IN_PROGRESS'
                ? 'Đang làm việc'
                : a.status === 'ARRIVED'
                  ? 'Đã tới nơi'
                  : 'Đang di chuyển',
          statusType:
            a.status === 'COMPLETED'
              ? 'completed'
              : a.status === 'IN_PROGRESS'
                ? 'working'
                : a.status === 'ARRIVED'
                  ? 'arrived'
                  : 'en_route',
          isLeader: idx === 0,
        }));

    return {
      id: j.id,
      rawId: j.rawId || j.id,
      title: j.title || 'Đơn dịch vụ JobFlash',
      category: CATEGORY_LABELS[j.category] || j.category || 'Khác',
      customerId: j.customerId || j.requesterId,
      customerName: j.customerName || j.requester?.fullName || 'Người thuê',
      customerPhone: j.customerPhone ?? j.requester?.phone ?? '',
      customerAvatar: j.customerAvatar ?? j.requester?.avatarUrl ?? '',
      workerId: j.workerId || first?.workerId || first?.worker?.id,
      workerName: j.workerName || first?.worker?.fullName,
      workerPhone: j.workerPhone || first?.worker?.phone,
      workerAvatar: j.workerAvatar || first?.worker?.avatarUrl,
      assignedWorkers,
      workersNeeded: Number(j.workersNeeded || 1),
      workersAccepted: j.workersAccepted ?? assigns.length,
      address: j.address || '',
      scheduledTime: j.scheduledTime || new Date(createdIso).toLocaleString('vi-VN'),
      dateStr: j.dateStr || createdIso.slice(0, 10),
      totalWage: Number(j.totalWage || 0),
      wagePerWorker: Number(j.wagePerWorker || 0),
      originalPrice: j.originalPrice ?? Number(j.totalWage || 0),
      discountAmount: j.discountAmount ?? 0,
      voucherCode: j.voucherCode,
      customerPaid: j.customerPaid,
      paymentMethod,
      status: mappedStatus,
      cancelReason: j.cancelReason,
      cancelledBy: j.cancelledBy,
      rating: j.rating ?? ratedAssign?.rating,
      ratingComment: j.ratingComment ?? ratedAssign?.ratingComment ?? undefined,
      acceptedAt: j.acceptedAt,
      startedAt: j.startedAt,
      completedAt: j.completedAt,
      cancelledAt: j.cancelledAt,
      createdAt: createdIso,
    };
  });
}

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

  useEffect(() => {
    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Centralized interactive state synced 100% from PostgreSQL + Socket.io
  const [users, setUsers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>(getStoredVouchers);
  const [banners, setBanners] = useState<AppBanner[]>(getStoredBanners);
  const [socketConnected, setSocketConnected] = useState(false);
  const [recentNewOrderIds, setRecentNewOrderIds] = useState<string[]>([]);

  const fetchLiveAdminData = async () => {
    try {
      const [usersRes, ordersRes] = await Promise.all([
        adminFetch(`${ADMIN_API}/users`).then((r) => (r.ok ? r.json() : null)),
        adminFetch(`${ADMIN_API}/orders`).then((r) => (r.ok ? r.json() : null)),
      ]);
      if (Array.isArray(usersRes)) {
        setUsers(mapBackendUsers(usersRes));
      }
      if (Array.isArray(ordersRes)) {
        setOrders(mapBackendOrders(ordersRes));
      }
    } catch (err) {
      console.warn('[WebAdmin] Lỗi tải dữ liệu live:', err);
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

    adminFetch(`${ADMIN_API}/vouchers/sync`, {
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

    adminFetch(`${ADMIN_API}/banners/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ banners: updatedList }),
    }).catch(() => {});
  };

  // Khi đã đăng nhập: Nạp dữ liệu thật từ PostgreSQL + Kết nối Socket.io Realtime
  useEffect(() => {
    if (!isAuthenticated) return;

    fetchLiveAdminData();

    let refreshTimer: any = null;
    const scheduleRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        fetchLiveAdminData();
      }, 250);
    };

    const socket = io(BACKEND_URL, {
      transports: ['websocket', 'polling'],
    });
    if (socket) {
      socket.on('connect', () => {
        setSocketConnected(true);
        socket.emit('admin:join');
      });
      socket.on('disconnect', () => {
        setSocketConnected(false);
      });
      socket.on('jobs:updated', scheduleRefresh);
      socket.on('admin:orders_updated', scheduleRefresh);
      socket.on('admin:order_created', (newOrder: any) => {
        if (newOrder?.id) {
          setOrders((prev) => {
            const exists = prev.some(
              (o) =>
                o.id === newOrder.id ||
                (newOrder.rawId && (o.rawId === newOrder.rawId || o.id.includes(newOrder.rawId)))
            );
            const mapped = mapBackendOrders([newOrder])[0];
            if (exists) {
              return prev.map((o) =>
                o.id === newOrder.id || (newOrder.rawId && o.rawId === newOrder.rawId)
                  ? { ...o, ...mapped }
                  : o
              );
            }
            return [mapped, ...prev];
          });
          setRecentNewOrderIds((prev) => [newOrder.id, ...prev.slice(0, 9)]);
        }
        scheduleRefresh();
      });
      socket.on('admin:order_status_changed', (payload: any) => {
        if (payload?.orderId) {
          setOrders((prev) =>
            prev.map((o) => {
              const match =
                o.id === payload.orderId ||
                o.id.includes(payload.orderId) ||
                (o.rawId && o.rawId === payload.orderId);
              if (match) {
                return {
                  ...o,
                  status: payload.status || o.status,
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
        scheduleRefresh();
      });
      socket.on('workers:status_updated', (payload: { workerId?: string; isOnline?: boolean }) => {
        if (payload?.workerId) {
          setUsers((prev) =>
            prev.map((u) =>
              u.id === payload.workerId ? { ...u, isOnline: Boolean(payload.isOnline) } : u
            )
          );
        }
        scheduleRefresh();
      });
      socket.on('admin:online_users', (onlineUserIds: string[]) => {
        if (Array.isArray(onlineUserIds)) {
          setUsers((prev) =>
            prev.map((u) =>
              u.role === 'CUSTOMER'
                ? { ...u, isOnline: onlineUserIds.includes(u.id) }
                : u
            )
          );
        }
      });
      socket.on('admin:user_status_changed', (payload: { userId?: string; isOnline?: boolean }) => {
        if (payload?.userId) {
          setUsers((prev) =>
            prev.map((u) =>
              u.id === payload.userId && u.role === 'CUSTOMER'
                ? { ...u, isOnline: Boolean(payload.isOnline) }
                : u
            )
          );
        }
      });
      socket.on('users:updated', scheduleRefresh);
      socket.on('admin:accounts_updated', scheduleRefresh);
      socket.on('kyc:updated', scheduleRefresh);
      socket.on('tickets:updated', scheduleRefresh);
      socket.on('wallet:updated', scheduleRefresh);
    }

    if ((import.meta as any).env?.DEV) {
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
    }

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      socket.disconnect();
    };
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const isOtpRoute = currentPath.toLowerCase().replace(/\/$/, '') === '/otp';
  if (isOtpRoute) {
    return <OtpPage />;
  }

  // Count active running orders
  const activeOrdersCount = orders.filter((o) =>
    ['FINDING_WORKERS', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'].includes(o.status)
  ).length;

  // Toggle user active / banned (lưu DB + đẩy socket xuống App)
  const handleToggleUserStatus = async (userId: string) => {
    const target = users.find((u) => u.id === userId);
    const newStatus = target?.status === 'BANNED' ? 'ACTIVE' : 'BANNED';
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, status: newStatus } : u))
    );
    try {
      await adminFetch(`${ADMIN_API}/users/${userId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          reason: newStatus === 'BANNED' ? 'Tài khoản bị khóa bởi Quản trị viên' : 'Tài khoản đã được mở khóa',
        }),
      });
      fetchLiveAdminData();
    } catch {}
  };

  // 3.3. Admin Force Cancel Order (lưu DB + đóng đơn realtime trên App)
  const handleForceCancelOrder = async (
    orderId: string,
    reason: string,
    refundFull: boolean,
    workerComp: number
  ) => {
    const matchedOrder = orders.find((o) => o.id === orderId || o.rawId === orderId);
    const backendId = encodeURIComponent(matchedOrder?.rawId || orderId);
    try {
      const res = await adminFetch(`${ADMIN_API}/orders/${backendId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, refundFull }),
      });
      if (res.ok) {
        fetchLiveAdminData();
      }
    } catch {}
    let targetOrder: Order | undefined;
    setOrders((prev) =>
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
    <div className="min-h-screen bg-[#050814] text-slate-100 flex relative overflow-x-hidden">
      {/* Liquid Mesh Ambient Orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 -left-32 w-[640px] h-[640px] bg-sky-500/20 rounded-full blur-[150px]" />
        <div className="absolute top-1/4 -right-32 w-[600px] h-[600px] bg-indigo-500/20 rounded-full blur-[160px]" />
        <div className="absolute -bottom-44 left-1/3 w-[560px] h-[560px] bg-cyan-400/15 rounded-full blur-[160px]" />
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
        <main className="flex-1 pt-24 pb-10 px-6 sm:px-8 max-w-[1600px] w-full mx-auto">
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
              onRefreshOrders={fetchLiveAdminData}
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
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/'
  );

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname.replace(/\/+$/, '') || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (pathname === '/gioi-thieu') {
    return (
      <IntroLandingPage
        onGoToAdmin={() => {
          window.history.pushState({}, '', '/');
          setPathname('/');
        }}
      />
    );
  }

  return (
    <AuthProvider>
      <AdminApp />
    </AuthProvider>
  );
}
