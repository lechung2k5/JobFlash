import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { JobStatus, UserStatus } from '@prisma/client';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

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
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        workerProfile: true,
        wallet: true,
        createdJobs: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
        assignments: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: { job: true },
        },
      },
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
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { requester: { include: { wallet: true } } },
    });
    if (!job) throw new NotFoundException('Không tìm thấy đơn hàng.');

    return this.prisma.$transaction(async (tx) => {
      const updatedJob = await tx.job.update({
        where: { id: jobId },
        data: {
          status: JobStatus.CANCELLED,
        },
      });

      await tx.jobAssignment.updateMany({
        where: { jobId, status: { in: ['ASSIGNED', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'] } },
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
  }
}
