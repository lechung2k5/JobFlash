import { Injectable, NotFoundException, BadRequestException, Optional, Inject } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { JobStatus, UserRole, UserStatus } from '@prisma/client';
import { UpdateWorkerProfileDto } from './dto/update-worker-profile.dto.js';
import { UpdateUserProfileDto } from './dto/update-user-profile.dto.js';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() @Inject(RealtimeGateway) private readonly realtimeGateway?: RealtimeGateway,
  ) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        workerProfile: true,
        wallet: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng.');
    }

    return user;
  }

  async updateProfile(userId: string, dto: UpdateUserProfileDto) {
    const { dateOfBirth, latitude, longitude, ...rest } = dto;

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          ...rest,
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
        },
        include: {
          workerProfile: true,
          wallet: true,
        },
      });

      // Lưu tọa độ Goong.io vào hồ sơ nếu có
      if (latitude !== undefined && longitude !== undefined) {
        await tx.workerProfile.upsert({
          where: { userId },
          create: {
            userId,
            latitude,
            longitude,
          },
          update: {
            latitude,
            longitude,
          },
        });
      }

      return user;
    });
  }

  async updateWorkerProfile(userId: string, dto: UpdateWorkerProfileDto) {
    const { fullName, idCardIssueDate, dateOfBirth, ...profileData } = dto;

    return this.prisma.$transaction(async (tx) => {
      // Cập nhật tên nếu có
      if (fullName) {
        await tx.user.update({
          where: { id: userId },
          data: { fullName },
        });
      }

      // Cập nhật chi tiết hồ sơ thợ
      const updatedProfile = await tx.workerProfile.upsert({
        where: { userId },
        create: {
          userId,
          ...profileData,
          idCardIssueDate: idCardIssueDate ? new Date(idCardIssueDate) : undefined,
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
        },
        update: {
          ...profileData,
          idCardIssueDate: idCardIssueDate ? new Date(idCardIssueDate) : undefined,
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
        },
      });

      return updatedProfile;
    }).then((res) => {
      this.realtimeGateway?.notifyAdmin('kyc:updated', { userId });
      this.realtimeGateway?.notifyAdmin('users:updated', { userId });
      return res;
    });
  }

  async switchRole(userId: string, role: string) {
    const validRole = role === 'worker' ? 'worker' : 'requester';
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { workerProfile: true },
    });
    if (!existing) return null;

    if (validRole === 'worker' && !existing.workerProfile) {
      await this.prisma.workerProfile.create({
        data: {
          userId: existing.id,
          isOnline: true,
          ratingAvg: 5.0,
          preferredCategories: [
            'van-chuyen',
            've-sinh-don-dep',
            'viec-nang',
            'sua-chua',
            'phuc-vu',
            'cham-soc',
            'chuyen-mon',
            'khac',
          ],
        },
      });
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        activeRole: validRole,
        ...(validRole === 'worker' && existing.role === UserRole.REQUESTER ? { role: UserRole.BOTH } : {}),
      },
      include: { workerProfile: true, wallet: true },
    });
    this.realtimeGateway?.notifyAdmin('users:updated', { userId, activeRole: validRole });
    return updated;
  }

  async setWorkerOnline(userId: string, isOnline: boolean, latitude?: number, longitude?: number) {
    const profile = await this.prisma.workerProfile.upsert({
      where: { userId },
      create: {
        userId,
        isOnline,
        latitude,
        longitude,
      },
      update: {
        isOnline,
        ...(latitude !== undefined && longitude !== undefined ? { latitude, longitude } : {}),
      },
    });
    this.realtimeGateway?.notifyAdmin('workers:status_updated', { workerId: userId, isOnline });
    return profile;
  }

  async savePushToken(userId: string, pushToken: string) {
    if (!pushToken) return { success: false };
    await this.prisma.user.update({
      where: { id: userId },
      data: { pushToken },
    });
    return { success: true };
  }

  async getMySupportTickets(userId: string) {
    return this.prisma.supportTicket.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async submitSupportTicket(
    userId: string,
    body: { subject: string; message: string; category?: string },
  ) {
    const cleanSubject = (body.subject || '').trim();
    const cleanMessage = (body.message || '').trim();
    if (!cleanSubject || cleanMessage.length < 10) {
      throw new BadRequestException('Vui lòng nhập tiêu đề và mô tả chi tiết tối thiểu 10 ký tự.');
    }

    const ticket = await this.prisma.supportTicket.create({
      data: {
        userId,
        subject: cleanSubject,
        message: cleanMessage,
        category: body.category || 'GENERAL',
      },
    });

    this.realtimeGateway?.notifyAdmin('tickets:updated', { ticketId: ticket.id, userId });

    return {
      success: true,
      ticketId: ticket.id.slice(0, 8).toUpperCase(),
      ticket,
      message: 'Yêu cầu hỗ trợ của bạn đã được lưu vào hệ thống. Bộ phận CSKH sẽ phản hồi sớm.',
    };
  }

  async deleteAccount(userId: string) {
    const [activeJob, activeAssignment, wallet] = await Promise.all([
      this.prisma.job.findFirst({
        where: { requesterId: userId, status: { in: [JobStatus.FINDING_WORKERS, JobStatus.ONDUTY] } },
      }),
      this.prisma.jobAssignment.findFirst({
        where: { workerId: userId, status: { in: ['ASSIGNED', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'] } },
      }),
      this.prisma.userWallet.findUnique({ where: { userId } }),
    ]);

    if (activeJob || activeAssignment) {
      throw new BadRequestException('Bạn đang có đơn hàng chưa hoàn tất. Vui lòng hoàn thành hoặc hủy đơn trước khi xóa tài khoản.');
    }
    if (wallet && Number(wallet.debtBalance) > 0) {
      throw new BadRequestException('Vui lòng tất toán hết công nợ hoa hồng trước khi xóa tài khoản.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.workerProfile.updateMany({
        where: { userId },
        data: { isOnline: false },
      });
      await tx.user.update({
        where: { id: userId },
        data: { status: UserStatus.BANNED },
      });
    });

    return { success: true, message: 'Tài khoản đã được vô hiệu hóa.' };
  }
}
