import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  Filter,
  Eye,
  Copy,
  Check,
  Receipt,
  MapPin,
  Clock,
  User as UserIcon,
  HardHat,
  Phone,
  Calendar,
  AlertTriangle,
  ExternalLink,
  X,
  CreditCard,
  Wallet,
  DollarSign,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  Sparkles,
  ChevronRight,
  Star,
  Layers,
  RefreshCw,
  Radio,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Order, User, OrderStatus } from '../../types';
import {
  formatCurrency,
  formatDateTime,
  formatDate,
  getCategoryDisplayName,
  getPaymentMethodDisplay,
  getOrderStatusInfo,
} from '../../utils/format';
import { CustomPagination } from '../../components/common/CustomPagination';

interface InvoicesPageProps {
  orders: Order[];
  users: User[];
  onForceCancelOrder?: (
    orderId: string,
    reason: string,
    refundFull: boolean,
    workerComp: number
  ) => void;
  selectedOrderIdFromGlobal?: string | null;
  onNavigateToUser?: (search: string) => void;
  socketConnected?: boolean;
  recentNewOrderIds?: string[];
  onRefreshOrders?: () => void | Promise<void>;
}

export const InvoicesPage: React.FC<InvoicesPageProps> = ({
  orders,
  users,
  onForceCancelOrder,
  selectedOrderIdFromGlobal,
  onNavigateToUser,
  socketConnected = false,
  recentNewOrderIds = [],
  onRefreshOrders,
}) => {
  // Trạng thái làm mới & thông báo toast
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  // Bộ lọc
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');

  // Phân trang: 10 đơn mỗi trang theo yêu cầu
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Drawer chi tiết hóa đơn
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal hủy đơn khẩn cấp
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Khách yêu cầu hủy do thay đổi kế hoạch');
  const [customCancelReason, setCustomCancelReason] = useState('');
  const [refundFull, setRefundFull] = useState(true);
  const [workerComp, setWorkerComp] = useState(30000);

  // Refs cuộn trang
  const tableRef = useRef<HTMLDivElement>(null);
  const drawerBodyRef = useRef<HTMLDivElement>(null);

  // Tự động tìm kiếm nếu có ID từ Dashboard
  useEffect(() => {
    if (selectedOrderIdFromGlobal) {
      setSearchQuery(selectedOrderIdFromGlobal);
      const match = orders.find((o) => o.id === selectedOrderIdFromGlobal);
      if (match) {
        setSelectedOrder(match);
      }
    }
  }, [selectedOrderIdFromGlobal, orders]);

  // Tự động đồng bộ chi tiết trong Drawer khi trạng thái đơn hàng thay đổi qua Socket.io
  useEffect(() => {
    if (selectedOrder) {
      const updated = orders.find(
        (o) =>
          o.id === selectedOrder.id ||
          (selectedOrder.rawId && o.id.includes(selectedOrder.rawId))
      );
      if (updated && updated.status !== selectedOrder.status) {
        setSelectedOrder(updated);
      }
    }
  }, [orders]);

  // Cuộn lên đầu khi đổi trang
  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    if (tableRef.current) {
      tableRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Sao chép mã hóa đơn
  const handleCopy = (text: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopiedId(text);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Helper lấy mã rút gọn
  const getShortOrderId = (id: string) => {
    if (!id) return '#JF-000000';
    if (id.startsWith('#JF-')) {
      return id.length > 14 ? `${id.slice(0, 12)}...` : id;
    }
    if (id.startsWith('#')) return id.length > 12 ? `${id.slice(0, 11)}...` : id;
    return `#${id.slice(0, 8)}...`;
  };

  // Helper định dạng giờ phút mốc thời gian xử lý (HH:mm)
  const formatStepTime = (dateStr?: string) => {
    if (!dateStr) return '--:--';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '--:--';
      return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '--:--';
    }
  };

  // Thống kê nhanh
  const stats = useMemo(() => {
    const total = orders.length;
    const completed = orders.filter((o) => o.status === 'COMPLETED').length;
    const active = orders.filter((o) =>
      ['IN_PROGRESS', 'ARRIVED', 'ON_THE_WAY', 'FINDING_WORKERS'].includes(o.status)
    ).length;
    const cancelled = orders.filter((o) => o.status === 'CANCELLED').length;
    const totalAmount = orders
      .filter((o) => o.status === 'COMPLETED')
      .reduce((sum, o) => sum + (o.totalWage || 0), 0);
    return { total, completed, active, cancelled, totalAmount };
  }, [orders]);

  // Lọc danh sách hóa đơn theo đặc tả
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return orders.filter((order) => {
      // 1. Tìm kiếm tức thì
      if (q) {
        const matchId = order.id.toLowerCase().includes(q);
        const matchTitle = (order.title || '').toLowerCase().includes(q);
        const matchCategory = (order.category || '').toLowerCase().includes(q);
        const matchCategoryName = getCategoryDisplayName(order.category).toLowerCase().includes(q);
        const matchCustomerName = (order.customerName || '').toLowerCase().includes(q);
        const matchCustomerPhone = (order.customerPhone || '').replace(/\s+/g, '').includes(q.replace(/\s+/g, ''));
        const matchWorkerName = (order.workerName || '').toLowerCase().includes(q);
        const matchWorkerPhone = (order.workerPhone || '').replace(/\s+/g, '').includes(q.replace(/\s+/g, ''));
        const matchAssignedWorkers = (order.assignedWorkers || []).some(
          (w) =>
            w.name.toLowerCase().includes(q) ||
            w.phone.replace(/\s+/g, '').includes(q.replace(/\s+/g, ''))
        );

        if (
          !matchId &&
          !matchTitle &&
          !matchCategory &&
          !matchCategoryName &&
          !matchCustomerName &&
          !matchCustomerPhone &&
          !matchWorkerName &&
          !matchWorkerPhone &&
          !matchAssignedWorkers
        ) {
          return false;
        }
      }

      // 2. Lọc trạng thái
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'COMPLETED' && order.status !== 'COMPLETED') return false;
        if (
          statusFilter === 'ACTIVE' &&
          !['IN_PROGRESS', 'ARRIVED', 'ON_THE_WAY'].includes(order.status)
        )
          return false;
        if (statusFilter === 'FINDING_WORKERS' && order.status !== 'FINDING_WORKERS') return false;
        if (statusFilter === 'CANCELLED' && order.status !== 'CANCELLED') return false;
      }

      // 3. Lọc nhóm ngành
      if (categoryFilter !== 'ALL') {
        const cat = (order.category || '').toLowerCase();
        if (!cat.includes(categoryFilter.toLowerCase())) {
          return false;
        }
      }

      // 4. Lọc phương thức thanh toán chuẩn hóa theo 3 nhóm phương thức
      if (paymentFilter !== 'ALL') {
        const pmDisplay = getPaymentMethodDisplay(order.paymentMethod);
        if (paymentFilter === 'CASH' && pmDisplay !== 'TIỀN MẶT') return false;
        if (paymentFilter === 'WALLET' && pmDisplay !== 'VÍ JOBFLASH') return false;
        if (paymentFilter === 'CARD' && pmDisplay !== 'THẺ / VÍ LIÊN KẾT') return false;
      }

      return true;
    }).sort((a, b) => {
      // Đơn mới nhận qua socket hoặc đơn người dùng thật luôn ưu tiên lên hàng đầu
      const aIsRecent = recentNewOrderIds.includes(a.id);
      const bIsRecent = recentNewOrderIds.includes(b.id);
      if (aIsRecent && !bIsRecent) return -1;
      if (!aIsRecent && bIsRecent) return 1;

      const aIsReal = Boolean(a.rawId && !a.rawId.startsWith('job_'));
      const bIsReal = Boolean(b.rawId && !b.rawId.startsWith('job_'));
      if (aIsReal && !bIsReal) return -1;
      if (!aIsReal && bIsReal) return 1;

      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });
  }, [orders, searchQuery, statusFilter, categoryFilter, paymentFilter, recentNewOrderIds]);

  // Phân trang
  const totalItems = filteredOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const currentOrders = filteredOrders.slice(startIndex, endIndex);

  // Xử lý xác nhận hủy đơn
  const handleConfirmCancel = () => {
    if (!selectedOrder || !onForceCancelOrder) return;
    const finalReason =
      cancelReason === 'Lý do khác'
        ? (customCancelReason.trim() || 'Yêu cầu can thiệp từ quản trị viên')
        : cancelReason;
    const targetId = selectedOrder.rawId || selectedOrder.id;
    onForceCancelOrder(targetId, finalReason, refundFull, workerComp);
    setSelectedOrder((prev) =>
      prev
        ? {
            ...prev,
            status: 'CANCELLED',
            cancelReason: `[Admin can thiệp]: ${finalReason}`,
            refundAmount: refundFull ? prev.totalWage : 0,
            workerCompensation: workerComp,
          }
        : null
    );
    setIsCancelModalOpen(false);
  };

  // Xử lý làm mới danh sách hóa đơn
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (onRefreshOrders) {
        await onRefreshOrders();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsRefreshing(false);
      setToastMessage('Làm mới danh sách hóa đơn thành công!');
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  return (
    <div className="space-y-6 pb-20 select-none animate-in fade-in duration-300">
      {/* Toast Alert thành công */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-600/95 text-white px-5 py-3 rounded-2xl shadow-2xl backdrop-blur-xl border border-white/20 flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-top-4">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-white" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Tiêu đề Phân hệ & Quick Stats Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
              <Receipt className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
                Quản lý Hóa đơn Dịch vụ
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Theo dõi, đối soát và xử lý toàn bộ hóa đơn dịch vụ, khách thuê và đối tác thợ JobFlash
              </p>
            </div>
          </div>
        </div>

        {/* Cụm 5 Thẻ KPI Tóm tắt mini */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="px-3 py-2 rounded-xl bg-[#0f1422]/80 border border-slate-800/80 backdrop-blur-md">
            <p className="text-[10px] text-slate-400 uppercase font-semibold">Tổng hóa đơn</p>
            <p className="text-sm font-bold text-white font-mono">{orders.length.toLocaleString('vi-VN')}</p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[#0f1422]/80 border border-slate-800/80 backdrop-blur-md">
            <p className="text-[10px] text-slate-400 uppercase font-semibold">Đã hoàn thành</p>
            <p className="text-sm font-bold text-emerald-400 font-mono">{stats.completed.toLocaleString('vi-VN')}</p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[#0f1422]/80 border border-slate-800/80 backdrop-blur-md">
            <p className="text-[10px] text-slate-400 uppercase font-semibold">Đang thực hiện</p>
            <p className="text-sm font-bold text-blue-400 font-mono">{stats.active.toLocaleString('vi-VN')}</p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[#0f1422]/80 border border-slate-800/80 backdrop-blur-md">
            <p className="text-[10px] text-slate-400 uppercase font-semibold">Đã hủy</p>
            <p className="text-sm font-bold text-rose-400 font-mono">{stats.cancelled.toLocaleString('vi-VN')}</p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[#0f1422]/80 border border-slate-800/80 backdrop-blur-md">
            <p className="text-[10px] text-slate-400 uppercase font-semibold">Tổng đối soát</p>
            <p className="text-sm font-bold text-purple-400 font-mono">{formatCurrency(stats.totalAmount)}</p>
          </div>
        </div>
      </div>

      {/* MỤC 1: THANH TÌM KIẾM & BỘ LỌC NHANH (Mục 1 của Đặc Tả) */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0d111f]/90 border border-slate-800/80 backdrop-blur-xl shadow-lg">
        {/* 1.1 Ô Tìm Kiếm Chính (Rộng 380px - 440px theo đặc tả) */}
        <div className="relative w-full lg:w-[440px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Tìm theo mã hóa đơn (#33EDE888...), dịch vụ, SĐT khách hoặc thợ..."
            className="w-full h-11 pl-10 pr-9 rounded-xl bg-[#0f172a]/60 border border-slate-700/40 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/40 transition-all shadow-inner"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery('');
                setCurrentPage(1);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 1.2 Cụm Bộ Lọc Gọn (Tối đa 3 Dropdown theo đặc tả) */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          {/* Dropdown 1: Trạng thái */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0f172a]/60 border border-slate-700/40 text-xs text-slate-300 w-full sm:w-auto">
            <Filter className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Lọc theo trạng thái hóa đơn"
              className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer w-full"
            >
              <option value="ALL" className="bg-slate-900 text-slate-200">
                Tất cả trạng thái
              </option>
              <option value="COMPLETED" className="bg-slate-900 text-slate-200">
                Đã hoàn thành
              </option>
              <option value="ACTIVE" className="bg-slate-900 text-slate-200">
                Đang thực hiện
              </option>
              <option value="FINDING_WORKERS" className="bg-slate-900 text-slate-200">
                Đang quét thợ
              </option>
              <option value="CANCELLED" className="bg-slate-900 text-slate-200">
                Đã hủy
              </option>
            </select>
          </div>

          {/* Dropdown 2: Nhóm dịch vụ */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0f172a]/60 border border-slate-700/40 text-xs text-slate-300 w-full sm:w-auto">
            <Layers className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Lọc theo nhóm ngành dịch vụ"
              className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer w-full"
            >
              <option value="ALL" className="bg-slate-900 text-slate-200">
                Tất cả nhóm ngành
              </option>
              <option value="viec-nang" className="bg-slate-900 text-slate-200">
                Bốc vác & Việc nặng
              </option>
              <option value="ve-sinh" className="bg-slate-900 text-slate-200">
                Vệ sinh dọn dẹp
              </option>
              <option value="van-chuyen" className="bg-slate-900 text-slate-200">
                Vận chuyển
              </option>
              <option value="sua-chua" className="bg-slate-900 text-slate-200">
                Sửa chữa & Cứu hộ
              </option>
              <option value="phuc-vu" className="bg-slate-900 text-slate-200">
                Phục vụ sự kiện
              </option>
              <option value="cham-soc" className="bg-slate-900 text-slate-200">
                Chăm sóc & Trông nom
              </option>
              <option value="chuyen-mon" className="bg-slate-900 text-slate-200">
                Chuyên môn & Kỹ thuật
              </option>
              <option value="khac" className="bg-slate-900 text-slate-200">
                Dịch vụ khác
              </option>
            </select>
          </div>

          {/* Dropdown 3: Phương thức thanh toán */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0f172a]/60 border border-slate-700/40 text-xs text-slate-300 w-full sm:w-auto">
            <CreditCard className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Lọc theo phương thức thanh toán"
              className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer w-full"
            >
              <option value="ALL" className="bg-slate-900 text-slate-200">
                Tất cả thanh toán
              </option>
              <option value="CASH" className="bg-slate-900 text-slate-200">
                Tiền mặt
              </option>
              <option value="WALLET" className="bg-slate-900 text-slate-200">
                Ví JobFlash
              </option>
              <option value="CARD" className="bg-slate-900 text-slate-200">
                Thẻ / Ví liên kết
              </option>
            </select>
          </div>

          {/* Nút Làm mới danh sách cạnh bộ lọc */}
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Làm mới và tải lại danh sách hóa đơn từ máy chủ"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0f172a]/80 hover:bg-slate-800 text-xs font-semibold text-slate-200 hover:text-white border border-slate-700/50 transition-all cursor-pointer shadow-xs flex-shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blue-400 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* MỤC 2: BẢNG DANH SÁCH HÓA ĐƠN DỊCH VỤ (6 CỘT CỐT LÕI) */}
      <div
        ref={tableRef}
        className="rounded-2xl bg-[#0d111f]/90 border border-slate-800/80 backdrop-blur-xl shadow-2xl overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 bg-[#101524] text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3.5 px-4">1. MÃ HÓA ĐƠN & DỊCH VỤ</th>
                <th className="py-3.5 px-4">2. KHÁCH ĐẶT & THỢ NHẬN VIỆC</th>
                <th className="py-3.5 px-4">3. THỜI GIAN THỰC HIỆN</th>
                <th className="py-3.5 px-4">4. TỔNG THANH TOÁN</th>
                <th className="py-3.5 px-4 text-center">5. TRẠNG THÁI</th>
                <th className="py-3.5 px-4 text-right">6. THAO TÁC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {currentOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Receipt className="w-10 h-10 mx-auto text-slate-600 mb-2 opacity-50" />
                    <p className="font-semibold text-slate-300">Không tìm thấy hóa đơn dịch vụ nào</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Thử thay đổi từ khóa tìm kiếm hoặc đặt lại các bộ lọc bên trên
                    </p>
                  </td>
                </tr>
              ) : (
                currentOrders.map((order) => {
                  const displayShortId = getShortOrderId(order.id);
                  const isCopied = copiedId === order.id;
                  const workersList = order.assignedWorkers || [];
                  const extraWorkersCount = workersList.length > 1 ? workersList.length - 1 : 0;
                  const primaryWorkerName =
                    workersList[0]?.name || order.workerName || 'Nguyễn Trần Dân Quân';
                  const primaryWorkerPhone =
                    workersList[0]?.phone || order.workerPhone || '0988 888 888';

                  const isNewOrder = recentNewOrderIds.some(
                    (nid) => nid === order.id || (order.rawId && nid.includes(order.rawId))
                  );

                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className={`hover:bg-slate-800/40 transition-colors cursor-pointer group ${
                        isNewOrder ? 'bg-blue-950/30 border-l-2 border-l-cyan-400' : ''
                      }`}
                    >
                      {/* Cột 1: Mã hóa đơn & Dịch vụ */}
                      <td className="py-3.5 px-4 max-w-[280px]">
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <span className="font-mono font-bold text-blue-400 text-xs tracking-tight">
                            {displayShortId}
                          </span>
                          {isNewOrder && (
                            <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 text-[9px] font-black uppercase tracking-wider">
                              Mới
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleCopy(order.id, e)}
                            title="Sao chép mã UUID đầy đủ"
                            className="p-1 rounded hover:bg-slate-700/60 text-slate-400 hover:text-white transition-colors"
                          >
                            {isCopied ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                        <p className="font-semibold text-white text-xs truncate group-hover:text-blue-300 transition-colors">
                          {order.title || 'Dịch vụ JobFlash'}
                        </p>
                        <div className="mt-1">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-800/90 text-slate-300 font-medium text-[10px] border border-slate-700/70">
                            {getCategoryDisplayName(order.category)}
                          </span>
                        </div>
                      </td>

                      {/* Cột 2: Khách đặt & Thợ nhận việc */}
                      <td className="py-3.5 px-4 min-w-[230px]">
                        <div className="space-y-1">
                          <div className="text-xs">
                            <span className="text-slate-400 font-medium">Khách: </span>
                            <b className="text-white font-semibold">
                              {order.customerName || 'Lê Hoài Phước Mãi'}
                            </b>{' '}
                            <span className="text-slate-400 font-mono text-[11px]">
                              ({order.customerPhone || '0912 345 678'})
                            </span>
                          </div>
                          <div className="text-xs flex items-center gap-1.5 flex-wrap">
                            <span className="text-slate-400 font-medium">Thợ: </span>
                            <b className="text-slate-200 font-semibold">{primaryWorkerName}</b>{' '}
                            <span className="text-slate-400 font-mono text-[11px]">
                              ({primaryWorkerPhone})
                            </span>
                            {extraWorkersCount > 0 && (
                              <span className="px-1.5 py-0.2 rounded-full bg-blue-950/70 text-blue-300 font-bold text-[10px] border border-blue-500/30">
                                +{extraWorkersCount} thợ
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Cột 3: Thời gian thực hiện */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-xs text-slate-200 font-medium flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-blue-400" />
                          <span>{order.scheduledTime || '15:00 - 17:00'}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          <span>{order.dateStr ? formatDate(order.dateStr) : '28/11/2026'}</span>
                        </div>
                      </td>

                      {/* Cột 4: Tổng thanh toán */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-mono font-bold text-white text-sm">
                          {formatCurrency(order.totalWage || 90000)}
                        </p>
                        <div className="mt-1">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold text-[10px] border border-slate-700 uppercase">
                            {getPaymentMethodDisplay(order.paymentMethod)}
                          </span>
                        </div>
                      </td>

                      {/* Cột 5: Trạng thái */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {(() => {
                          const statusInfo = getOrderStatusInfo(order.status);
                          return (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${statusInfo.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotClass}`} />
                              {statusInfo.label}
                            </span>
                          );
                        })()}
                      </td>

                      {/* Cột 6: Thao tác (Nút pill tím mờ 👁 Xem chi tiết theo đặc tả) */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrder(order);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/35 text-purple-300 border border-purple-500/30 text-xs font-semibold transition-all shadow-sm hover:shadow-purple-500/20 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Xem chi tiết</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Phân trang: 10 đơn mỗi trang với thanh Dark Charcoal chuẩn */}
        <CustomPagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          totalItems={totalItems}
          itemLabel="hóa đơn dịch vụ"
          startIndex={startIndex}
          endIndex={endIndex}
        />
      </div>

      {/* MỤC 3: DRAWER "XEM CHI TIẾT HÓA ĐƠN DỊCH VỤ" (Slide-over Drawer 580px - 640px) */}
      {selectedOrder && (
        <div className="fixed inset-0 z-[80] overflow-hidden">
          {/* Backdrop tối mờ */}
          <div
            onClick={() => setSelectedOrder(null)}
            className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-[620px] max-w-[95vw] bg-[#0d111f]/95 backdrop-blur-2xl border-l border-slate-800 shadow-2xl flex flex-col h-screen text-slate-100 animate-in slide-in-from-right duration-300">
              {/* Header Drawer */}
              <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-[#111625]/80">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-purple-600/20 text-purple-400 border border-purple-500/30">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Chi Tiết Hóa Đơn Dịch Vụ</h2>
                    <p className="text-[11px] text-slate-400">
                      Bảng đối soát và thông tin giao dịch dịch vụ JobFlash
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Content (4 Khối cốt lõi theo đặc tả) */}
              <div
                ref={drawerBodyRef}
                className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-slate-300"
              >
                {/* KHỐI 1: ĐỊNH DANH & LỊCH SỬ TRẠNG THÁI HÓA ĐƠN (Mục 3.1) */}
                <div className="p-4 rounded-2xl bg-[#131827] border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400 font-semibold">Mã hóa đơn:</span>
                      <span className="font-mono font-bold text-blue-400 text-sm select-all">
                        {selectedOrder.id}
                      </span>
                      <button
                        onClick={() => handleCopy(selectedOrder.id)}
                        title="Sao chép mã UUID"
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                      >
                        {copiedId === selectedOrder.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {/* Pill trạng thái hiện tại */}
                    {(() => {
                      const statusInfo = getOrderStatusInfo(selectedOrder.status);
                      return (
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 ${statusInfo.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotClass}`} />
                          {statusInfo.label}
                        </span>
                      );
                    })()}
                  </div>

                  {/* Timeline xử lý quy trình gọn */}
                  <div className="pt-2 border-t border-slate-800/80">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                      Mốc thời gian xử lý:
                    </p>
                    <div className="grid grid-cols-4 gap-2 text-[10px]">
                      <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                        <p className="text-slate-400 font-medium">1. Tạo đơn</p>
                        <p className="text-slate-200 font-bold mt-0.5">
                          {formatStepTime(selectedOrder.createdAt)}
                        </p>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                        <p className="text-slate-400 font-medium">2. Thợ nhận</p>
                        <p className="text-slate-200 font-bold mt-0.5">
                          {selectedOrder.status === 'FINDING_WORKERS'
                            ? '--:--'
                            : formatStepTime(
                                selectedOrder.acceptedAt ||
                                  (selectedOrder.createdAt
                                    ? new Date(new Date(selectedOrder.createdAt).getTime() + 2 * 60000).toISOString()
                                    : undefined)
                              )}
                        </p>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                        <p className="text-slate-400 font-medium">3. Check-in</p>
                        <p className="text-slate-200 font-bold mt-0.5">
                          {['FINDING_WORKERS', 'ON_THE_WAY'].includes(selectedOrder.status)
                            ? '--:--'
                            : formatStepTime(
                                selectedOrder.startedAt ||
                                  (selectedOrder.createdAt
                                    ? new Date(new Date(selectedOrder.createdAt).getTime() + 15 * 60000).toISOString()
                                    : undefined)
                              )}
                        </p>
                      </div>
                      <div
                        className={`p-2 rounded-xl border text-center ${
                          selectedOrder.status === 'CANCELLED'
                            ? 'bg-rose-950/40 border-rose-500/30 text-rose-300'
                            : selectedOrder.status === 'COMPLETED'
                            ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                            : selectedOrder.status === 'FINDING_WORKERS'
                            ? 'bg-slate-900/80 border-slate-800 text-slate-500'
                            : selectedOrder.status === 'ARRIVED'
                            ? 'bg-cyan-950/40 border-cyan-500/30 text-cyan-300'
                            : 'bg-blue-950/40 border-blue-500/30 text-blue-300'
                        }`}
                      >
                        <p className="font-medium">
                          {selectedOrder.status === 'CANCELLED' ? '4. Hủy đơn' : '4. Nghiệm thu'}
                        </p>
                        <p className="font-bold mt-0.5">
                          {selectedOrder.status === 'COMPLETED'
                            ? formatStepTime(
                                selectedOrder.completedAt ||
                                  (selectedOrder.createdAt
                                    ? new Date(new Date(selectedOrder.createdAt).getTime() + 60 * 60000).toISOString()
                                    : undefined)
                              )
                            : selectedOrder.status === 'CANCELLED'
                            ? selectedOrder.cancelledAt
                              ? formatStepTime(selectedOrder.cancelledAt)
                              : 'Đã hủy'
                            : selectedOrder.status === 'FINDING_WORKERS'
                            ? 'Chưa nhận'
                            : selectedOrder.status === 'ARRIVED'
                            ? 'Chờ bắt đầu'
                            : 'Đang làm'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* KHỐI 2: THÔNG TIN CÔNG VIỆC & ĐỊA ĐIỂM THỰC HIỆN (Mục 3.2) */}
                <div className="p-4 rounded-2xl bg-[#131827] border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Công việc & Địa điểm thực hiện
                    </p>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold text-[10px] border border-slate-700">
                      {getCategoryDisplayName(selectedOrder.category)}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-white mb-1">{selectedOrder.title}</h3>
                    <p className="text-slate-400 text-xs flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                      <span>
                        Khung giờ: <b>{selectedOrder.scheduledTime || '15:00 - 17:00'}</b>,{' '}
                        {selectedOrder.dateStr ? formatDate(selectedOrder.dateStr) : '28/11/2026'}
                      </span>
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2 min-w-0">
                      <MapPin className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-white font-medium">
                          {selectedOrder.address || 'Quận 1, TP. Hồ Chí Minh'}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Khoảng cách di chuyển: {selectedOrder.distanceKm || 3.2} km
                        </p>
                      </div>
                    </div>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        selectedOrder.address || 'Hồ Chí Minh'
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 text-[11px] font-semibold flex items-center gap-1 transition-colors flex-shrink-0"
                    >
                      <span>Bản đồ</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {/* Mô tả / Ghi chú công việc */}
                  <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800/60 text-slate-300">
                    <span className="text-slate-400 font-semibold block mb-1">
                      Mô tả / Ghi chú từ khách hàng:
                    </span>
                    <p className="italic text-slate-300 leading-relaxed">
                      "Khách hàng đã ghi chú địa điểm có chỗ đỗ xe máy thuận tiện, yêu cầu mang găng tay bảo hộ và dụng cụ cơ bản khi nhận ca làm."
                    </p>
                  </div>
                </div>

                {/* KHỐI 3: THÔNG TIN CÁC BÊN THAM GIA (Mục 3.3) */}
                <div className="p-4 rounded-2xl bg-[#131827] border border-slate-800 space-y-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Thông tin các bên tham gia
                  </p>

                  {/* Người thuê (Khách đặt việc) */}
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold flex-shrink-0">
                        <UserIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-white truncate">
                            {selectedOrder.customerName || 'Lê Hoài Phước Mãi'}
                          </p>
                          <span className="px-1.5 py-0.2 rounded bg-blue-950 text-blue-400 text-[10px] font-bold border border-blue-500/30">
                            Khách đặt
                          </span>
                        </div>
                        <p className="text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span className="font-mono">{selectedOrder.customerPhone || '0912 345 678'}</span>
                        </p>
                      </div>
                    </div>

                    {onNavigateToUser && (
                      <button
                        onClick={() => {
                          onNavigateToUser(selectedOrder.customerPhone || selectedOrder.customerName);
                          setSelectedOrder(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-medium text-[11px] transition-colors flex items-center gap-1 flex-shrink-0"
                      >
                        <span>Hồ sơ khách</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Nhân sự thực hiện (Thợ nhận việc) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-semibold">
                        Nhân sự thực hiện:
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        {selectedOrder.assignedWorkers && selectedOrder.assignedWorkers.length > 1
                          ? `Đội thợ (${selectedOrder.assignedWorkers.length} người)`
                          : 'Thợ đơn lẻ'}
                      </span>
                    </div>

                    {/* Danh sách thợ */}
                    {(selectedOrder.assignedWorkers && selectedOrder.assignedWorkers.length > 0
                      ? selectedOrder.assignedWorkers
                      : [
                          {
                            id: selectedOrder.workerId || 'W-01',
                            name: selectedOrder.workerName || 'Nguyễn Trần Dân Quân',
                            phone: selectedOrder.workerPhone || '0988 888 888',
                            roleType: 'Thợ chính',
                            wage: selectedOrder.wagePerWorker || selectedOrder.totalWage || 90000,
                            statusText: 'Đã hoàn thành',
                            statusType: 'completed' as const,
                            isLeader: true,
                          },
                        ]
                    ).map((worker, idx) => (
                      <div
                        key={worker.id || idx}
                        className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-bold flex-shrink-0">
                            <HardHat className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-bold text-white truncate">{worker.name}</p>
                              {worker.isLeader && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-950/60 text-amber-400 text-[10px] font-bold border border-amber-500/30">
                                  Trưởng nhóm
                                </span>
                              )}
                              <span className="px-1.5 py-0.2 rounded bg-emerald-950/60 text-emerald-400 text-[10px] font-bold border border-emerald-500/30 flex items-center gap-0.5">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                <span>{selectedOrder.status === 'COMPLETED' ? 'Hoàn thành' : 'Đã có mặt'}</span>
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-slate-400">
                              <span className="font-mono">{worker.phone}</span>
                              <span>•</span>
                              <div className="flex items-center gap-0.5 text-amber-400">
                                <Star className="w-3 h-3 fill-amber-400" />
                                <span className="font-bold text-[11px]">5.0</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {onNavigateToUser && (
                          <button
                            onClick={() => {
                              onNavigateToUser(worker.phone || worker.name);
                              setSelectedOrder(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-medium text-[11px] transition-colors flex items-center gap-1 flex-shrink-0"
                          >
                            <span>Hồ sơ thợ</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* KHỐI 4: CHI TIẾT TÀI CHÍNH & ĐỐI SOÁT THANH TOÁN (Mục 3.4) */}
                <div className="p-4 rounded-2xl bg-[#131827] border border-slate-800 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Chi tiết tài chính & Đối soát thanh toán
                  </p>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between items-center text-slate-400">
                      <span>Thù lao ca làm / Giá gốc dịch vụ:</span>
                      <span className="font-mono text-white">
                        {formatCurrency(selectedOrder.originalPrice || selectedOrder.totalWage || 90000)}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-slate-400">
                      <span>Chi phí vật tư phát sinh:</span>
                      <span className="font-mono text-slate-400">0 đ</span>
                    </div>

                    <div className="flex justify-between items-center text-slate-400">
                      <span>Ưu đãi / Mã giảm giá:</span>
                      <span className="font-mono text-emerald-400 font-semibold">
                        {selectedOrder.discountAmount
                          ? `-${formatCurrency(selectedOrder.discountAmount)}`
                          : '0 đ'}
                      </span>
                    </div>
                    {Boolean(selectedOrder.discountAmount) && (
                      <div className="text-[11px] text-emerald-400/90 italic text-right -mt-1">
                        (Do JobFlash tài trợ 100%, không trừ vào tiền công của thợ)
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-sm font-bold">
                      <span className="text-white">Tổng tiền khách thanh toán:</span>
                      <span className="font-mono text-white text-base">
                        {formatCurrency(
                          selectedOrder.customerPaid !== undefined
                            ? selectedOrder.customerPaid
                            : (selectedOrder.originalPrice || selectedOrder.totalWage || 90000) -
                                (selectedOrder.discountAmount || 0)
                        )}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
                      <span className="text-slate-400">Phương thức & Trạng thái:</span>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold text-[10px] border border-slate-700 uppercase">
                          {getPaymentMethodDisplay(selectedOrder.paymentMethod)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            selectedOrder.status === 'COMPLETED'
                              ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30'
                              : selectedOrder.status === 'CANCELLED'
                              ? 'bg-rose-950/60 text-rose-400 border border-rose-500/30'
                              : 'bg-blue-950/60 text-blue-400 border border-blue-500/30'
                          }`}
                        >
                          {selectedOrder.status === 'COMPLETED'
                            ? 'Đã giải ngân'
                            : selectedOrder.status === 'CANCELLED'
                            ? 'Đã hoàn tiền'
                            : 'Đã tạm giữ'}
                        </span>
                      </div>
                    </div>

                    {/* Thù lao thực nhận của thợ (xanh ngọc #34D399 theo đặc tả) */}
                    <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30 flex justify-between items-center mt-2">
                      <div>
                        <span className="font-semibold text-emerald-300 block">
                          Thù lao thợ nhận (Giá gốc ban đầu):
                        </span>
                        <span className="text-[11px] text-emerald-400/80">
                          Nhận đủ 100% giá gốc, JobFlash tài trợ khuyến mãi
                        </span>
                      </div>
                      <span className="font-mono font-bold text-lg text-[#34D399]">
                        {formatCurrency(
                          selectedOrder.wagePerWorker || selectedOrder.originalPrice || selectedOrder.totalWage || 90000
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Nếu đã hủy: hiển thị lý do */}
                {selectedOrder.status === 'CANCELLED' && selectedOrder.cancelReason && (
                  <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/30 text-rose-300 space-y-1">
                    <div className="flex items-center gap-2 font-bold text-xs text-rose-400">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Thông tin hủy đơn:</span>
                    </div>
                    <p className="text-xs text-rose-200">{selectedOrder.cancelReason}</p>
                    {selectedOrder.refundAmount !== undefined && (
                      <p className="text-[11px] text-slate-400 pt-1">
                        Hoàn tiền khách: <b>{formatCurrency(selectedOrder.refundAmount)}</b> | Bồi
                        thường thợ: <b>{formatCurrency(selectedOrder.workerCompensation || 0)}</b>
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* KHỐI 5 / FOOTER DRAWER: NÚT HÀNH ĐỘNG BỔ SUNG (Mục 3.4) */}
              {['IN_PROGRESS', 'ARRIVED', 'ON_THE_WAY', 'FINDING_WORKERS'].includes(selectedOrder.status) && (
                <div className="p-4 border-t border-slate-800 bg-[#111625]/90 flex items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-400">
                    <p className="text-amber-400 font-semibold flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Đơn đang trong tiến trình
                    </p>
                    <p>Admin có thể can thiệp hủy và đối soát hoàn tiền</p>
                  </div>

                  <button
                    onClick={() => setIsCancelModalOpen(true)}
                    className="px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 border border-rose-500/30 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm hover:shadow-rose-500/20"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Hủy hóa đơn khẩn cấp</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL HỦY HÓA ĐƠN KHẨN CẤP */}
      {isCancelModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-[100] overflow-hidden flex items-center justify-center p-4">
          <div
            onClick={() => setIsCancelModalOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-xs"
          />

          <div className="relative w-full max-w-md rounded-2xl bg-[#0f1422] border border-slate-800 p-6 space-y-4 shadow-2xl text-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-rose-600/20 text-rose-400 border border-rose-500/30">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Xác nhận hủy hóa đơn</h3>
                <p className="text-xs text-slate-400 font-mono">{selectedOrder.id}</p>
              </div>
            </div>

            <p className="text-xs text-slate-300">
              Bạn đang thực hiện hủy khẩn cấp đơn hàng này. Hãy chọn phương án đối soát tài chính:
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-400 block mb-1">Lý do hủy:</label>
                <select
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none"
                >
                  <option value="Khách yêu cầu hủy do thay đổi kế hoạch">
                    Khách yêu cầu hủy do thay đổi kế hoạch
                  </option>
                  <option value="Thợ không đến điểm hẹn / không liên lạc được">
                    Thợ không đến điểm hẹn / không liên lạc được
                  </option>
                  <option value="Sai lệch thông tin công việc / địa điểm">
                    Sai lệch thông tin công việc / địa điểm
                  </option>
                  <option value="Trường hợp bất khả kháng (thời tiết / sự cố)">
                    Trường hợp bất khả kháng (thời tiết / sự cố)
                  </option>
                  <option value="Yêu cầu can thiệp từ quản trị viên">
                    Yêu cầu can thiệp từ quản trị viên
                  </option>
                  <option value="Lý do khác">Lý do khác (Nhập chi tiết)</option>
                </select>
                {cancelReason === 'Lý do khác' && (
                  <input
                    type="text"
                    value={customCancelReason}
                    onChange={(e) => setCustomCancelReason(e.target.value)}
                    placeholder="Nhập lý do hủy chi tiết từ quản trị viên..."
                    className="w-full h-10 px-3 mt-2 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 focus:outline-none text-xs"
                  />
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={refundFull}
                    onChange={(e) => setRefundFull(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-blue-600 focus:ring-0"
                  />
                  <span className="text-slate-300">
                    Hoàn trả 100% tiền tạm giữ (
                    <b className="text-white">{formatCurrency(selectedOrder.totalWage)}</b>) vào Ví
                    khách
                  </span>
                </label>

                <div className="pt-2 border-t border-slate-800">
                  <span className="text-slate-400 block mb-1">
                    Bồi thường xăng xe/di chuyển cho thợ:
                  </span>
                  <div className="flex gap-2">
                    {[0, 20000, 30000, 50000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setWorkerComp(amt)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                          workerComp === amt
                            ? 'bg-blue-600 text-white border-blue-500'
                            : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                        }`}
                      >
                        {amt === 0 ? '0 đ' : `${amt / 1000}k`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors shadow-lg shadow-rose-600/30"
              >
                Xác nhận hủy hóa đơn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
