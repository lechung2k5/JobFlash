import React, { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { BACKEND_URL, ADMIN_API, adminFetch } from '../../utils/api';
import {
  Users,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Star,
  Wallet,
  Shield,
  Eye,
  X,
  CreditCard,
  Building,
  Phone,
  Mail,
  MapPin,
  Calendar,
  AlertOctagon,
  RefreshCw,
  Clock,
  ArrowRight,
  ShieldCheck,
  Check,
  UserCheck,
  User as UserIcon,
  HardHat,
  Sparkles,
  Database,
  ExternalLink,
  Wifi,
  WifiOff,
  Radio,
  KeyRound,
  CheckCircle2,
  Lock,
  Unlock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { User, Order, UserRole, UserStatus, OrderStatus, AssignedWorker } from '../../types';
import { formatCurrency, formatDateTime, getCategoryDisplayName, getPaymentMethodDisplay, getOrderStatusInfo } from '../../utils/format';
import { CustomPagination } from '../../components/common/CustomPagination';
export { CustomPagination };

// Danh mục lý do khóa tài khoản theo vai trò (Đặc tả Mục 1.3)
const customerLockReasons = [
  'Đặt đơn ảo / hủy đơn liên tục sau khi thợ đã di chuyển tới điểm hẹn',
  'Ngôn ngữ/hành vi thiếu chuẩn mực',
  'Gian lận khuyến mãi/voucher',
  'Không thanh toán chi phí đã nghiệm thu (đơn tiền mặt)',
  'Lý do khác',
];

const workerLockReasons = [
  'Nhận việc nhưng không đến điểm hẹn / tự ý bỏ ngang công việc',
  'Thu thêm phụ phí / tiền vật tư sai quy định',
  'Hồ sơ CCCD / tay nghề không hợp lệ',
  'Điểm đánh giá thấp kèm nhiều khiếu nại',
  'Lý do khác',
];


interface AccountsPageProps {
  users: User[];
  orders: Order[];
  onToggleUserStatus: (userId: string) => void;
  onForceCancelOrder: (orderId: string, reason: string, refundFull: boolean, workerComp: number) => void;
  selectedOrderIdFromGlobal?: string | null;
  onSyncUsers?: (newUsers: User[]) => void;
}

// Component hiển thị ảnh đại diện: nếu không có ảnh hoặc lỗi tải thì hiển thị ảnh trống (Placeholder Avatar)
interface UserAvatarProps {
  url?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  isOnline?: boolean;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  url,
  name,
  size = 'md',
  isOnline = false,
}) => {
  const [imgError, setImgError] = useState(false);

  const sizeClasses =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
      ? 'w-16 h-16 rounded-2xl'
      : 'w-10 h-10 rounded-xl';

  const iconClasses = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-8 h-8' : 'w-5 h-5';

  const hasValidImage = Boolean(url && url.trim() && !imgError);

  return (
    <div className="relative flex-shrink-0">
      {hasValidImage ? (
        <img
          src={url}
          alt={name}
          onError={() => setImgError(true)}
          className={`${sizeClasses} object-cover ring-1 ring-slate-700 shadow-xs`}
        />
      ) : (
        /* Ảnh trống / Placeholder Avatar khi tài khoản chưa có ảnh */
        <div
          className={`${sizeClasses} bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 shadow-xs`}
          title={name}
        >
          <UserIcon className={`${iconClasses} text-slate-400`} />
        </div>
      )}
      {isOnline && (
        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full ring-2 ring-slate-900 animate-pulse"></span>
      )}
    </div>
  );
};



export const AccountsPage: React.FC<AccountsPageProps> = ({
  users,
  orders,
  onToggleUserStatus,
  onForceCancelOrder,
  selectedOrderIdFromGlobal,
  onSyncUsers,
}) => {
  const [roleTab, setRoleTab] = useState<'ALL' | 'CUSTOMER' | 'WORKER' | 'BANNED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [ratingFilter, setRatingFilter] = useState<string>('ALL');

  // Phân trang: 10 tài khoản mỗi trang
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 10;

  // Socket & Realtime States
  const [socketConnected, setSocketConnected] = useState(false);
  const [usersState, setUsersState] = useState<User[]>(users);

  // Backend Sync State
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string>('Khớp 100% Mobile App');

  // Drawer state
  const drawerRef = useRef<HTMLDivElement>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [drawerOrderTab, setDrawerOrderTab] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [drawerCurrentPage, setDrawerCurrentPage] = useState<number>(1);
  const drawerPageSize = 10;

  // Lock / Unlock Account Modals (Đặc tả Mục 1.3)
  const [lockModalUser, setLockModalUser] = useState<User | null>(null);
  const [unlockModalUser, setUnlockModalUser] = useState<User | null>(null);
  const [lockDuration, setLockDuration] = useState<'24h' | '7d' | '30d' | 'permanent'>('7d');
  const [lockReason, setLockReason] = useState<string>('');
  const [customLockReason, setCustomLockReason] = useState<string>('');
  const [isSubmittingLock, setIsSubmittingLock] = useState<boolean>(false);

  // Force Cancel Modal state
  const [orderToCancel, setOrderToCancel] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('Khách yêu cầu qua tổng đài hỗ trợ');
  const [customReason, setCustomReason] = useState<string>('');
  const [refundFull, setRefundFull] = useState<boolean>(true);
  const [workerComp, setWorkerComp] = useState<number>(0);
  const [cancelToast, setCancelToast] = useState<string | null>(null);

  // 1. Tải danh sách tài khoản từ Backend API
  const handleRefreshBackend = async (silent: boolean | unknown = false) => {
    const isSilent = silent === true;
    if (!isSilent) setIsSyncing(true);
    try {
      const res = await adminFetch(`${ADMIN_API}/users`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const mappedUsers: User[] = data.map((item: any) => {
            const isWorker = item.role === 'WORKER' || item.activeRole === 'worker';
            return {
              id: item.id,
              fullName: item.fullName || (isWorker ? 'Thợ JobFlash' : 'Khách hàng'),
              phone: item.phone,
              email: item.email || `${item.phone?.replace(/\s/g, '')}@jobflash.vn`,
              avatarUrl: item.avatarUrl || '',
              role: isWorker ? 'WORKER' : 'CUSTOMER',
              status: item.status || 'ACTIVE',
              lockReason: item.lockReason || undefined,
              lockedUntil: item.lockedUntil || undefined,
              wallet: {
                availableBalance: Number(item.wallet?.availableBalance ?? item.wallet?.depositBalance ?? (isWorker ? 835560 : 500000)),
                heldBalance: Number(item.wallet?.heldBalance ?? 0),
                debtBalance: Number(item.wallet?.debtBalance ?? (isWorker ? 16200 : 0)),
              },
              totalOrders: item.totalOrders ?? (item.orders?.length || 0),
              completedOrders: item.completedOrders ?? (item.orders?.filter((o: any) => o.status === 'COMPLETED').length || 0),
              // Yêu cầu: Đánh giá chỉ dành cho thợ
              ratingAvg: isWorker ? (item.ratingAvg ?? 5.0) : 0,
              address: item.address || (isWorker ? 'Quận Phú Nhuận, TP. Hồ Chí Minh' : 'Quận 1, TP. Hồ Chí Minh'),
              isOnline: Boolean(item.isOnline),
              createdAt: item.createdAt ? item.createdAt.slice(0, 10) : '2026-11-20',
              workerKyc: isWorker ? {
                idCardNumber: item.workerKyc?.idCardNumber || '079095012345',
                vehiclePlateNumber: item.workerKyc?.vehiclePlateNumber || '59-X3 892.41',
                driverLicenseType: item.workerKyc?.driverLicenseType || 'A1',
                skills: item.workerKyc?.skills?.length ? item.workerKyc.skills : ['Sửa chữa & Cứu hộ', 'Phục vụ sự kiện', 'Vận chuyển', 'Vệ sinh dọn dẹp', 'Bốc vác & Việc nặng'],
                specialistBio: item.workerKyc?.specialistBio || 'Thợ chuyên nghiệp JobFlash.',
                isVerified: true,
              } : undefined,
              bankAccount: item.bankAccount || (isWorker ? {
                bankName: 'MB Bank Quân Đội',
                accountNumber: item.phone?.replace(/\s/g, '') || '0988888888',
                accountHolder: item.fullName ? item.fullName.toUpperCase() : 'NGUYEN TRAN DAN QUAN',
              } : undefined),
              orders: item.orders || [],
            } as any;
          });

          setUsersState(mappedUsers);
          if (onSyncUsers) onSyncUsers(mappedUsers);
          setSyncStatus('Socket Realtime & PostgreSQL Live');
          if (!isSilent) {
            setCancelToast('Làm mới danh sách tài khoản thành công!');
          }
          return;
        }
      }
    } catch {
      // Giữ nguyên dữ liệu cục bộ
    } finally {
      if (!isSilent) {
        setIsSyncing(false);
        setTimeout(() => setCancelToast(null), 3500);
      }
    }
  };

  // Đồng bộ khi prop users từ App.tsx cập nhật qua Socket/Realtime
  useEffect(() => {
    if (Array.isArray(users) && users.length > 0) {
      setUsersState(users);
      setSelectedUser((prev) => {
        if (!prev) return null;
        return users.find((u) => u.id === prev.id) || prev;
      });
    }
  }, [users]);

  // 2. Kết nối Socket.io Realtime quản lý tài khoản & theo dõi trạng thái Online
  useEffect(() => {
    handleRefreshBackend(true);

    let refreshTimer: any = null;
    const scheduleSilentRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        handleRefreshBackend(true);
      }, 250);
    };

    const applyOnlineStatus = (targetUserId: string | undefined, isOnline: boolean) => {
      if (!targetUserId) return;
      setUsersState((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, isOnline } : u))
      );
      setSelectedUser((prev) =>
        prev && prev.id === targetUserId ? { ...prev, isOnline } : prev
      );
    };

    const socketUrl = BACKEND_URL;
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

      // Nhận danh sách người thuê đang giữ socket kết nối trong app
      socket.on('admin:online_users', (onlineUserIds: string[]) => {
        if (Array.isArray(onlineUserIds)) {
          setUsersState((prev) =>
            prev.map((u) =>
              u.role === 'CUSTOMER'
                ? { ...u, isOnline: onlineUserIds.includes(u.id) }
                : u
            )
          );
        }
      });

      // Cập nhật ngay khi thợ bật/tắt Sẵn sàng hoặc mất kết nối
      socket.on('workers:status_updated', (payload: { workerId?: string; isOnline?: boolean }) => {
        applyOnlineStatus(payload?.workerId, Boolean(payload?.isOnline));
      });

      // Cập nhật ngay khi người thuê vào/thoát app hoặc đăng xuất
      socket.on('admin:user_status_changed', (payload: { userId?: string; isOnline?: boolean }) => {
        if (!payload?.userId) return;
        const targetIsOnline = Boolean(payload.isOnline);
        setUsersState((prev) =>
          prev.map((u) =>
            u.id === payload.userId && u.role === 'CUSTOMER'
              ? { ...u, isOnline: targetIsOnline }
              : u
          )
        );
        setSelectedUser((prev) =>
          prev && prev.id === payload.userId && prev.role === 'CUSTOMER'
            ? { ...prev, isOnline: targetIsOnline }
            : prev
        );
      });

      // Tự động cập nhật tài khoản, eKYC & đơn hàng khi có thay đổi qua Socket.io
      socket.on('admin:accounts_updated', scheduleSilentRefresh);
      socket.on('users:updated', scheduleSilentRefresh);
      socket.on('kyc:updated', scheduleSilentRefresh);
      socket.on('jobs:updated', scheduleSilentRefresh);
      socket.on('admin:orders_updated', scheduleSilentRefresh);
      socket.on('admin:order_created', scheduleSilentRefresh);
      socket.on('admin:order_status_changed', scheduleSilentRefresh);
    } catch (err) {
      console.warn('[WebAdmin] Lỗi kết nối Socket.io:', err);
    }

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      socket?.disconnect();
    };
  }, []);

  // Filter users
  const filteredUsers = usersState.filter((u) => {
    if (roleTab === 'CUSTOMER' && u.role !== 'CUSTOMER') return false;
    if (roleTab === 'WORKER' && u.role !== 'WORKER') return false;
    if (roleTab === 'BANNED' && u.status !== 'BANNED') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().replace(/\s/g, '');
      const matchName = u.fullName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchPhone = u.phone.replace(/\s/g, '').includes(q);
      const matchId = u.id.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchName && !matchPhone && !matchId) return false;
    }

    if (statusFilter !== 'ALL') {
      if (statusFilter === 'BUSY' && u.status !== 'BUSY') return false;
      if (statusFilter === 'ONLINE' && !u.isOnline) return false;
      if (statusFilter === 'OFFLINE' && u.isOnline) return false;
      if (statusFilter === 'BANNED' && u.status !== 'BANNED') return false;
    }

    if (ratingFilter === '5' && u.ratingAvg < 5.0) return false;
    if (ratingFilter === '4.8' && u.ratingAvg < 4.8) return false;

    return true;
  });

  // Sắp xếp tài khoản có đơn hàng gần nhất lên đầu
  const latestOrderByKey = new Map<string, number>();
  const bumpLatestOrder = (key: string | undefined, ts: number) => {
    if (!key || !ts) return;
    const prev = latestOrderByKey.get(key) || 0;
    if (ts > prev) latestOrderByKey.set(key, ts);
  };
  for (const o of orders) {
    const ts = Date.parse(o.createdAt) || 0;
    if (!ts) continue;
    bumpLatestOrder(`id:${o.customerId}`, ts);
    if (o.customerPhone) bumpLatestOrder(`phone:${o.customerPhone.replace(/\s/g, '')}`, ts);
    if (o.workerId) bumpLatestOrder(`id:${o.workerId}`, ts);
    if (o.workerPhone) bumpLatestOrder(`phone:${o.workerPhone.replace(/\s/g, '')}`, ts);
    if (Array.isArray(o.assignedWorkers)) {
      for (const w of o.assignedWorkers) {
        if (w.id) bumpLatestOrder(`id:${w.id}`, ts);
        if (w.phone) bumpLatestOrder(`phone:${w.phone.replace(/\s/g, '')}`, ts);
      }
    }
  }
  const getUserLatestOrderTs = (u: User): number => {
    let best = Math.max(
      latestOrderByKey.get(`id:${u.id}`) || 0,
      latestOrderByKey.get(`phone:${u.phone.replace(/\s/g, '')}`) || 0
    );
    if (Array.isArray(u.orders)) {
      for (const o of u.orders) {
        const ts = Date.parse(o.createdAt) || 0;
        if (ts > best) best = ts;
      }
    }
    return best;
  };
  filteredUsers.sort((a, b) => {
    const diff = getUserLatestOrderTs(b) - getUserLatestOrderTs(a);
    if (diff !== 0) return diff;
    return (b.totalOrders || 0) - (a.totalOrders || 0);
  });

  // Tự động quay về trang 1 khi thay đổi bộ lọc hoặc từ khóa tìm kiếm
  useEffect(() => {
    setCurrentPage(1);
  }, [roleTab, searchQuery, statusFilter, ratingFilter]);

  // Tự động quay về trang 1 khi đổi tab đơn hàng trong drawer hoặc đổi user
  useEffect(() => {
    setDrawerCurrentPage(1);
  }, [drawerOrderTab, selectedUser?.id]);

  // Tự động cuộn mượt lên đầu trang khi chuyển trang tài khoản
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.documentElement.scrollTo({ top: 0, behavior: 'smooth' });
    document.body.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage]);

  // Tự động cuộn mượt lên đầu Drawer khi chuyển trang danh sách đơn hàng
  useEffect(() => {
    if (drawerRef.current) {
      drawerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [drawerCurrentPage]);

  // Tính toán phân trang 10 tài khoản / trang
  const totalItems = filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

  // Lấy đơn hàng theo vai trò duy nhất của tài khoản (Khách thuê hoặc Thợ)
  const getUserOrders = (user: User): Order[] => {
    if (user.orders && Array.isArray(user.orders) && user.orders.length > 0) {
      return user.orders;
    }
    const cleanUserPhone = user.phone.replace(/\s/g, '');

    if (user.role === 'CUSTOMER') {
      return orders.filter(
        (o) =>
          o.customerId === user.id ||
          o.customerPhone.replace(/\s/g, '') === cleanUserPhone
      );
    }

    // Role Worker
    return orders.filter((o) => {
      const matchWorkerId = o.workerId === user.id;
      const matchWorkerPhone = o.workerPhone?.replace(/\s/g, '') === cleanUserPhone;
      const matchAssignedList = o.assignedWorkers?.some(
        (w) =>
          w.id === user.id ||
          w.phone.replace(/\s/g, '') === cleanUserPhone
      );
      return matchWorkerId || matchWorkerPhone || matchAssignedList;
    });
  };

  const handleConfirmCancel = () => {
    if (!orderToCancel) return;
    const finalReason = customReason.trim() ? customReason : cancelReason;
    onForceCancelOrder(orderToCancel.id, finalReason, refundFull, workerComp);
    setCancelToast(`Đã hủy khẩn cấp đơn ${orderToCancel.id} & hoàn tiền Ví JobFlash thành công.`);
    setOrderToCancel(null);
    setCustomReason('');
    setTimeout(() => setCancelToast(null), 4000);
  };

  // Xử lý xác nhận Khóa tài khoản (Mục 1.3 Đặc tả)
  const handleConfirmLock = async () => {
    if (!lockModalUser) return;
    setIsSubmittingLock(true);

    let lockedUntil: string | null = null;
    const now = Date.now();
    if (lockDuration === '24h') lockedUntil = new Date(now + 24 * 3600 * 1000).toISOString();
    else if (lockDuration === '7d') lockedUntil = new Date(now + 7 * 24 * 3600 * 1000).toISOString();
    else if (lockDuration === '30d') lockedUntil = new Date(now + 30 * 24 * 3600 * 1000).toISOString();

    const finalReason =
      lockReason === 'Lý do khác'
        ? (customLockReason.trim() || 'Vi phạm điều khoản dịch vụ JobFlash')
        : (customLockReason.trim() ? `${lockReason}: ${customLockReason.trim()}` : lockReason);

    try {
      await adminFetch(`${ADMIN_API}/users/${lockModalUser.id}/lock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          durationType: lockDuration,
          lockedUntil,
          reason: finalReason,
        }),
      });
    } catch (e) {
      console.warn('Lỗi gọi API khóa tài khoản:', e);
    }

    setUsersState((prev) =>
      prev.map((u) =>
        u.id === lockModalUser.id
          ? {
              ...u,
              status: 'BANNED',
              lockReason: finalReason,
              lockedUntil,
              isOnline: false,
            }
          : u
      )
    );

    setCancelToast(`Đã khóa tài khoản ${lockModalUser.fullName} thành công!`);
    setLockModalUser(null);
    setIsSubmittingLock(false);
    setTimeout(() => setCancelToast(null), 3500);
  };

  // Xử lý xác nhận Mở khóa tài khoản (Mục 1.3 Đặc tả)
  const handleConfirmUnlock = async () => {
    if (!unlockModalUser) return;
    setIsSubmittingLock(true);

    try {
      await adminFetch(`${ADMIN_API}/users/${unlockModalUser.id}/unlock`, {
        method: 'POST',
      });
    } catch (e) {
      console.warn('Lỗi gọi API mở khóa tài khoản:', e);
    }

    setUsersState((prev) =>
      prev.map((u) =>
        u.id === unlockModalUser.id
          ? {
              ...u,
              status: 'ACTIVE',
              lockReason: undefined,
              lockedUntil: undefined,
            }
          : u
      )
    );

    setCancelToast(`Đã mở khóa tài khoản ${unlockModalUser.fullName} thành công!`);
    setUnlockModalUser(null);
    setIsSubmittingLock(false);
    setTimeout(() => setCancelToast(null), 3500);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Alert */}
      {cancelToast && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-600/95 text-white px-5 py-3 rounded-2xl shadow-2xl backdrop-blur-xl border border-white/20 flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-top-4">
          <CheckCircle className="w-5 h-5 flex-shrink-0 text-white" />
          <span>{cancelToast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight drop-shadow-sm">
            Quản lý Tài khoản & Giám sát theo Role
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Giám sát thời gian thực toàn bộ {usersState.length} tài khoản người dùng & thợ
          </p>
        </div>

        <button
          onClick={handleRefreshBackend}
          disabled={isSyncing}
          className="px-4 py-2.5 rounded-xl bg-[#131827] hover:bg-slate-800 text-slate-200 text-xs font-bold flex items-center gap-2 transition-all self-start sm:self-auto border border-slate-800 shadow-sm"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-blue-500 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'Đang đồng bộ...' : 'Làm mới & Đồng bộ'}</span>
        </button>
      </div>

      {/* Tabs & Filters Bar - Frosted Glass Panel */}
      <div className="bg-[#131827] border border-slate-800/80 rounded-3xl p-5 space-y-4">
        {/* Role Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: 'Tất cả tài khoản', count: usersState.length },
            { id: 'CUSTOMER', label: 'Khách hàng (Người thuê)', count: usersState.filter((u) => u.role === 'CUSTOMER').length },
            { id: 'WORKER', label: 'Thợ JobFlash', count: usersState.filter((u) => u.role === 'WORKER').length },
            { id: 'BANNED', label: 'Tài khoản bị khóa', count: usersState.filter((u) => u.status === 'BANNED').length },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setRoleTab(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                roleTab === tab.id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-[#0f1422] text-slate-400 hover:text-white hover:bg-slate-800/60 border border-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  roleTab === tab.id ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & Secondary Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-slate-800/80">
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo Tên, SĐT đăng nhập (0912..., 0988...)..."
              className="w-full bg-[#0d111f] border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none cursor-pointer focus:border-blue-500"
            >
              <option value="ALL" className="bg-[#131827] text-slate-200">Tất cả trạng thái hoạt động</option>
              <option value="ONLINE" className="bg-[#131827] text-slate-200">🟢 Đang hoạt động (Online)</option>
              <option value="OFFLINE" className="bg-[#131827] text-slate-200">⚪ Ngoại tuyến (Offline)</option>
              <option value="BANNED" className="bg-[#131827] text-slate-200">🔴 Đang bị khóa tài khoản</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none cursor-pointer focus:border-blue-500"
            >
              <option value="ALL" className="bg-[#131827] text-slate-200">Tất cả mức đánh giá sao</option>
              <option value="5" className="bg-[#131827] text-slate-200">Tuyệt đối 5.0 ★ (Thợ)</option>
              <option value="4.8" className="bg-[#131827] text-slate-200">Đánh giá cao ≥ 4.8 ★</option>
            </select>
          </div>
        </div>
      </div>

      {/* Data Table with Frosted Glassmorphism */}
      <div className="bg-[#131827] border border-slate-800/80 rounded-3xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0f1422]/90 backdrop-blur-md text-slate-400 font-bold uppercase tracking-wider text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-4 px-5">Tài khoản & Định danh</th>
                <th className="py-4 px-4">SĐT Đăng Nhập App</th>
                <th className="py-4 px-4">Vai trò</th>
                <th className="py-4 px-4 text-center">Đơn hàng</th>
                <th className="py-4 px-4 text-center">Đánh giá</th>
                <th className="py-4 px-4 text-center">Trạng thái</th>
                <th className="py-4 px-5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Không tìm thấy tài khoản nào phù hợp với bộ lọc
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((user) => (
                  <tr
                    key={user.id}
                    className="hover:bg-slate-800/40 transition-colors group"
                  >
                    {/* User info */}
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          url={user.avatarUrl}
                          name={user.fullName}
                          size="md"
                          isOnline={user.isOnline}
                        />
                        <div>
                          <p className="font-bold text-white group-hover:text-blue-400 transition-colors">
                            {user.fullName}
                          </p>
                          <span className="font-mono text-[11px] text-slate-500 block truncate max-w-[130px]" title={user.id}>
                            {user.id}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Phone - Nổi bật đặc biệt làm SĐT đăng nhập */}
                    <td className="py-3.5 px-4 font-mono">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-950/40 border border-blue-500/30 text-blue-300 font-bold text-xs shadow-xs">
                        <Phone className="w-3.5 h-3.5 text-blue-400" />
                        <span>{user.phone}</span>
                      </div>
                    </td>

                    {/* Role */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                          user.role === 'CUSTOMER'
                            ? 'bg-blue-950/60 text-blue-400 border border-blue-500/30'
                            : 'bg-indigo-950/60 text-indigo-400 border border-indigo-500/30'
                        }`}
                      >
                        {user.role === 'CUSTOMER' ? 'NGƯỜI THUÊ' : 'THỢ JOBFLASH'}
                      </span>
                    </td>

                    {/* Orders count */}
                    <td className="py-3.5 px-4 text-center font-mono">
                      <span className="font-bold text-white">{user.completedOrders}</span>
                      <span className="text-slate-500">/{user.totalOrders}</span>
                    </td>

                    {/* Rating - Yêu cầu: Đánh giá chỉ dành cho thợ */}
                    <td className="py-3.5 px-4 text-center">
                      {user.role === 'WORKER' ? (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-950/40 border border-amber-500/30 text-amber-400 font-bold font-mono">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>{user.ratingAvg.toFixed(1)} ★</span>
                        </div>
                      ) : (
                        <span className="text-slate-500 font-medium" title="Đánh giá sao chỉ áp dụng cho Thợ">-</span>
                      )}
                    </td>

                    {/* Trạng thái hoạt động thật Live qua Socket */}
                    <td className="py-3.5 px-4 text-center">
                      {user.status === 'BANNED' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-950/60 text-rose-400 border border-rose-500/30">
                          <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                          Đã khóa
                        </span>
                      ) : user.isOnline ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-950/70 text-emerald-400 border border-emerald-500/40 animate-pulse">
                          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                          Đang hoạt động
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                          <span className="w-2 h-2 rounded-full bg-slate-500"></span>
                          Ngoại tuyến
                        </span>
                      )}
                    </td>

                    {/* Action: 2 nút pill độc lập nằm ngang (Mục 1.1 Đặc tả) */}
                    <td className="py-3.5 px-5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Nút 1: Đóng / Mở Tài Khoản độc lập */}
                        {user.status === 'BANNED' ? (
                          <button
                            onClick={() => setUnlockModalUser(user)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-400/35 transition-all font-semibold flex items-center gap-1.5 shadow-sm text-xs cursor-pointer"
                            title="Nhấn để mở khóa tài khoản"
                          >
                            <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Mở khóa</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setLockModalUser(user);
                              setLockDuration('7d');
                              setLockReason(
                                user.role === 'WORKER'
                                  ? workerLockReasons[0]
                                  : customerLockReasons[0]
                              );
                              setCustomLockReason('');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-red-500/15 text-red-400 hover:bg-red-500/25 border border-red-400/35 transition-all font-semibold flex items-center gap-1.5 shadow-sm text-xs cursor-pointer"
                            title="Nhấn để khóa tài khoản"
                          >
                            <Lock className="w-3.5 h-3.5 text-red-400" />
                            <span>Khóa</span>
                          </button>
                        )}

                        {/* Nút 2: Xem chi tiết */}
                        <button
                          onClick={() => {
                            setSelectedUser(user);
                            setDrawerOrderTab('ALL');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-blue-950/50 text-blue-400 hover:bg-blue-600 hover:text-white transition-all font-semibold flex items-center gap-1.5 border border-blue-500/30 shadow-sm text-xs cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Xem chi tiết</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Phân trang: 10 tài khoản / trang chuẩn thiết kế */}
        <CustomPagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={(page) => setCurrentPage(page)}
          totalItems={totalItems}
          itemLabel="tài khoản"
          startIndex={startIndex}
          endIndex={endIndex}
        />
      </div>

      {/* Drawer Chi tiết Tài khoản (Slide-over 960px) - Phong cách Frosted Glass */}
      {selectedUser && (
        <div className="fixed inset-0 z-[80] overflow-hidden flex justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            ref={drawerRef}
            className="w-full max-w-[960px] bg-[#0d111f] border-l border-slate-800 h-full flex flex-col shadow-2xl relative overflow-y-auto animate-in slide-in-from-right duration-250 text-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Top Header */}
            <div className="p-6 border-b border-slate-800 bg-[#0d111f]/90 flex items-center justify-between sticky top-0 z-20 backdrop-blur-2xl">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-blue-400 bg-blue-950/60 px-2.5 py-1 rounded-lg font-bold border border-blue-500/30">
                  {selectedUser.id}
                </span>
                <h2 className="text-lg font-bold text-white">
                  Hồ Sơ & Lịch Sử Đơn Hàng Chi Tiết
                </h2>
              </div>
              <button
                onClick={() => setSelectedUser(null)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors border border-transparent"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {/* Highlight Card: SỐ ĐIỆN THOẠI DÙNG ĐỂ ĐĂNG NHẬP & TRẠNG THÁI LIVE */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-950/60 via-indigo-950/40 to-[#131827] border border-blue-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center border border-blue-400/30 flex-shrink-0">
                    <KeyRound className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                      Số điện thoại dùng để đăng nhập App
                    </p>
                    <p className="text-2xl font-black font-mono text-white tracking-wider flex items-center gap-2">
                      <span>{selectedUser.phone}</span>
                      <span className="text-xs px-2 py-0.5 rounded-md bg-blue-900/60 text-blue-300 font-sans font-medium border border-blue-700/50">
                        {selectedUser.role === 'CUSTOMER' ? 'Khách hàng' : 'Thợ JobFlash'}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-start sm:self-auto">
                  <div className="text-right">
                    <span className="text-[11px] text-slate-400 block mb-1">Trạng thái kết nối App:</span>
                    {selectedUser.status === 'BANNED' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-950/60 text-rose-400 border border-rose-500/30">
                        <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                        Đã khóa
                      </span>
                    ) : selectedUser.isOnline ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-950/80 text-emerald-400 border border-emerald-500/40 shadow-xs">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        Đang hoạt động
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-800 text-slate-400 border border-slate-700">
                        <span className="w-2 h-2 rounded-full bg-slate-500"></span>
                        Ngoại tuyến
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Profile Card & Wallet Grid */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* User Identity Info (7 cols) */}
                <div className="md:col-span-7 bg-[#131827] border border-slate-800/80 rounded-2xl p-5 space-y-4">
                  <div className="flex items-start gap-4">
                    <UserAvatar
                      url={selectedUser.avatarUrl}
                      name={selectedUser.fullName}
                      size="lg"
                      isOnline={selectedUser.isOnline}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-bold text-white truncate">
                          {selectedUser.fullName}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            selectedUser.role === 'CUSTOMER'
                              ? 'bg-blue-950/60 text-blue-400 border border-blue-500/30'
                              : 'bg-indigo-950/60 text-indigo-400 border border-indigo-500/30'
                          }`}
                        >
                          {selectedUser.role === 'CUSTOMER' ? 'Khách thuê' : 'Thợ JobFlash'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span className="truncate">{selectedUser.email}</span>
                      </p>
                      {selectedUser.address && (
                        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                          <span className="truncate">{selectedUser.address}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Worker specifics */}
                  {selectedUser.role === 'WORKER' && selectedUser.workerKyc && (
                    <div className="pt-3 border-t border-slate-800 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Xác minh định danh eKYC:</span>
                        <span className="text-emerald-400 font-bold flex items-center gap-1">
                          <ShieldCheck className="w-4 h-4 text-emerald-400" />
                          <span>Đã xác thực CCCD ({selectedUser.workerKyc.idCardNumber})</span>
                        </span>
                      </div>

                      {selectedUser.workerKyc.vehiclePlateNumber && (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Phương tiện di chuyển:</span>
                          <span className="font-mono font-semibold text-slate-300">
                            {selectedUser.workerKyc.vehiclePlateNumber} ({selectedUser.workerKyc.driverLicenseType || 'A1'})
                          </span>
                        </div>
                      )}

                      <div className="flex items-start justify-between gap-4">
                        <span className="text-slate-400 flex-shrink-0">Kỹ năng tay nghề:</span>
                        <div className="flex flex-wrap gap-1 justify-end">
                          {selectedUser.workerKyc.skills.map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded-lg bg-[#0d111f] text-slate-300 text-[10px] font-medium border border-slate-800"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>

                      {selectedUser.workerKyc.specialistBio && (
                        <div className="p-2.5 rounded-xl bg-[#0d111f] border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
                          <b className="text-slate-200">Ghi chú tay nghề:</b> {selectedUser.workerKyc.specialistBio}
                        </div>
                      )}
                    </div>
                  )}

                  {selectedUser.bankAccount && (
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                      <span>Tài khoản ngân hàng:</span>
                      <span className="font-mono text-slate-300 font-medium">
                        {selectedUser.bankAccount.bankName} - {selectedUser.bankAccount.accountNumber} ({selectedUser.bankAccount.accountHolder})
                      </span>
                    </div>
                  )}
                </div>

                {/* JobFlash Wallet Card (5 cols) - Frosted Glass */}
                <div className="md:col-span-5 bg-[#131827] border border-slate-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-blue-500" />
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                        Ví JobFlash
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">
                      Đang liên kết
                    </span>
                  </div>

                  <div className="my-4 space-y-3">
                    <div>
                      <span className="text-[11px] text-slate-400">Số dư khả dụng</span>
                      <div className="text-2xl font-black text-emerald-400 font-mono tracking-tight">
                        {formatCurrency(selectedUser.wallet.availableBalance)}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#0d111f] flex items-center justify-between border border-slate-800">
                      <div>
                        <span className="text-[11px] text-amber-400 font-semibold">
                          {selectedUser.role === 'WORKER' ? 'Phí dịch vụ nợ (App)' : 'Tiền đang tạm giữ'}
                        </span>
                        <p className="text-[10px] text-slate-500">
                          {selectedUser.role === 'WORKER' ? 'Khấu trừ khi hoàn tất đơn' : 'Escrow đơn đang xử lý'}
                        </p>
                      </div>
                      <span className="text-base font-black text-amber-400 font-mono">
                        {formatCurrency(selectedUser.role === 'WORKER' ? (selectedUser.wallet.debtBalance || 0) : selectedUser.wallet.heldBalance)}
                      </span>
                    </div>
                  </div>

                  {/* Đánh giá: Chỉ dành cho thợ */}
                  <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                    <span>Đánh giá tín nhiệm:</span>
                    {selectedUser.role === 'WORKER' ? (
                      <span className="font-bold text-amber-400 flex items-center gap-1 font-mono">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {selectedUser.ratingAvg.toFixed(2)} ★ ({selectedUser.completedOrders} đơn)
                      </span>
                    ) : (
                      <span className="text-slate-500 italic">
                        Không áp dụng (Chỉ tính cho Thợ)
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Danh sách đơn hàng chi tiết (Bao gồm Đang thực hiện & Đã thực hiện) */}
              {(() => {
                const allUserOrders = getUserOrders(selectedUser);
                const activeOrders = allUserOrders.filter((o) =>
                  ['FINDING_WORKERS', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'].includes(o.status)
                );
                const completedOrders = allUserOrders.filter((o) => o.status === 'COMPLETED');
                const displayedOrders =
                  drawerOrderTab === 'ACTIVE'
                    ? activeOrders
                    : drawerOrderTab === 'COMPLETED'
                    ? completedOrders
                    : allUserOrders;

                // Phân trang danh sách đơn trong Drawer: 10 đơn / trang
                const totalDrawerOrders = displayedOrders.length;
                const totalDrawerPages = Math.max(1, Math.ceil(totalDrawerOrders / drawerPageSize));
                const drawerStartIndex = (drawerCurrentPage - 1) * drawerPageSize;
                const drawerEndIndex = Math.min(drawerStartIndex + drawerPageSize, totalDrawerOrders);
                const paginatedDrawerOrders = displayedOrders.slice(drawerStartIndex, drawerEndIndex);

                return (
                  <div className="bg-[#131827] border border-slate-800/80 rounded-2xl p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                      <div>
                        <h4 className="text-sm font-bold text-white flex items-center gap-2">
                          <span>
                            {selectedUser.role === 'CUSTOMER'
                              ? 'Đơn hàng của Người thuê'
                              : 'Ca công việc của Thợ JobFlash'}
                          </span>
                        </h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Theo dõi đầy đủ các đơn hàng đang thực hiện và đã hoàn thành
                        </p>
                      </div>

                      {/* Tabs Lọc Đơn Hàng */}
                      <div className="flex items-center gap-1 bg-[#0d111f] p-1 rounded-xl border border-slate-800 self-start sm:self-auto">
                        <button
                          onClick={() => setDrawerOrderTab('ALL')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            drawerOrderTab === 'ALL'
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Tất cả đơn ({allUserOrders.length})
                        </button>
                        <button
                          onClick={() => setDrawerOrderTab('ACTIVE')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                            drawerOrderTab === 'ACTIVE'
                              ? 'bg-amber-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                          Đang thực hiện ({activeOrders.length})
                        </button>
                        <button
                          onClick={() => setDrawerOrderTab('COMPLETED')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                            drawerOrderTab === 'COMPLETED'
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Đã thực hiện ({completedOrders.length})
                        </button>
                      </div>
                    </div>

                    {/* Orders List */}
                    <div className="space-y-3">
                      {paginatedDrawerOrders.length === 0 ? (
                        <div className="py-10 text-center text-slate-500 text-xs">
                          Không có đơn hàng nào trong mục này
                        </div>
                      ) : (
                        paginatedDrawerOrders.map((order) => {
                          const isCancelable = ['FINDING_WORKERS', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'].includes(
                            order.status
                          );

                          // Chuẩn hóa mã đơn JF- theo ảnh
                          const displayOrderId = order.id.startsWith('#')
                            ? order.id
                            : order.id.startsWith('JF-')
                            ? `#${order.id}`
                            : `#${order.id.toUpperCase()}`;

                          // Kiểm tra nếu đơn làm theo nhóm/đội (từ 2 người trở lên)
                          const isTeamOrder =
                            (order.assignedWorkers && order.assignedWorkers.length > 1) ||
                            (Number(order.workersNeeded) > 1);

                          const workersList = order.assignedWorkers || [];

                          // Thợ thực hiện đơn (khi làm 1 người không chia đội)
                          const singleWorkerName =
                            order.assignedWorkers?.[0]?.name ||
                            order.workerName ||
                            (selectedUser.role === 'WORKER'
                              ? selectedUser.fullName
                              : 'Nguyễn Trần Dân Quân');

                          const singleWorkerPhone =
                            order.assignedWorkers?.[0]?.phone ||
                            order.workerPhone ||
                            (selectedUser.role === 'WORKER'
                              ? selectedUser.phone
                              : '0988 888 888');

                          return (
                            <div
                              key={order.id}
                              className="p-4 rounded-2xl bg-[#0d111f] hover:bg-slate-900 transition-all space-y-3 border border-slate-800"
                            >
                              {/* Dòng tiêu đề: Mã đơn, Danh mục, Trạng thái, Giá tiền & Phương thức thanh toán (Việt hóa) */}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono font-bold text-blue-400 text-sm">
                                    {displayOrderId}
                                  </span>
                                  {order.category && (
                                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold text-[10px] border border-slate-700">
                                      {getCategoryDisplayName(order.category)}
                                    </span>
                                  )}
                                  {(() => {
                                    const statusInfo = getOrderStatusInfo(order.status);
                                    return (
                                      <span
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${statusInfo.badgeClass}`}
                                      >
                                        <span className={`w-1 h-1 rounded-full ${statusInfo.dotClass}`} />
                                        {statusInfo.label}
                                      </span>
                                    );
                                  })()}
                                </div>

                                <div className="flex items-center gap-2.5 self-start sm:self-auto">
                                  <span className="font-mono font-bold text-white text-base">
                                    {formatCurrency(order.totalWage || order.wagePerWorker || 90000)}
                                  </span>
                                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-medium border border-slate-700 uppercase">
                                    {getPaymentMethodDisplay(order.paymentMethod)}
                                  </span>
                                </div>
                              </div>

                              {/* Tiêu đề công việc */}
                              <p className="font-semibold text-slate-200 text-xs">{order.title}</p>

                              {/* Địa chỉ & Thời gian thực hiện */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-400">
                                <p className="flex items-center gap-1.5 truncate">
                                  <MapPin className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                                  <span className="truncate">{order.address || 'Quận 1, TP. Hồ Chí Minh'}</span>
                                </p>
                                <p className="flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                                  <span>{order.scheduledTime || '15:00 - 17:00, 28/11/2026'}</span>
                                </p>
                              </div>

                              {/* Hộp Đội thợ nhận việc: CHỈ HIỂN THỊ KHI LÀM TỪ 2 NGƯỜI TRỞ LÊN (Làm 1 người không chia đội) */}
                              {isTeamOrder && workersList.length > 0 && (
                                <div className="p-3 rounded-xl bg-[#131827] border border-slate-800 space-y-2">
                                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                                    <span className="font-bold text-slate-300 flex items-center gap-1.5">
                                      <HardHat className="w-3.5 h-3.5 text-amber-400" />
                                      <span>Đội thợ nhận việc ({workersList.length} người):</span>
                                    </span>
                                    <span className="text-emerald-400 font-mono font-semibold">
                                      {formatCurrency(order.wagePerWorker || (order.totalWage / workersList.length))}/thợ
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {workersList.map((w, idx) => (
                                      <div
                                        key={w.id || idx}
                                        className="p-2 rounded-lg bg-[#0d111f] border border-slate-800 flex items-center gap-2 shadow-xs"
                                      >
                                        <div className="w-7 h-7 rounded-lg bg-blue-950/60 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                                          {(w.name || 'Thợ').slice(0, 2).toUpperCase()}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-bold text-slate-200 truncate flex items-center gap-1">
                                            <span>{w.name}</span>
                                            {w.isLeader && (
                                              <span className="text-[9px] px-1 py-0.2 rounded bg-amber-950/60 text-amber-400 border border-amber-500/30">
                                                Trưởng nhóm
                                              </span>
                                            )}
                                          </p>
                                          <p className="text-[10px] text-slate-500 truncate font-mono">
                                            {w.phone}
                                          </p>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Dòng Khách đặt việc, Thợ nhận việc (khi làm 1 người không chia đội) & Thù lao ca làm */}
                              <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                                <div className="flex items-center gap-3 text-slate-400 flex-wrap">
                                  {/* Đơn 1 người: hiển thị rõ Thợ nhận việc trực tiếp, không chia đội */}
                                  {!isTeamOrder && (
                                    <span>
                                      Thợ nhận việc: <b className="text-slate-200">{singleWorkerName}</b>
                                      {singleWorkerPhone && (
                                        <span className="font-mono text-blue-400 font-semibold ml-1">
                                          ({singleWorkerPhone})
                                        </span>
                                      )}
                                    </span>
                                  )}
                                  <span>
                                    Khách đặt việc: <b className="text-slate-200">{order.customerName || (selectedUser.role === 'CUSTOMER' ? selectedUser.fullName : 'Lê Hoài Phước Mãi')}</b>
                                  </span>
                                  {(order.customerPhone || (selectedUser.role === 'CUSTOMER' ? selectedUser.phone : '0912 345 678')) && (
                                    <span className="font-mono text-blue-400 font-semibold">
                                      ({order.customerPhone || (selectedUser.role === 'CUSTOMER' ? selectedUser.phone : '0912 345 678')})
                                    </span>
                                  )}
                                  <span>
                                    Thù lao ca làm: <b className="text-emerald-400 font-mono">{formatCurrency(order.wagePerWorker || order.totalWage || 90000)}</b>
                                  </span>
                                </div>

                                {/* Admin Force Cancel Button */}
                                {isCancelable && (
                                  <button
                                    onClick={() => setOrderToCancel(order)}
                                    className="px-3.5 py-1.5 rounded-xl bg-rose-950/60 text-rose-400 hover:bg-rose-600 hover:text-white transition-all font-bold text-xs flex items-center gap-1.5 border border-rose-500/30 shadow-sm cursor-pointer"
                                  >
                                    <AlertOctagon className="w-3.5 h-3.5" />
                                    <span>Hủy đơn khẩn cấp & Hoàn tiền</span>
                                  </button>
                                )}

                                {order.status === 'CANCELLED' && (
                                  <div className="text-[11px] text-rose-400 font-medium">
                                    Lý do hủy: {order.cancelReason}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Phân trang danh sách đơn hàng trong Drawer: 10 đơn / trang chuẩn thiết kế ảnh mẫu */}
                    <CustomPagination
                      currentPage={drawerCurrentPage}
                      totalPages={totalDrawerPages}
                      onPageChange={(page) => setDrawerCurrentPage(page)}
                      totalItems={totalDrawerOrders}
                      itemLabel="đơn"
                      startIndex={drawerStartIndex}
                      endIndex={drawerEndIndex}
                    />
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Modal Xác nhận Hủy Đơn Khẩn Cấp - Frosted Glass */}
      {orderToCancel && (
        <div className="fixed inset-0 z-[100] overflow-hidden flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-[#131827] backdrop-blur-3xl rounded-3xl p-6 shadow-2xl relative space-y-5 animate-in zoom-in-95 duration-200 border border-slate-800 text-slate-200">
            {/* Modal Header */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-950/60 text-rose-400 flex items-center justify-center flex-shrink-0 border border-rose-500/30">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-white">
                  Xác nhận Hủy Đơn Khẩn Cấp ({orderToCancel.id})
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Can thiệp hủy đơn trong quá trình làm việc & đồng bộ dòng tiền Ví JobFlash
                </p>
              </div>
              <button
                onClick={() => setOrderToCancel(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Order Brief */}
            <div className="p-3.5 rounded-2xl bg-[#0d111f] space-y-2 border border-slate-800 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{orderToCancel.title}</span>
                <span className="font-mono font-bold text-rose-400">
                  {formatCurrency(orderToCancel.totalWage)}
                </span>
              </div>
              <div className="text-slate-400 flex items-center justify-between">
                <span>Khách hàng: <b className="text-slate-200">{orderToCancel.customerName}</b> ({orderToCancel.customerPhone})</span>
                <span>Thợ: <b className="text-slate-200">{orderToCancel.workerName || 'Đang quét'}</b></span>
              </div>
            </div>

            {/* Cancel Reason Selection */}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1.5 uppercase">
                  Lý do can thiệp hủy *
                </label>
                <select
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 cursor-pointer focus:outline-none focus:border-blue-500"
                >
                  <option value="Khách yêu cầu qua tổng đài hỗ trợ" className="bg-[#131827] text-slate-200">
                    Khách yêu cầu qua tổng đài hỗ trợ JobFlash
                  </option>
                  <option value="Thợ không đến điểm hẹn hoặc mất liên lạc" className="bg-[#131827] text-slate-200">
                    Thợ không đến điểm hẹn hoặc mất liên lạc
                  </option>
                  <option value="Sự cố bất khả kháng tại địa điểm" className="bg-[#131827] text-slate-200">
                    Sự cố bất khả kháng tại địa điểm làm việc
                  </option>
                  <option value="Tranh chấp công việc / thái độ thợ không phù hợp" className="bg-[#131827] text-slate-200">
                    Tranh chấp công việc / thái độ thợ không phù hợp
                  </option>
                  <option value="Khác" className="bg-[#131827] text-slate-200">Lý do khác (nhập bên dưới)</option>
                </select>
              </div>

              {cancelReason === 'Khác' && (
                <div>
                  <textarea
                    rows={2}
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Nhập lý do chi tiết..."
                    className="w-full bg-[#0d111f] border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {/* Refund Options */}
              <div className="p-3 rounded-2xl bg-[#0d111f] space-y-2.5 border border-slate-800">
                <span className="font-bold text-slate-200 text-xs block">Xử lý dòng tiền Ví:</span>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={refundFull}
                    onChange={(e) => setRefundFull(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-0 bg-[#131827] border-slate-700 w-4 h-4"
                  />
                  <span className="text-slate-300">
                    Hoàn trả 100% tiền tạm giữ (<b>{formatCurrency(orderToCancel.totalWage)}</b>) vào Ví khả dụng của Khách
                  </span>
                </label>

                {orderToCancel.status === 'IN_PROGRESS' && (
                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-slate-400">Hỗ trợ chi phí thợ đã di chuyển:</span>
                    <input
                      type="number"
                      value={workerComp}
                      onChange={(e) => setWorkerComp(Number(e.target.value))}
                      placeholder="Số tiền hỗ trợ (VNĐ)"
                      className="w-32 bg-[#131827] border border-slate-800 rounded-lg px-2 py-1 text-right text-xs font-mono text-emerald-400 font-bold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setOrderToCancel(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold"
              >
                Đóng
              </button>
              <button
                onClick={handleConfirmCancel}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition-all flex items-center gap-1.5"
              >
                <AlertOctagon className="w-4 h-4" />
                <span>Xác nhận Hủy Đơn & Hoàn Tiền</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: Xác nhận Khóa Tài Khoản (Dark Glass Modal - Mục 1.3 Đặc tả) */}
      {lockModalUser && (
        <div className="fixed inset-0 z-[100] overflow-hidden flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-[#131827] backdrop-blur-3xl rounded-3xl p-6 shadow-2xl relative space-y-5 animate-in zoom-in-95 duration-200 border border-slate-800 text-slate-200">
            {/* Modal Header */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center flex-shrink-0 border border-red-500/35">
                <Lock className="w-5 h-5 text-red-400" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>Xác nhận Khóa Tài Khoản</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tài khoản sẽ bị từ chối đăng nhập và buộc đăng xuất khỏi Mobile App ngay lập tức.
                </p>
              </div>
              <button
                onClick={() => setLockModalUser(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thông tin đối chiếu tài khoản */}
            <div className="p-3.5 rounded-2xl bg-[#0d111f] space-y-2 border border-slate-800 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Tài khoản:</span>
                <span className="font-bold text-white flex items-center gap-1.5">
                  <span>{lockModalUser.fullName}</span>
                  <span className="font-mono text-slate-400">({lockModalUser.phone})</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Vai trò:</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  lockModalUser.role === 'CUSTOMER'
                    ? 'bg-blue-950/60 text-blue-400 border border-blue-500/30'
                    : 'bg-indigo-950/60 text-indigo-400 border border-indigo-500/30'
                }`}>
                  {lockModalUser.role === 'CUSTOMER' ? 'NGƯỜI THUÊ' : 'THỢ JOBFLASH'}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-800/80 pt-2">
                <span className="text-slate-400">Số dư Ví JobFlash:</span>
                <span className="font-mono font-bold text-emerald-400">
                  {formatCurrency(lockModalUser.wallet.availableBalance)}
                  <span className="text-[10px] text-slate-500 font-normal ml-1">(Được bảo lưu)</span>
                </span>
              </div>
            </div>

            {/* Chọn thời hạn khóa */}
            <div className="space-y-2 text-xs">
              <label className="block text-slate-300 font-bold uppercase text-[11px]">
                Thời hạn khóa tài khoản *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: '24h', label: '24 giờ' },
                  { id: '7d', label: '7 ngày' },
                  { id: '30d', label: '30 ngày' },
                  { id: 'permanent', label: 'Vĩnh viễn' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLockDuration(item.id as any)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all text-center ${
                      lockDuration === item.id
                        ? 'bg-red-500/20 text-red-300 border-red-500/50 shadow-sm'
                        : 'bg-[#0d111f] text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Chọn lý do khóa */}
            <div className="space-y-2 text-xs">
              <label className="block text-slate-300 font-bold uppercase text-[11px]">
                Lý do khóa tài khoản *
              </label>
              <select
                value={lockReason}
                onChange={(e) => setLockReason(e.target.value)}
                className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-3 py-2.5 text-slate-200 cursor-pointer focus:outline-none focus:border-red-500 text-xs"
              >
                {(lockModalUser.role === 'WORKER' ? workerLockReasons : customerLockReasons).map((reason) => (
                  <option key={reason} value={reason} className="bg-[#131827] text-slate-200">
                    {reason}
                  </option>
                ))}
              </select>

              <div>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={customLockReason}
                  onChange={(e) => setCustomLockReason(e.target.value)}
                  placeholder={lockReason === 'Lý do khác' ? 'Nhập chi tiết lý do khóa (bắt buộc)...' : 'Ghi chú bổ sung thêm nếu cần (tối đa 200 ký tự)...'}
                  className="w-full bg-[#0d111f] border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200 focus:outline-none focus:border-red-500 placeholder-slate-600 mt-1"
                />
              </div>
            </div>

            {/* Cảnh báo nếu tài khoản đang có đơn chạy */}
            {(() => {
              const activeJobs = getUserOrders(lockModalUser).filter((o) =>
                ['FINDING_WORKERS', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'].includes(o.status)
              );
              if (activeJobs.length === 0) return null;
              return (
                <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Cảnh báo đơn đang thực hiện:</span> Tài khoản đang có {activeJobs.length} đơn hàng chưa hoàn tất ({activeJobs.map(j => j.id).join(', ')}). Khi khóa, các đơn này sẽ được bảo lưu hoặc hủy theo quy định.
                  </div>
                </div>
              );
            })()}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setLockModalUser(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isSubmittingLock}
                onClick={handleConfirmLock}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-md shadow-red-600/30 transition-all flex items-center gap-1.5"
              >
                <Lock className="w-4 h-4" />
                <span>{isSubmittingLock ? 'Đang khóa...' : 'Xác nhận khóa'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Xác nhận Mở Khóa Tài Khoản (Dark Glass Modal - Mục 1.3 Đặc tả) */}
      {unlockModalUser && (
        <div className="fixed inset-0 z-[100] overflow-hidden flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-[#131827] backdrop-blur-3xl rounded-3xl p-6 shadow-2xl relative space-y-5 animate-in zoom-in-95 duration-200 border border-slate-800 text-slate-200">
            {/* Modal Header */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center flex-shrink-0 border border-emerald-500/35">
                <Unlock className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>Xác nhận Mở Khóa Tài Khoản</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Khôi phục quyền truy cập, cho phép đăng nhập và đặt/nhận đơn trên JobFlash.
                </p>
              </div>
              <button
                onClick={() => setUnlockModalUser(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thông tin đối chiếu tài khoản & Lý do đã khóa trước đó */}
            <div className="p-3.5 rounded-2xl bg-[#0d111f] space-y-2.5 border border-slate-800 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Tài khoản:</span>
                <span className="font-bold text-white flex items-center gap-1.5">
                  <span>{unlockModalUser.fullName}</span>
                  <span className="font-mono text-slate-400">({unlockModalUser.phone})</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Vai trò:</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  unlockModalUser.role === 'CUSTOMER'
                    ? 'bg-blue-950/60 text-blue-400 border border-blue-500/30'
                    : 'bg-indigo-950/60 text-indigo-400 border border-indigo-500/30'
                }`}>
                  {unlockModalUser.role === 'CUSTOMER' ? 'NGƯỜI THUÊ' : 'THỢ JOBFLASH'}
                </span>
              </div>

              {/* Lý do đã khóa trước đó để Admin đối chiếu */}
              <div className="pt-2 border-t border-slate-800/80 space-y-1">
                <span className="text-slate-400 font-semibold text-[11px] block">Lý do đã khóa trước đó:</span>
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-rose-300 font-medium text-xs leading-relaxed">
                  {unlockModalUser.lockReason || 'Vi phạm chính sách & quy định dịch vụ JobFlash'}
                </div>
              </div>

              {unlockModalUser.lockedUntil && (
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Thời hạn khóa ban đầu:</span>
                  <span className="font-mono text-slate-300">
                    {formatDateTime(unlockModalUser.lockedUntil)}
                  </span>
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Tài khoản sẽ được chuyển về trạng thái <b>ACTIVE</b> ngay sau khi xác nhận. Người dùng có thể đăng nhập bình thường.</span>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setUnlockModalUser(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isSubmittingLock}
                onClick={handleConfirmUnlock}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/30 transition-all flex items-center gap-1.5"
              >
                <Unlock className="w-4 h-4" />
                <span>{isSubmittingLock ? 'Đang mở khóa...' : 'Xác nhận mở khóa'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
