export type UserRole = 'CUSTOMER' | 'WORKER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'BANNED' | 'BUSY' | 'PENDING_KYC';

export interface UserWallet {
  availableBalance: number;
  heldBalance: number;
  earningsBalance?: number;
  debtBalance?: number;
}

export interface BankAccount {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface WorkerKyc {
  idCardNumber: string;
  idCardFrontUrl?: string;
  idCardBackUrl?: string;
  portraitUrl?: string;
  driverLicenseNumber?: string;
  driverLicenseType?: string;
  vehiclePlateNumber?: string;
  specialistBio?: string;
  specialistCertUrl?: string;
  skills: string[];
  isVerified: boolean;
}

export interface User {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  avatarUrl: string;
  role: UserRole;
  status: UserStatus;
  wallet: UserWallet;
  totalOrders: number;
  completedOrders: number;
  ratingAvg: number;
  address?: string;
  isOnline?: boolean;
  bankAccount?: BankAccount;
  workerKyc?: WorkerKyc;
  lockReason?: string;
  lockedUntil?: string | null;
  activeOrdersCount?: number;
  orders?: any[];
  createdAt: string;
}

export type OrderStatus =
  | 'FINDING_WORKERS' // Đang quét tìm thợ (có thể hủy)
  | 'ON_THE_WAY'      // Thợ đang di chuyển (có thể hủy)
  | 'ARRIVED'         // Thợ đã đến nơi (chờ bắt đầu làm)
  | 'IN_PROGRESS'     // Đang thực hiện (có thể hủy)
  | 'COMPLETED'       // Đã hoàn thành nghiệm thu
  | 'CANCELLED';      // Đã hủy

export type PaymentMethod = 'VÍ JOBFLASH' | 'TIỀN MẶT' | 'THẺ NGÂN HÀNG';

export interface AssignedWorker {
  id: string;
  name: string;
  phone: string;
  avatarUrl?: string;
  roleType: string; // 'Trưởng nhóm' | 'Thợ phụ' | 'Thợ kỹ thuật'
  wage: number;
  statusText: string;
  statusType: 'en_route' | 'arrived' | 'working' | 'completed';
  isLeader?: boolean;
}

export interface Order {
  id: string; // VD: #JF-20261127-01
  rawId?: string;
  title: string;
  category: string; // Dọn dẹp, Bốc vác, Sửa chữa, Phục vụ sự kiện, Chăm sóc, Chuyên môn & Việc khác
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAvatar: string;
  workerId?: string;
  workerName?: string;
  workerPhone?: string;
  workerAvatar?: string;
  assignedWorkers?: AssignedWorker[];
  workersNeeded: number;
  workersAccepted: number;
  isGroupRole?: boolean;
  address: string;
  distanceKm?: number;
  scheduledTime: string;
  dateStr: string; // YYYY-MM-DD for calendar match
  totalWage: number;
  wagePerWorker: number;
  originalPrice?: number;
  discountAmount?: number;
  voucherCode?: string;
  customerPaid?: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  cancelReason?: string;
  cancelledBy?: 'ADMIN' | 'CUSTOMER' | 'SYSTEM';
  refundAmount?: number;
  workerCompensation?: number;
  rating?: number;
  ratingComment?: string;
  acceptedAt?: string;
  startedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  createdAt: string;
}

export interface Voucher {
  id: string;
  order?: number;
  code: string;
  title: string;
  description: string;
  discountType: 'FIXED' | 'PERCENT';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number;
  maxUses: number;
  maxUsesPerUser?: number; // Số lần sử dụng tối đa trên 1 tài khoản
  usedCount: number;
  startDate: string;
  expiresAt: string;
  bannerUrl: string;
  targetCategory: string; // 'ALL' hoặc nhóm dịch vụ cụ thể
  ctaText: string;
  ctaTarget: string;
  isActive: boolean;
}

export interface AppBanner {
  id: string;
  order: number; // 1, 2, 3, 4
  title: string;
  subtitle: string;
  imageUrl: string;
  badgeText: string;
  clickActionType: 'PROMOTION' | 'SERVICE' | 'NOTICE';
  clickActionTarget: string;
  isActive: boolean;
}

export interface DashboardStats {
  monthlyRevenueGMV: number;
  monthlyCommission: number;
  revenueGrowthPct: number;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  autoCancelledTimeout: number;
  walletAvailableTotal: number;
  walletEscrowTotal: number;
  workerMatchRatePct: number;
  avgMatchTimeSeconds: number;
}
