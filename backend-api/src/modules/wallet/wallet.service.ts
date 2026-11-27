import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AssignmentStatus, DebtStatus, JobStatus, UserStatus } from '@prisma/client';

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  // Lấy thông tin ví, tổng thu nhập / chi tiêu & trạng thái công nợ 10%
  async getWalletInfo(userId: string) {
    const [wallet, debtLogs, completedAssignments, completedRequesterJobs] = await Promise.all([
      this.prisma.userWallet.findUnique({
        where: { userId },
        include: {
          user: {
            select: {
              id: true,
              phone: true,
              fullName: true,
              status: true,
            },
          },
        },
      }),
      this.prisma.debtLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: {
          job: {
            select: { id: true, title: true, category: true, address: true, totalWage: true },
          },
        },
      }),
      this.prisma.jobAssignment.findMany({
        where: { workerId: userId, status: AssignmentStatus.COMPLETED },
        include: { job: { select: { wagePerWorker: true } } },
      }),
      this.prisma.job.findMany({
        where: { requesterId: userId, status: JobStatus.COMPLETED },
        select: { totalWage: true },
      }),
    ]);

    if (!wallet) {
      throw new NotFoundException('Không tìm thấy ví của người dùng.');
    }

    const totalEarnings = completedAssignments.reduce(
      (sum, a) => sum + Number(a.job?.wagePerWorker || 0),
      0,
    );
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayCompleted = completedAssignments.filter(
      (a) => a.completedAt && new Date(a.completedAt) >= startOfToday,
    );
    const todayEarnings = todayCompleted.reduce(
      (sum, a) => sum + Number(a.job?.wagePerWorker || 0),
      0,
    );
    const todayCommission = Math.round(todayEarnings * 0.1);
    const totalSpent = completedRequesterJobs.reduce((sum, j) => sum + Number(j.totalWage || 0), 0);

    const isLocked = wallet.user.status === UserStatus.DEBT_LOCKED;
    const debt = Number(wallet.debtBalance);
    const limit = Number(wallet.debtLimit);

    return {
      depositBalance: Number(wallet.depositBalance),
      debtBalance: debt,
      debtLimit: limit,
      debtDueDate: wallet.debtDueDate,
      userStatus: wallet.user.status,
      isDebtLocked: isLocked,
      mustPayAmount: debt > 0 ? debt : 0,
      totalEarnings,
      completedJobsCount: completedAssignments.length,
      todayEarnings,
      todayJobsCount: todayCompleted.length,
      todayCommission,
      totalSpent,
      requesterCompletedCount: completedRequesterJobs.length,
      debtLogs,
      vietQrData: {
        bankName: process.env.BANK_NAME || 'MBBank',
        accountNo: process.env.BANK_ACCOUNT_NO || '0912345678',
        accountHolder: process.env.BANK_ACCOUNT_HOLDER || 'CONG TY JOBFLASH VIET NAM',
        amount: debt,
        content: `JOBFLASH ${wallet.user.phone}`,
      },
    };
  }

  // Xử lý Webhook thanh toán tự động (Nạp ví JOBFLASH NAP <SĐT> hoặc Nộp nợ hoa hồng 10%)
  async handlePaymentWebhook(phone: string, paidAmount: number, content?: string, secret?: string) {
    const expectedSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (expectedSecret && secret !== expectedSecret) {
      throw new BadRequestException('Chữ ký Webhook không hợp lệ.');
    }
    if (!paidAmount || paidAmount <= 0) {
      throw new BadRequestException('Số tiền thanh toán không hợp lệ.');
    }

    const cleanPhone = (phone || '').replace(/\s+/g, '');
    const user = await this.prisma.user.findUnique({
      where: { phone: cleanPhone },
      include: { wallet: true },
    });

    if (!user || !user.wallet) {
      throw new NotFoundException('Không tìm thấy thông tin tài khoản để đối soát.');
    }

    const upperContent = (content || '').toUpperCase();
    if (upperContent.includes('NAP')) {
      const updated = await this.prisma.userWallet.update({
        where: { userId: user.id },
        data: { depositBalance: { increment: paidAmount } },
      });
      return {
        success: true,
        type: 'DEPOSIT',
        message: `Đã nạp tự động ${paidAmount.toLocaleString('vi-VN')} đ vào Ví JobFlash.`,
        depositBalance: Number(updated.depositBalance),
      };
    }

    const currentDebt = Number(user.wallet.debtBalance);
    const newDebt = Math.max(0, currentDebt - paidAmount);
    const debtLimit = Number(user.wallet.debtLimit);

    return this.prisma.$transaction(async (tx) => {
      await tx.userWallet.update({
        where: { userId: user.id },
        data: {
          debtBalance: newDebt,
          debtDueDate: newDebt === 0 ? null : user.wallet?.debtDueDate,
        },
      });

      if (newDebt === 0) {
        await tx.debtLog.updateMany({
          where: { userId: user.id, status: DebtStatus.UNPAID },
          data: { status: DebtStatus.PAID },
        });
      }

      let unlocked = false;
      if (newDebt <= debtLimit && user.status === UserStatus.DEBT_LOCKED) {
        await tx.user.update({
          where: { id: user.id },
          data: { status: UserStatus.ACTIVE },
        });
        unlocked = true;
      }

      return {
        success: true,
        type: 'DEBT_SETTLEMENT',
        message: `Đã nộp thành công ${paidAmount.toLocaleString('vi-VN')} đ hoa hồng.`,
        remainingDebt: newDebt,
        appUnlocked: unlocked,
      };
    });
  }

  // Rút tiền từ ví JobFlash về tài khoản/ví liên kết (chỉ rút từ số dư đơn Online, tự trừ phí dịch vụ còn nợ)
  async withdraw(userId: string, amount: number, methodTitle: string, pin: string) {
    if (!amount || amount < 10000) {
      throw new BadRequestException('Số tiền rút tối thiểu là 10.000 đ.');
    }
    if (!pin || pin.length !== 6) {
      throw new BadRequestException('Mã PIN ví phải gồm đúng 6 chữ số.');
    }

    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.userWallet.findUnique({
        where: { userId },
        include: { user: { select: { status: true } } },
      });

      if (!wallet) {
        throw new NotFoundException('Không tìm thấy ví của người dùng.');
      }

      const currentDeposit = Number(wallet.depositBalance);
      if (currentDeposit < amount) {
        throw new BadRequestException(
          'Số tiền rút vượt quá số dư ví khả dụng (chỉ tiền từ các đơn thanh toán Online mới có thể rút).',
        );
      }

      const currentDebt = Number(wallet.debtBalance || 0);
      const debtToDeduct = Math.min(amount, currentDebt);
      const netPayout = amount - debtToDeduct;
      const newDeposit = Math.max(0, currentDeposit - amount);
      const newDebt = Math.max(0, currentDebt - debtToDeduct);

      await tx.userWallet.update({
        where: { userId },
        data: {
          depositBalance: newDeposit,
          debtBalance: newDebt,
          debtDueDate: newDebt === 0 ? null : wallet.debtDueDate,
        },
      });

      if (debtToDeduct > 0 && newDebt === 0) {
        await tx.debtLog.updateMany({
          where: { userId, status: DebtStatus.UNPAID },
          data: { status: DebtStatus.PAID },
        });
      }

      if (wallet.user?.status === UserStatus.DEBT_LOCKED && newDebt <= Number(wallet.debtLimit)) {
        await tx.user.update({
          where: { id: userId },
          data: { status: UserStatus.ACTIVE },
        });
      }

      return {
        success: true,
        message:
          debtToDeduct > 0
            ? `Đã rút ${amount.toLocaleString('vi-VN')} đ (trừ ${debtToDeduct.toLocaleString('vi-VN')} đ phí dịch vụ, thực nhận ${netPayout.toLocaleString('vi-VN')} đ).`
            : `Lệnh rút ${amount.toLocaleString('vi-VN')} đ đã được xử lý thành công.`,
        withdrawnAmount: amount,
        debtDeducted: debtToDeduct,
        netPayout,
        remainingBalance: newDeposit,
        remainingDebt: newDebt,
        methodTitle,
        transactionId: `WD${Date.now()}`,
      };
    });
  }

  // Nạp tiền vào ví JobFlash
  async deposit(userId: string, amount: number, methodTitle = 'Chuyển khoản ngân hàng') {
    if (!amount || amount < 10000) {
      throw new BadRequestException('Số tiền nạp tối thiểu là 10.000 đ.');
    }

    const wallet = await this.prisma.userWallet.upsert({
      where: { userId },
      create: { userId, depositBalance: amount },
      update: { depositBalance: { increment: amount } },
    });

    return {
      success: true,
      message: `Đã nạp thành công ${amount.toLocaleString('vi-VN')} đ vào ví JobFlash.`,
      depositBalance: Number(wallet.depositBalance),
      methodTitle,
      transactionId: `DP${Date.now()}`,
    };
  }
}
