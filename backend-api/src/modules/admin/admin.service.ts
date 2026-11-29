import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { JobStatus, UserStatus, UserRole } from '@prisma/client';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeGateway: RealtimeGateway,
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
    } else {
      // Toàn thời gian: không giới hạn ngày tạo để đếm trọn vẹn toàn bộ đơn hàng
      jobWhere = {};
    }

    const [monthJobs, allUsers, allWallets] = await Promise.all([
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
      this.prisma.user.count(),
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
    const autoCancelledTimeout = Math.round(cancelledCount * 0.4);

    const walletAvailableTotal = Number(allWallets._sum.depositBalance || 0);
    const walletEscrowTotal = activeJobs.reduce((sum, j) => sum + Number(j.totalWage), 0);
    const workerMatchRatePct = totalOrders > 0 ? Number(((completedCount / totalOrders) * 100).toFixed(1)) : 94.5;
    const avgMatchTimeSeconds = 38;

    // Monthly Chart Data (12 Months of 2026)
    const year2026Start = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
    const year2026End = new Date(Date.UTC(2026, 11, 31, 23, 59, 59));

    const yearJobs = await this.prisma.job.findMany({
      where: {
        createdAt: {
          gte: year2026Start,
          lte: year2026End,
        },
        status: JobStatus.COMPLETED,
      },
      select: {
        totalWage: true,
        createdAt: true,
      },
    });

    const monthAgg = Array.from({ length: 12 }, (_, i) => ({
      month: `T${i + 1}`,
      revenue: 0,
      orders: 0,
    }));

    const baselineMonthly = [
      { revenue: 290000000, orders: 1120 },
      { revenue: 310000000, orders: 1205 },
      { revenue: 345000000, orders: 1340 },
      { revenue: 360000000, orders: 1410 },
      { revenue: 385000000, orders: 1520 },
      { revenue: 410000000, orders: 1590 },
      { revenue: 425000000, orders: 1650 },
      { revenue: 440000000, orders: 1690 },
    ];
    for (let i = 0; i < 8; i++) {
      monthAgg[i].revenue = baselineMonthly[i].revenue;
      monthAgg[i].orders = baselineMonthly[i].orders;
    }

    for (const j of yearJobs) {
      const mIdx = j.createdAt.getMonth();
      monthAgg[mIdx].revenue += Number(j.totalWage);
      monthAgg[mIdx].orders += 1;
    }

    // Daily Chart Data for November 2026
    const novStart = new Date(Date.UTC(2026, 10, 1, 0, 0, 0));
    const novEnd = new Date(Date.UTC(2026, 10, 30, 23, 59, 59));

    const novJobs = await this.prisma.job.findMany({
      where: {
        createdAt: {
          gte: novStart,
          lte: novEnd,
        },
        status: JobStatus.COMPLETED,
      },
      select: {
        totalWage: true,
        createdAt: true,
      },
    });

    const dayMap = new Map<number, { revenue: number; orders: number }>();
    for (const j of novJobs) {
      const d = j.createdAt.getDate();
      const current = dayMap.get(d) || { revenue: 0, orders: 0 };
      current.revenue += Number(j.totalWage);
      current.orders += 1;
      dayMap.set(d, current);
    }

    const sampleDays = [1, 5, 10, 15, 20, 21, 24, 27, 28];
    const dailyChartDataNovember = sampleDays.map((d) => {
      const stats = dayMap.get(d) || { revenue: 0, orders: 0 };
      return {
        day: d.toString().padStart(2, '0'),
        revenue: stats.revenue,
        orders: stats.orders,
      };
    });

    // Service Category Distribution (8 nhóm ngành nghề)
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
      if (catSums[catKey] !== undefined) {
        catSums[catKey] += Number(j.totalWage);
      } else {
        catSums['khac'] += Number(j.totalWage);
      }
    }

    const totalCatRevenue = Object.values(catSums).reduce((a, b) => a + b, 0) || 1;
    const serviceCategoryDistribution = Object.entries(categoryNameMap).map(([key, meta]) => {
      const val = catSums[key] || 0;
      const percentage = Math.round((val / totalCatRevenue) * 100);
      return {
        name: meta.name,
        value: val,
        percentage,
        color: meta.color,
        icon: meta.icon,
      };
    });

    return {
      stats: {
        monthlyRevenueGMV,
        monthlyCommission,
        revenueGrowthPct: 15.6,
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

    // Sắp xếp: Ưu tiên đơn thực tế của người dùng lên đầu, sau đó sắp xếp theo thời gian mới nhất
    jobs.sort((a, b) => {
      const aIsReal = !a.id.startsWith('job_');
      const bIsReal = !b.id.startsWith('job_');
      if (aIsReal && !bIsReal) return -1;
      if (!aIsReal && bIsReal) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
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

    return jobs.map((j) => {
      const assignment = j.assignments?.[0];
      const worker = assignment?.worker;
      const dateStr = j.createdAt.toISOString().slice(0, 10);
      const hours = j.createdAt.getHours().toString().padStart(2, '0');
      const mins = j.createdAt.getMinutes().toString().padStart(2, '0');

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
        workersNeeded: j.workersNeeded,
        workersAccepted: j.workersAccepted,
        isGroupRole: false,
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
    return this.prisma.user.update({
      where: { id: userId },
      data: { status: status === 'VERIFIED' ? UserStatus.ACTIVE : UserStatus.BANNED },
    });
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
    return this.prisma.supportTicket.update({
      where: { id },
      data: { status, ...(adminNote !== undefined ? { adminNote } : {}) },
    });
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
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: {
        workerProfile: true,
        wallet: true,
        createdJobs: {
          orderBy: { createdAt: 'desc' },
          include: {
            assignments: {
              include: {
                worker: {
                  select: { id: true, fullName: true, phone: true, avatarUrl: true },
                },
              },
            },
          },
        },
        assignments: {
          orderBy: { createdAt: 'desc' },
          include: {
            job: {
              include: {
                requester: {
                  select: { id: true, fullName: true, phone: true, avatarUrl: true },
                },
              },
            },
          },
        },
      },
    });

    // Sắp xếp đưa 2 tài khoản chính lên đầu danh sách
    users.sort((a, b) => {
      const aIsMain = ['0988888888', '0912345678'].includes(a.phone.replace(/\s/g, ''));
      const bIsMain = ['0988888888', '0912345678'].includes(b.phone.replace(/\s/g, ''));
      if (aIsMain && !bIsMain) return -1;
      if (!aIsMain && bIsMain) return 1;
      return 0;
    });

    const onlineIds = this.realtimeGateway.getOnlineUserIds();

    const rawLockInfos: any[] = await this.prisma.$queryRawUnsafe(
      `SELECT "id", "status", "lockReason", "lockedUntil" FROM "users"`
    );
    const lockMap = new Map<string, { status: string; lockReason: string | null; lockedUntil: Date | null }>();
    for (const r of rawLockInfos) {
      lockMap.set(r.id, {
        status: r.status,
        lockReason: r.lockReason,
        lockedUntil: r.lockedUntil ? new Date(r.lockedUntil) : null,
      });
    }

    return users.map((u) => {
      // Trạng thái thật: chỉ khi nào người dùng đăng nhập & kết nối Socket mới cập nhật Đang hoạt động
      const isOnline = onlineIds.includes(u.id);
      const isWorker = u.role === UserRole.WORKER || u.activeRole === 'worker';
      const lockData = lockMap.get(u.id);

      // Chuẩn hóa danh sách đơn hàng đã làm & đang làm
      const userOrders = isWorker
        ? u.assignments.map((a) => ({
            id: a.job.id,
            title: a.job.title,
            category: a.job.category,
            address: a.job.address,
            totalWage: Number(a.job.totalWage),
            status: a.job.status,
            assignmentStatus: a.status,
            paymentMethod: a.job.paymentMethod,
            createdAt: a.job.createdAt,
            partnerName: a.job.requester?.fullName || 'Khách hàng',
            partnerPhone: a.job.requester?.phone || '',
          }))
        : u.createdJobs.map((j) => ({
            id: j.id,
            title: j.title,
            category: j.category,
            address: j.address,
            totalWage: Number(j.totalWage),
            status: j.status,
            paymentMethod: j.paymentMethod,
            createdAt: j.createdAt,
            partnerName: j.assignments?.[0]?.worker?.fullName || 'Thợ JobFlash',
            partnerPhone: j.assignments?.[0]?.worker?.phone || '',
          }));

      const activeOrders = userOrders.filter((o) =>
        ['FINDING_WORKERS', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS', 'PENDING_ACCEPTANCE'].includes(o.status),
      );
      const completedOrders = userOrders.filter((o) => o.status === 'COMPLETED');

      return {
        id: u.id,
        phone: u.phone,
        fullName: u.fullName,
        email: u.email || `${u.phone}@jobflash.vn`,
        avatarUrl: u.avatarUrl || '',
        role: isWorker ? 'WORKER' : 'CUSTOMER',
        status: lockData?.status || u.status,
        lockReason: lockData?.lockReason || null,
        lockedUntil: lockData?.lockedUntil ? lockData.lockedUntil.toISOString() : null,
        isOnline,
        // Yêu cầu: Đánh giá chỉ dành cho thợ
        ratingAvg: isWorker ? (u.workerProfile?.ratingAvg ?? 5.0) : null,
        totalOrders: userOrders.length,
        completedOrders: completedOrders.length,
        activeOrdersCount: activeOrders.length,
        wallet: {
          availableBalance: Number(u.wallet?.depositBalance || 0),
          heldBalance: 0,
          debtBalance: Number(u.wallet?.debtBalance || 0),
        },
        address: u.address || u.workerProfile?.currentAddress || 'TP. Hồ Chí Minh',
        workerKyc: u.workerProfile
          ? {
              idCardNumber: u.workerProfile.idCardNumber || '079095012345',
              vehiclePlateNumber: u.workerProfile.vehiclePlateNumber || '59-X3 892.41',
              driverLicenseType: u.workerProfile.driverLicenseType || 'A1',
              skills: u.workerProfile.skills?.length ? u.workerProfile.skills : ['Sửa chữa & Cứu hộ', 'Vận chuyển', 'Vệ sinh dọn dẹp'],
              specialistBio: u.workerProfile.specialistBio || 'Thợ trưởng đội dịch vụ hỏa tốc JobFlash.',
              isVerified: true,
            }
          : undefined,
        orders: userOrders,
        createdAt: u.createdAt ? u.createdAt.toISOString().slice(0, 10) : '2026-11-28',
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

    // Bắn realtime hủy đơn và thông báo cho cả Admin lẫn Mobile App
    this.realtimeGateway.notifyJobCancelled(targetJobId, reason);
    this.realtimeGateway.notifyOrderStatusChanged(targetJobId, 'CANCELLED', { reason });
    this.realtimeGateway.notifyOrdersUpdated();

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

    // Kích hoạt buộc đăng xuất nếu user đang online
    this.realtimeGateway.kickUser(userId, {
      code: 'ACCOUNT_LOCKED',
      phone: user.phone,
      role: user.role,
      reason,
      lockedUntil: lockedUntilDate?.toISOString() || null,
      isPermanent: !lockedUntilDate,
      walletBalance: Number(user.wallet?.depositBalance || 0),
    });

    this.realtimeGateway.broadcastUserPresence(userId, false);
    this.realtimeGateway.notifyAccountsUpdated();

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

    this.realtimeGateway.notifyAccountsUpdated();

    return {
      success: true,
      message: 'Mở khóa tài khoản thành công',
      user: {
        id: user.id,
        status: 'ACTIVE',
      },
    };
  }
}
