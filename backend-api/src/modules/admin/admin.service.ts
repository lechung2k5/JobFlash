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
}
