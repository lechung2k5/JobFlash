import { Injectable, NotFoundException, Optional, Inject } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { JobStatus, UserStatus } from '@prisma/client';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() @Inject(RealtimeGateway) private readonly realtimeGateway?: RealtimeGateway,
  ) {}

  async getDashboardStats() {
    const [totalUsers, activeJobs, completedJobs, pendingKyc, openTickets, debtAgg] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.job.count({ where: { status: { in: [JobStatus.FINDING_WORKERS, JobStatus.ONDUTY] } } }),
        this.prisma.job.count({ where: { status: JobStatus.COMPLETED } }),
        this.prisma.user.count({ where: { status: UserStatus.PENDING_KYC } }),
        this.prisma.supportTicket.count({ where: { status: 'OPEN' } }),
        this.prisma.debtLog.aggregate({ _sum: { commissionAmount: true } }),
      ]);

    return {
      totalUsers,
      activeJobs,
      completedJobs,
      pendingKyc,
      openTickets,
      totalCommissions: Number(debtAgg._sum.commissionAmount || 0),
    };
  }

  async getDashboardAnalytics(monthStr?: string) {
    const targetMonth = monthStr || 'ALL';
    let jobWhere: any = {};

    if (targetMonth !== 'ALL') {
      const [mStr, yStr] = targetMonth.split('/');
      const monthNum = parseInt(mStr, 10);
      const yearNum = parseInt(yStr, 10);
      const startOfMonth = new Date(Date.UTC(yearNum, monthNum - 1, 1, 0, 0, 0));
      const endOfMonth = new Date(Date.UTC(yearNum, monthNum, 0, 23, 59, 59, 999));
      jobWhere = {
        createdAt: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      };
    }

    const [monthJobs, allWallets] = await Promise.all([
      this.prisma.job.findMany({
        where: jobWhere,
        select: {
          id: true,
          status: true,
          totalWage: true,
          category: true,
          createdAt: true,
        },
      }),
      this.prisma.userWallet.aggregate({
        _sum: {
          depositBalance: true,
          debtBalance: true,
        },
      }),
    ]);

    const completedJobs = monthJobs.filter((j) => j.status === JobStatus.COMPLETED);
    const cancelledJobs = monthJobs.filter((j) => j.status === JobStatus.CANCELLED);
    const activeJobs = monthJobs.filter(
      (j) => j.status === JobStatus.FINDING_WORKERS || j.status === JobStatus.ONDUTY,
    );

    const monthlyRevenueGMV = completedJobs.reduce((sum, j) => sum + Number(j.totalWage), 0);
    const monthlyCommission = Math.round(monthlyRevenueGMV * 0.1);
    const totalOrders = monthJobs.length;
    const completedCount = completedJobs.length;
    const cancelledCount = cancelledJobs.length;
    const autoCancelledTimeout = 0;

    const walletAvailableTotal = Number(allWallets._sum.depositBalance || 0);
    const walletEscrowTotal = activeJobs.reduce((sum, j) => sum + Number(j.totalWage), 0);
    const workerMatchRatePct = totalOrders > 0 ? Number(((completedCount / totalOrders) * 100).toFixed(1)) : 0;
    const avgMatchTimeSeconds = 0;

    const year2026Start = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
    const year2026End = new Date(Date.UTC(2026, 11, 31, 23, 59, 59));
    const yearJobs = await this.prisma.job.findMany({
      where: {
        createdAt: { gte: year2026Start, lte: year2026End },
        status: JobStatus.COMPLETED,
      },
      select: { totalWage: true, createdAt: true },
    });

    const monthAgg = Array.from({ length: 12 }, (_, i) => ({
      month: `T${i + 1}`,
      revenue: 0,
      orders: 0,
    }));
    for (const j of yearJobs) {
      const mIdx = j.createdAt.getMonth();
      monthAgg[mIdx].revenue += Number(j.totalWage);
      monthAgg[mIdx].orders += 1;
    }

    const novStart = new Date(Date.UTC(2026, 10, 1, 0, 0, 0));
    const novEnd = new Date(Date.UTC(2026, 10, 30, 23, 59, 59));
    const novJobs = await this.prisma.job.findMany({
      where: {
        createdAt: { gte: novStart, lte: novEnd },
        status: JobStatus.COMPLETED,
      },
      select: { totalWage: true, createdAt: true },
    });

    const dayMap = new Map<number, { revenue: number; orders: number }>();
    for (const j of novJobs) {
      const d = j.createdAt.getDate();
      const current = dayMap.get(d) || { revenue: 0, orders: 0 };
      current.revenue += Number(j.totalWage);
      current.orders += 1;
      dayMap.set(d, current);
    }

    const dailyChartDataNovember = Array.from({ length: 30 }, (_, idx) => {
      const d = idx + 1;
      const stats = dayMap.get(d) || { revenue: 0, orders: 0 };
      return {
        day: d.toString().padStart(2, '0'),
        revenue: stats.revenue,
        orders: stats.orders,
      };
    });

    const categoryNameMap: Record<string, { name: string; color: string; icon: string }> = {
      'van-chuyen': { name: 'Vận chuyển', color: '#3B82F6', icon: '/assets/icon-cate/van-chuyen.png' },
      'sua-chua': { name: 'Sửa chữa & Cứu hộ', color: '#6366F1', icon: '/assets/icon-cate/sua-chua.png' },
      've-sinh-don-dep': { name: 'Vệ sinh dọn dẹp', color: '#10B981', icon: '/assets/icon-cate/ve-sinh-don-dep.png' },
      'viec-nang': { name: 'Bốc vác & Việc nặng', color: '#8B5CF6', icon: '/assets/icon-cate/viec-nang.png' },
      'phuc-vu': { name: 'Phục vụ sự kiện', color: '#EC4899', icon: '/assets/icon-cate/phuc-vu.png' },
      'cham-soc': { name: 'Chăm sóc', color: '#F59E0B', icon: '/assets/icon-cate/cham-soc.png' },
      'chuyen-mon': { name: 'Chuyên môn', color: '#06B6D4', icon: '/assets/icon-cate/chuyen-mon.png' },
      'khac': { name: 'Việc khác', color: '#64748B', icon: '/assets/icon-cate/khac.png' },
    };

    const catSums: Record<string, number> = {};
    Object.keys(categoryNameMap).forEach((k) => { catSums[k] = 0; });
    for (const j of monthJobs) {
      const catKey = j.category || 'khac';
      if (catSums[catKey] !== undefined) catSums[catKey] += Number(j.totalWage);
      else catSums['khac'] += Number(j.totalWage);
    }

    const totalCatRevenue = Object.values(catSums).reduce((a, b) => a + b, 0) || 1;
    const serviceCategoryDistribution = Object.entries(categoryNameMap).map(([key, meta]) => {
      const val = catSums[key] || 0;
      return {
        name: meta.name,
        value: val,
        percentage: Math.round((val / totalCatRevenue) * 100),
        color: meta.color,
        icon: meta.icon,
      };
    });

    return {
      stats: {
        monthlyRevenueGMV,
        monthlyCommission,
        revenueGrowthPct: 0,
        totalOrders,
        completedOrders: completedCount,
        cancelledOrders: cancelledCount,
        autoCancelledTimeout,
        walletAvailableTotal,
        walletEscrowTotal,
        workerMatchRatePct,
        avgMatchTimeSeconds,
      },
      monthlyChartData: monthAgg,
      dailyChartDataNovember,
      serviceCategoryDistribution,
    };
  }

  async getAllOrders(limit?: number) {
    const jobs = await this.prisma.job.findMany({
      ...(limit && limit > 0 ? { take: limit } : {}),
      orderBy: { createdAt: 'desc' },
      include: {
        requester: {
          select: { id: true, fullName: true, phone: true, avatarUrl: true },
        },
        assignments: {
          include: {
            worker: {
              select: { id: true, fullName: true, phone: true, avatarUrl: true },
            },
          },
        },
      },
    });

    const categoryDisplayName: Record<string, string> = {
      'van-chuyen': 'Vận chuyển',
      'sua-chua': 'Sửa chữa & Cứu hộ',
      've-sinh-don-dep': 'Vệ sinh dọn dẹp',
      'viec-nang': 'Bốc vác & Việc nặng',
      'phuc-vu': 'Phục vụ sự kiện',
      'cham-soc': 'Chăm sóc',
      'chuyen-mon': 'Chuyên môn',
      'khac': 'Việc khác',
    };

    const formatPaymentMethod = (pm?: string) => {
      if (!pm) return 'TIỀN MẶT';
      const raw = pm.toUpperCase().trim();
      if (raw === 'CASH' || raw === 'TIỀN MẶT' || raw === 'TIEN_MAT') return 'TIỀN MẶT';
      if (raw === 'WALLET' || raw === 'VÍ JOBFLASH' || raw.includes('JOBFLASH')) return 'VÍ JOBFLASH';
      if (
        raw === 'CARD' ||
        raw === 'CREDIT_CARD' ||
        raw === 'ATM_NAPAS' ||
        raw === 'E_WALLET' ||
        raw.includes('THẺ') ||
        raw.includes('CARD') ||
        raw.includes('MOMO') ||
        raw.includes('ZALO') ||
        raw.includes('VNPAY') ||
        raw.includes('VISA') ||
        raw.includes('MASTER')
      ) {
        return 'THẺ / VÍ LIÊN KẾT';
      }
      return raw;
    };

    return jobs.map((j) => {
      const assignment = j.assignments?.[0];
      const worker = assignment?.worker;
      const dateStr = j.createdAt.toISOString().slice(0, 10);
      const hours = j.createdAt.getHours().toString().padStart(2, '0');
      const mins = j.createdAt.getMinutes().toString().padStart(2, '0');
      const ratedAssign = j.assignments?.find((a: any) => typeof a.rating === 'number');

      return {
        id: `#JF-${j.id.replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase()}`,
        rawId: j.id,
        title: j.title,
        category: categoryDisplayName[j.category] || j.category,
        customerId: j.requesterId,
        customerName: j.requester?.fullName || 'Khách hàng',
        customerPhone: j.requester?.phone || '',
        customerAvatar: j.requester?.avatarUrl || '',
        workerId: worker?.id,
        workerName: worker?.fullName,
        workerPhone: worker?.phone,
        workerAvatar: worker?.avatarUrl || '',
        assignedWorkers: (j.assignments || []).map((a: any, idx: number) => ({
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
                  ? 'Đã đến nơi'
                  : a.status === 'CANCELLED'
                    ? 'Đã hủy'
                    : 'Đang di chuyển',
        })),
        workersNeeded: j.workersNeeded,
        workersAccepted: j.workersAccepted,
        isGroupRole: (j.workersNeeded || 1) > 1,
        address: j.address,
        scheduledTime: `${hours}:${mins}, ${dateStr.split('-').reverse().join('/')}`,
        dateStr,
        totalWage: Number(j.totalWage),
        wagePerWorker: Number(j.wagePerWorker),
        originalPrice: Number(j.totalWage),
        discountAmount: (() => {
          const m = j.description?.match(/\[Khuyến mãi\]:[^\(]*\(-(\d+)đ/);
          return m ? parseInt(m[1], 10) : 0;
        })(),
        voucherCode: (() => {
          const m = j.description?.match(/\[Khuyến mãi\]:\s*([^\(]+)\(-/);
          return m ? m[1].trim() : undefined;
        })(),
        customerPaid: (() => {
          const m = j.description?.match(/\[Khách thanh toán\]:\s*(\d+)đ/);
          if (m) return parseInt(m[1], 10);
          const disc = j.description?.match(/\[Khuyến mãi\]:[^\(]*\(-(\d+)đ/);
          const dVal = disc ? parseInt(disc[1], 10) : 0;
          return Number(j.totalWage) - dVal;
        })(),
        paymentMethod: formatPaymentMethod(j.paymentMethod),
        status: (() => {
          if (j.status === 'CANCELLED') return 'CANCELLED';
          if (j.status === 'COMPLETED') return 'COMPLETED';
          if (j.status === 'FINDING_WORKERS') return 'FINDING_WORKERS';
          if (assignment?.status) {
            if (assignment.status === 'ASSIGNED') return 'ON_THE_WAY';
            return assignment.status;
          }
          return j.status === 'ONDUTY' ? 'IN_PROGRESS' : j.status;
        })(),
        rating: ratedAssign?.rating ?? undefined,
        ratingComment: ratedAssign?.ratingComment ?? undefined,
        acceptedAt: assignment?.createdAt ? assignment.createdAt.toISOString() : undefined,
        startedAt: assignment?.startedAt
          ? assignment.startedAt.toISOString()
          : assignment?.status === 'ARRIVED'
            ? assignment.updatedAt.toISOString()
            : undefined,
        completedAt: assignment?.completedAt ? assignment.completedAt.toISOString() : undefined,
        cancelledAt: j.status === 'CANCELLED' ? j.updatedAt.toISOString() : undefined,
        cancelReason: (() => {
          if (j.status !== 'CANCELLED') return undefined;
          const match = j.description?.match(/\[Lý do hủy\]:\s*([^\n]+)/);
          return match ? match[1].trim() : undefined;
        })(),
        cancelledBy: (j.status === 'CANCELLED'
          ? (j.description?.includes('[Admin can thiệp]') ? 'ADMIN' : 'CUSTOMER')
          : undefined) as 'ADMIN' | 'CUSTOMER' | undefined,
        createdAt: j.createdAt.toISOString(),
      };
    });
  }

  async getPendingKyc() {
    return this.prisma.workerProfile.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 30,
      include: {
        user: {
          select: { id: true, fullName: true, phone: true, avatarUrl: true, status: true },
        },
      },
    });
  }

  async reviewKyc(userId: string, status: 'VERIFIED' | 'REJECTED') {
    const existing = await this.prisma.workerProfile.findUnique({ where: { userId } });
    if (!existing) throw new NotFoundException('Không tìm thấy hồ sơ thợ.');
    const nextStatus = status === 'VERIFIED' ? UserStatus.ACTIVE : UserStatus.BANNED;
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { status: nextStatus },
    });
    this.realtimeGateway?.notifyUserStatusChanged(userId, {
      status: nextStatus,
      reason: status === 'VERIFIED' ? 'Hồ sơ eKYC đã được duyệt' : 'Hồ sơ eKYC bị từ chối',
    });
    this.realtimeGateway?.notifyAdmin('kyc:updated', { userId, status: nextStatus });
    return updated;
  }

  async getSupportTickets() {
    return this.prisma.supportTicket.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        user: { select: { id: true, fullName: true, phone: true } },
      },
    });
  }

  async updateSupportTicket(id: string, status: string, adminNote?: string) {
    const updated = await this.prisma.supportTicket.update({
      where: { id },
      data: { status, ...(adminNote !== undefined ? { adminNote } : {}) },
    });
    this.realtimeGateway?.notifyAdmin('tickets:updated', { id, status });
    return updated;
  }

  async getVouchers() {
    return this.prisma.voucher.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async createVoucher(data: {
    code: string;
    title: string;
    discountType?: string;
    discountValue: number;
    minOrderAmount?: number;
    maxUses?: number;
  }) {
    return this.prisma.voucher.create({
      data: {
        code: data.code.trim().toUpperCase(),
        title: data.title.trim(),
        discountType: data.discountType || 'FIXED',
        discountValue: Number(data.discountValue),
        minOrderAmount: Number(data.minOrderAmount || 0),
        maxUses: Number(data.maxUses || 100),
      },
    });
  }

  async toggleVoucher(id: string) {
    const v = await this.prisma.voucher.findUnique({ where: { id } });
    if (!v) throw new NotFoundException('Không tìm thấy voucher.');
    return this.prisma.voucher.update({
      where: { id },
      data: { isActive: !v.isActive },
    });
  }

  async syncVouchers(vouchers: any[]) {
    if (!Array.isArray(vouchers)) return { success: false };
    for (const v of vouchers) {
      if (!v.code) continue;
      const code = String(v.code).trim().toUpperCase();
      await this.prisma.voucher.upsert({
        where: { code },
        update: {
          title: v.title || code,
          discountType: v.discountType || 'FIXED',
          discountValue: Number(v.discountValue) || 0,
          minOrderAmount: Number(v.minOrderAmount || v.minOrderValue || 0),
          isActive: v.isActive !== false,
        },
        create: {
          code,
          title: v.title || code,
          discountType: v.discountType || 'FIXED',
          discountValue: Number(v.discountValue) || 0,
          minOrderAmount: Number(v.minOrderAmount || v.minOrderValue || 0),
          isActive: v.isActive !== false,
        },
      });
    }
    return { success: true, count: vouchers.length };
  }

  async getAllUsers() {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        workerProfile: true,
        wallet: true,
        createdJobs: {
          take: 30,
          orderBy: { createdAt: 'desc' },
          include: {
            assignments: {
              include: {
                worker: { select: { id: true, fullName: true, phone: true } },
              },
            },
          },
        },
        assignments: {
          take: 30,
          orderBy: { createdAt: 'desc' },
          include: {
            job: {
              include: {
                requester: { select: { id: true, fullName: true, phone: true } },
              },
            },
          },
        },
      },
    });

    return users.map((u) => {
      const isWorker = u.activeRole === 'worker';
      const isOnline = isWorker
        ? Boolean(u.workerProfile?.isOnline)
        : this.realtimeGateway?.isUserOnline(u.id) ?? false;
      return {
        ...u,
        isOnline,
      };
    });
  }

  async getAllJobs() {
    return this.prisma.job.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        requester: {
          select: { id: true, fullName: true, phone: true, avatarUrl: true },
        },
        assignments: {
          include: {
            worker: {
              select: { id: true, fullName: true, phone: true, avatarUrl: true },
            },
          },
        },
      },
    });
  }

  async forceCancelJob(jobId: string, reason: string, refundFull: boolean) {
    let job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { requester: { include: { wallet: true } } },
    });
    if (!job && jobId.startsWith('#JF-')) {
      const short = jobId.replace('#JF-', '').toLowerCase();
      const allJobs = await this.prisma.job.findMany({
        take: 300,
        orderBy: { createdAt: 'desc' },
        include: { requester: { include: { wallet: true } } },
      });
      job = allJobs.find((j) => j.id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().endsWith(short)) || null;
    }
    if (!job) throw new NotFoundException('Không tìm thấy đơn hàng.');

    const targetJobId = job.id;

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedJob = await tx.job.update({
        where: { id: targetJobId },
        data: {
          status: JobStatus.CANCELLED,
          description: job.description
            ? `${job.description}\n[Lý do hủy]: ${reason}`
            : `[Lý do hủy]: ${reason}`,
        },
      });

      await tx.jobAssignment.updateMany({
        where: { jobId: targetJobId, status: { in: ['ASSIGNED', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'] } },
        data: { status: 'CANCELLED' },
      });

      if (refundFull && job.paymentMethod === 'WALLET' && job.requester?.wallet) {
        await tx.userWallet.update({
          where: { userId: job.requesterId },
          data: {
            depositBalance: { increment: job.totalWage },
          },
        });
      }

      return updatedJob;
    });

    this.realtimeGateway?.notifyJobCancelled(targetJobId, reason);
    this.realtimeGateway?.notifyOrderStatusChanged(targetJobId, 'CANCELLED', { reason });
    this.realtimeGateway?.notifyOrdersUpdated();
    this.realtimeGateway?.notifyAdmin('wallet:updated', { jobId: targetJobId, reason });
    return result;
  }

  async lockUser(userId: string, data: { durationType?: string; lockedUntil?: string | null; reason: string }) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { wallet: true },
    });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');

    const lockedUntilDate = data.lockedUntil ? new Date(data.lockedUntil) : null;
    const reason = data.reason || 'Vi phạm điều khoản dịch vụ JobFlash';

    await this.prisma.$executeRawUnsafe(
      `UPDATE "users" SET "status" = 'BANNED', "lockReason" = $1, "lockedUntil" = $2, "updatedAt" = NOW() WHERE "id" = $3`,
      reason,
      lockedUntilDate,
      userId,
    );

    this.realtimeGateway?.kickUser(userId, {
      code: 'ACCOUNT_LOCKED',
      phone: user.phone,
      role: user.activeRole === 'worker' || user.role === 'WORKER' ? 'WORKER' : 'CUSTOMER',
      reason,
      lockedUntil: lockedUntilDate?.toISOString() || null,
      isPermanent: !lockedUntilDate,
      walletBalance: Number(user.wallet?.depositBalance || 0),
    });

    this.realtimeGateway?.notifyUserStatusChanged(userId, { status: UserStatus.BANNED, reason });
    this.realtimeGateway?.notifyAccountsUpdated();

    return {
      success: true,
      message: 'Khóa tài khoản thành công',
      user: {
        id: user.id,
        status: 'BANNED',
        lockReason: reason,
        lockedUntil: lockedUntilDate,
      },
    };
  }

  async unlockUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');

    await this.prisma.$executeRawUnsafe(
      `UPDATE "users" SET "status" = 'ACTIVE', "lockReason" = NULL, "lockedUntil" = NULL, "updatedAt" = NOW() WHERE "id" = $1`,
      userId,
    );

    this.realtimeGateway?.notifyUserStatusChanged(userId, { status: UserStatus.ACTIVE });
    this.realtimeGateway?.notifyAccountsUpdated();

    return {
      success: true,
      message: 'Mở khóa tài khoản thành công',
      user: {
        id: user.id,
        status: 'ACTIVE',
      },
    };
  }

  async updateUserStatus(userId: string, status: UserStatus, reason?: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng.');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { status },
    });

    this.realtimeGateway?.notifyUserStatusChanged(userId, { status, reason });
    return updated;
  }

  async toggleWorkerOnlineByAdmin(userId: string, isOnline: boolean) {
    const profile = await this.prisma.workerProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Tài khoản này chưa có hồ sơ thợ.');

    const updated = await this.prisma.workerProfile.update({
      where: { userId },
      data: { isOnline },
    });

    this.realtimeGateway?.notifyAdmin('workers:status_updated', { workerId: userId, isOnline });
    return updated;
  }

  async getRecentTransactions() {
    const [walletTransactions, debtLogs] = await Promise.all([
      this.prisma.walletTransaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          user: { select: { id: true, fullName: true, phone: true } },
        },
      }),
      this.prisma.debtLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          user: { select: { id: true, fullName: true, phone: true } },
          job: { select: { id: true, title: true } },
        },
      }),
    ]);

    return { walletTransactions, debtLogs };
  }
}
