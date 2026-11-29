import {
  Injectable,
  NotFoundException,
  BadRequestException,
  OnModuleInit,
  OnModuleDestroy,
  Optional,
  Inject,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AssignmentStatus, DebtStatus, JobStatus, UserStatus } from '@prisma/client';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';

@Injectable()
export class WalletService implements OnModuleInit, OnModuleDestroy {
  private midnightTimer: NodeJS.Timeout | null = null;
  private watchdogTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() @Inject(RealtimeGateway) private readonly realtimeGateway?: RealtimeGateway,
  ) {}

  onModuleInit() {
    this.scheduleNextMidnightSettlement();

    // Watchdog kiểm tra định kỳ mỗi 15 phút nếu có thợ còn số dư từ hôm qua chưa được rút
    this.watchdogTimer = setInterval(() => {
      this.checkAndRunIfNewDay().catch((e) =>
        console.warn('[AutoSettlement Watchdog Error]:', e?.message),
      );
    }, 15 * 60 * 1000);

    // Kiểm tra ngay sau khi khởi động máy chủ 5 giây
    setTimeout(() => {
      this.checkAndRunIfNewDay().catch((e) =>
        console.warn('[AutoSettlement Startup Check Error]:', e?.message),
      );
    }, 5000);
  }

  onModuleDestroy() {
    if (this.midnightTimer) clearTimeout(this.midnightTimer);
    if (this.watchdogTimer) clearInterval(this.watchdogTimer);
  }

  // Lên lịch tự động quyết toán vào đúng 00:00:05 mỗi đêm
  private scheduleNextMidnightSettlement() {
    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      5,
      0,
    );
    const msUntilMidnight = nextMidnight.getTime() - now.getTime();

    this.midnightTimer = setTimeout(async () => {
      console.log('⏰ [JobFlash AutoSettlement] Đang kích hoạt tự động quyết toán rút tiền qua ngày mới...');
      try {
        const res = await this.processDailyAutoSettlement();
        console.log(`✅ [JobFlash AutoSettlement] Quyết toán thành công cho ${res.settledCount} thợ.`);
      } catch (err: any) {
        console.error('[JobFlash AutoSettlement] Lỗi khi tự động quyết toán:', err?.message);
      }
      this.scheduleNextMidnightSettlement();
    }, msUntilMidnight);

    console.log(
      `⏱️ [AutoSettlement] Đã lên lịch tự động quyết toán ví tiếp theo vào 00:00:05 (còn ${(msUntilMidnight / 3600000).toFixed(2)} giờ)`,
    );
  }

  // Kiểm tra nếu có thợ còn số dư thu nhập từ ngày hôm trước chưa rút thì thực hiện tự động quyết toán
  private async checkAndRunIfNewDay() {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const pendingWorkers = await this.prisma.userWallet.findMany({
      where: {
        earningsBalance: { gt: 0 },
        user: {
          OR: [
            { role: 'WORKER' },
            { role: 'BOTH' },
            { activeRole: 'worker' },
          ],
        },
      },
      select: {
        userId: true,
        updatedAt: true,
        lastAutoSettledAt: true,
      },
    });

    // Những thợ có số dư mà lần cập nhật gần nhất hoặc lần quyết toán gần nhất trước ngày hôm nay
    const needsSettlement = pendingWorkers.filter((w) => {
      const lastCheck = w.lastAutoSettledAt ? new Date(w.lastAutoSettledAt) : new Date(w.updatedAt);
      return lastCheck < startOfToday;
    });

    if (needsSettlement.length > 0) {
      console.log(
        `🔍 [AutoSettlement] Phát hiện ${needsSettlement.length} thợ chưa rút tiền qua ngày mới. Đang tự động xử lý...`,
      );
      await this.processDailyAutoSettlement();
    }
  }

  // Lấy thông tin ví, tổng thu nhập / chi tiêu & trạng thái công nợ 10%
  async getWalletInfo(userId: string) {
    const [wallet, debtLogs, completedAssignments, completedRequesterJobs, transactions] =
      await Promise.all([
        this.prisma.userWallet.findUnique({
          where: { userId },
          include: {
            user: {
              select: {
                id: true,
                phone: true,
                fullName: true,
                status: true,
                role: true,
                activeRole: true,
                workerProfile: {
                  select: {
                    bankName: true,
                    bankAccountNumber: true,
                    bankAccountHolder: true,
                  },
                },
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
          include: { job: { select: { wagePerWorker: true, paymentMethod: true } } },
        }),
        this.prisma.job.findMany({
          where: { requesterId: userId, status: JobStatus.COMPLETED },
          select: { totalWage: true },
        }),
        this.prisma.walletTransaction.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
      ]);

    if (!wallet) {
      throw new NotFoundException('Không tìm thấy ví của người dùng.');
    }

    const isCashAssignment = (a: any) => {
      const pm = (a.job?.paymentMethod || 'CASH').toUpperCase();
      return pm === 'CASH' || pm === 'TIEN_MAT' || pm === 'DIRECT';
    };

    // Tổng doanh thu cộng dồn từ tất cả các đơn hoàn thành (cả tiền mặt & online)
    const totalEarnings = completedAssignments.reduce(
      (sum, a) => sum + Number(a.job?.wagePerWorker || 0),
      0,
    );
    const totalCommission = Math.round(totalEarnings * 0.1);
    const netEarnings = Math.max(0, totalEarnings - totalCommission);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayCompleted = completedAssignments.filter(
      (a) => a.completedAt && new Date(a.completedAt) >= startOfToday,
    );
    // Tổng doanh thu trong ngày ở phía thợ (cộng dồn cả đơn tiền mặt & online)
    const todayEarnings = todayCompleted.reduce(
      (sum, a) => sum + Number(a.job?.wagePerWorker || 0),
      0,
    );
    const todayCommission = Math.round(todayEarnings * 0.1);
    const todayCashAssignments = todayCompleted.filter(isCashAssignment);
    const todayCashEarnings = todayCashAssignments.reduce(
      (sum, a) => sum + Number(a.job?.wagePerWorker || 0),
      0,
    );
    const todayOnlineEarnings = todayEarnings - todayCashEarnings;

    const totalSpent = completedRequesterJobs.reduce((sum, j) => sum + Number(j.totalWage || 0), 0);

    const isLocked = wallet.user.status === UserStatus.DEBT_LOCKED;
    const debt = Number(wallet.debtBalance);
    const limit = Number(wallet.debtLimit);

    const earningsBal = Number(wallet.earningsBalance || 0);
    const unwithdrawnGross =
      earningsBal > 0
        ? earningsBal >= netEarnings
          ? totalEarnings
          : Math.round(earningsBal / 0.9)
        : 0;
    const unwithdrawnCommission =
      earningsBal > 0
        ? earningsBal >= netEarnings
          ? totalCommission
          : unwithdrawnGross - earningsBal
        : 0;

    // Phí dịch vụ 10% đơn tiền mặt cần nộp (chính là nợ phí hiện tại)
    const cashCommissionDebt = debt;

    // Số tiền thực tế được rút về ví sau khi khấu trừ 10% phí dịch vụ tiền mặt
    const actualWithdrawable = Math.max(0, earningsBal - cashCommissionDebt);

    return {
      depositBalance: Number(wallet.depositBalance),
      earningsBalance: earningsBal,
      cashCommissionDebt,
      actualWithdrawable,
      unwithdrawnGross,
      unwithdrawnCommission,
      debtBalance: debt,
      debtLimit: limit,
      debtDueDate: wallet.debtDueDate,
      lastAutoSettledAt: wallet.lastAutoSettledAt,
      userStatus: wallet.user.status,
      isDebtLocked: false,
      mustPayAmount: debt > 0 ? debt : 0,
      totalEarnings,
      totalCommission,
      netEarnings,
      completedJobsCount: completedAssignments.length,
      todayEarnings,
      todayJobsCount: todayCompleted.length,
      todayCommission,
      todayCashEarnings,
      todayOnlineEarnings,
      totalSpent,
      requesterCompletedCount: completedRequesterJobs.length,
      debtLogs,
      transactions,
      user: wallet.user,
      vietQrData: {
        bankName: process.env.BANK_NAME || 'MBBank',
        accountNo: process.env.BANK_ACCOUNT_NO || '0912345678',
        accountHolder: process.env.BANK_ACCOUNT_HOLDER || 'CONG TY JOBFLASH VIET NAM',
        amount: debt,
        content: `JOBFLASH ${wallet.user.phone}`,
      },
    };
  }

  // Tự động quyết toán cuối ngày / qua ngày mới cho thợ:
  // Nếu thợ quên rút tiền trong ngày thì qua ngày mới hệ thống tự động trừ phí và rút thẳng về ví luôn
  async processDailyAutoSettlement(specificWorkerId?: string) {
    const whereClause: any = {
      earningsBalance: { gt: 0 },
    };
    if (specificWorkerId) {
      whereClause.userId = specificWorkerId;
    }

    const wallets = await this.prisma.userWallet.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            role: true,
            activeRole: true,
            status: true,
            workerProfile: {
              select: {
                bankName: true,
                bankAccountNumber: true,
                bankAccountHolder: true,
              },
            },
          },
        },
      },
    });

    const results = [];

    for (const wallet of wallets) {
      const isWorker =
        wallet.user.role === 'WORKER' ||
        wallet.user.role === 'BOTH' ||
        wallet.user.activeRole === 'worker';

      // Chỉ áp dụng tự động quyết toán cho Thợ (người lao động có thu nhập)
      if (!isWorker) continue;

      const currentEarnings = Number(wallet.earningsBalance || 0);
      if (currentEarnings <= 0) continue;

      const currentDeposit = Number(wallet.depositBalance || 0);
      const currentDebt = Number(wallet.debtBalance || 0);
      const debtToDeduct = Math.min(currentEarnings, currentDebt);
      const netPayout = currentEarnings - debtToDeduct;
      const newDebt = Math.max(0, currentDebt - debtToDeduct);
      const newDeposit = currentDeposit + netPayout;

      const destination = 'Ví JobFlash';

      const txRecord = await this.prisma.$transaction(async (tx) => {
        // Cập nhật số dư thu nhập về 0, chuyển tiền thẳng vào Ví JobFlash và cập nhật nợ
        await tx.userWallet.update({
          where: { userId: wallet.userId },
          data: {
            earningsBalance: 0,
            depositBalance: newDeposit,
            debtBalance: newDebt,
            debtDueDate: newDebt === 0 ? null : wallet.debtDueDate,
            lastAutoSettledAt: new Date(),
          },
        });

        // Nếu đã tất toán hết nợ, chuyển các log nợ UNPAID thành PAID
        if (debtToDeduct > 0 && newDebt === 0) {
          await tx.debtLog.updateMany({
            where: { userId: wallet.userId, status: DebtStatus.UNPAID },
            data: { status: DebtStatus.PAID },
          });
        }

        // Mở khóa app nếu nợ đã giảm về dưới hạn mức
        let appUnlocked = false;
        if (wallet.user.status === UserStatus.DEBT_LOCKED && newDebt <= Number(wallet.debtLimit)) {
          await tx.user.update({
            where: { id: wallet.userId },
            data: { status: UserStatus.ACTIVE },
          });
          appUnlocked = true;
        }

        // Tạo bản ghi lịch sử giao dịch tự động quyết toán
        const record = await tx.walletTransaction.create({
          data: {
            userId: wallet.userId,
            type: 'AUTO_SETTLEMENT',
            amount: currentEarnings,
            feeDeducted: debtToDeduct,
            netAmount: netPayout,
            destination,
            status: 'COMPLETED',
            description:
              debtToDeduct > 0
                ? `Quyết toán tự động qua ngày: Rút ${currentEarnings.toLocaleString('vi-VN')} đ (khấu trừ ${debtToDeduct.toLocaleString('vi-VN')} đ phí hoa hồng, chuyển thẳng ${netPayout.toLocaleString('vi-VN')} đ vào ${destination}).`
                : `Quyết toán tự động qua ngày: Chuyển thẳng ${netPayout.toLocaleString('vi-VN')} đ vào ${destination}.`,
          },
        });

        return { record, appUnlocked };
      });

      // Báo Realtime cho thợ
      try {
        if (this.realtimeGateway) {
          this.realtimeGateway.notifyWalletUpdate(wallet.userId, {
            type: 'AUTO_SETTLEMENT',
            amount: currentEarnings,
            feeDeducted: debtToDeduct,
            netPayout,
            destination,
            remainingDebt: newDebt,
            message: txRecord.record.description,
            createdAt: txRecord.record.createdAt,
          });
        }
      } catch (err) {
        console.warn('[AutoSettlement] Realtime notify error:', err);
      }

      results.push({
        userId: wallet.userId,
        workerName: wallet.user.fullName,
        phone: wallet.user.phone,
        totalWithdrawn: currentEarnings,
        feeDeducted: debtToDeduct,
        netPayout,
        destination,
        remainingDebt: newDebt,
        appUnlocked: txRecord.appUnlocked,
        settledAt: txRecord.record.createdAt,
      });
    }

    return {
      success: true,
      message: `Đã hoàn tất tự động quyết toán cho ${results.length} thợ còn số dư trong ngày.`,
      settledCount: results.length,
      settlements: results,
      timestamp: new Date(),
    };
  }

  // Lấy lịch sử giao dịch nạp / rút / tự động quyết toán của người dùng
  async getWalletTransactions(userId: string, limit = 30) {
    return this.prisma.walletTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  // Lấy lịch sử các đợt quyết toán tự động trên toàn hệ thống
  async getAutoSettlementHistory(limit = 50) {
    return this.prisma.walletTransaction.findMany({
      where: { type: 'AUTO_SETTLEMENT' },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
          },
        },
      },
    });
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

      await this.prisma.walletTransaction.create({
        data: {
          userId: user.id,
          type: 'DEPOSIT',
          amount: paidAmount,
          feeDeducted: 0,
          netAmount: paidAmount,
          destination: 'Chuyển khoản VietQR',
          status: 'COMPLETED',
          description: `Nạp tự động qua chuyển khoản VietQR: ${paidAmount.toLocaleString('vi-VN')} đ.`,
        },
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

  // Rút tiền từ thù lao ca làm việc hoặc số dư Ví JobFlash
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
        include: { user: { select: { status: true, role: true, activeRole: true } } },
      });

      if (!wallet) {
        throw new NotFoundException('Không tìm thấy ví của người dùng.');
      }

      const MIN_WORKER_WALLET_BALANCE = 50000;
      const isWorkerAccount = wallet.user?.role === 'WORKER' || wallet.user?.activeRole === 'worker';
      const currentEarnings = Number(wallet.earningsBalance || 0);
      const currentDeposit = Number(wallet.depositBalance || 0);
      const currentDebt = Number(wallet.debtBalance || 0);

      const isTransferToJobFlashWallet =
        !methodTitle ||
        methodTitle.toUpperCase().includes('JOBFLASH') ||
        methodTitle.toUpperCase().includes('VÍ JOBFLASH') ||
        methodTitle.toUpperCase().includes('MẶC ĐỊNH') ||
        methodTitle.toUpperCase().includes('DEFAULT');

      // Số tiền tối đa có thể rút từ thù lao sau khi đã trừ nợ phí tiền mặt
      const maxNetFromEarnings = Math.max(0, currentEarnings - currentDebt);
      // Thợ không được phép rút làm số dư Ví JobFlash xuống dưới 50.000 đ
      const maxWithdrawableFromDeposit = isWorkerAccount
        ? Math.max(0, currentDeposit - MIN_WORKER_WALLET_BALANCE)
        : currentDeposit;

      if (isTransferToJobFlashWallet && maxNetFromEarnings < amount) {
        throw new BadRequestException(
          'Không đủ thù lao ca làm việc khả dụng để chuyển về Ví JobFlash.',
        );
      }

      const totalAvailable = isTransferToJobFlashWallet
        ? maxNetFromEarnings
        : maxWithdrawableFromDeposit + maxNetFromEarnings;

      if (totalAvailable < amount) {
        if (isWorkerAccount && !isTransferToJobFlashWallet && currentDeposit + maxNetFromEarnings >= amount) {
          throw new BadRequestException(
            `Số dư Ví JobFlash phải duy trì tối thiểu ${MIN_WORKER_WALLET_BALANCE.toLocaleString('vi-VN')} đ để nhận đơn. Bạn chỉ có thể rút tối đa ${totalAvailable.toLocaleString('vi-VN')} đ.`,
          );
        }
        throw new BadRequestException(
          currentDebt > 0
            ? `Số tiền rút vượt quá số dư khả dụng sau khi khấu trừ ${currentDebt.toLocaleString('vi-VN')} đ phí dịch vụ tiền mặt.`
            : 'Số tiền rút vượt quá số dư khả dụng.',
        );
      }

      let newEarnings = currentEarnings;
      let newDeposit = currentDeposit;
      let newDebt = currentDebt;
      let debtDeducted = 0;

      if (currentEarnings > 0) {
        // Tự động khấu trừ nợ phí tiền mặt trước nếu có
        if (currentDebt > 0) {
          debtDeducted = Math.min(currentDebt, currentEarnings - amount);
          if (currentEarnings >= amount + currentDebt) {
            debtDeducted = currentDebt;
          }
          newDebt = Math.max(0, currentDebt - debtDeducted);
        }

        const totalDeductFromEarnings = amount + debtDeducted;
        const fromEarnings = Math.min(totalDeductFromEarnings, currentEarnings);
        newEarnings = currentEarnings - fromEarnings;

        const remainder = totalDeductFromEarnings - fromEarnings;

        if (isTransferToJobFlashWallet) {
          // Rút về Ví JobFlash: Tiền thực nhận chuyển thẳng vào số dư Ví JobFlash
          newDeposit = currentDeposit + amount;
        } else if (remainder > 0) {
          newDeposit = Math.max(0, currentDeposit - remainder);
        }
      } else {
        // Rút từ số dư Ví JobFlash (depositBalance)
        if (currentDebt > 0) {
          debtDeducted = Math.min(amount, currentDebt);
          newDebt = Math.max(0, currentDebt - debtDeducted);
        }
        newDeposit = Math.max(0, currentDeposit - amount);
      }

      await tx.userWallet.update({
        where: { userId },
        data: {
          earningsBalance: newEarnings,
          depositBalance: newDeposit,
          debtBalance: newDebt,
          debtDueDate: newDebt === 0 ? null : wallet.debtDueDate,
          lastAutoSettledAt: new Date(),
        },
      });

      // Nếu đã khấu trừ hết nợ, chuyển tất cả log nợ UNPAID sang PAID
      if (debtDeducted > 0 && newDebt === 0) {
        await tx.debtLog.updateMany({
          where: { userId, status: DebtStatus.UNPAID },
          data: { status: DebtStatus.PAID },
        });
      }

      const destText = isTransferToJobFlashWallet ? 'Ví JobFlash' : methodTitle;
      const desc = isTransferToJobFlashWallet
        ? (debtDeducted > 0
            ? `Rút tiền thù lao về Ví JobFlash: +${amount.toLocaleString('vi-VN')} đ (đã khấu trừ ${debtDeducted.toLocaleString('vi-VN')} đ phí dịch vụ tiền mặt).`
            : `Rút tiền thù lao ca làm việc về Ví JobFlash: +${amount.toLocaleString('vi-VN')} đ.`)
        : (debtDeducted > 0
            ? `Rút tiền về ${destText}: -${amount.toLocaleString('vi-VN')} đ (đã khấu trừ ${debtDeducted.toLocaleString('vi-VN')} đ phí dịch vụ tiền mặt).`
            : `Rút tiền về ${destText}: -${amount.toLocaleString('vi-VN')} đ.`);

      // Ghi nhận giao dịch rút tiền
      await tx.walletTransaction.create({
        data: {
          userId,
          type: 'WITHDRAW',
          amount: amount + debtDeducted,
          feeDeducted: debtDeducted,
          netAmount: amount,
          destination: destText,
          status: 'COMPLETED',
          description: desc,
        },
      });

      return {
        success: true,
        message: isTransferToJobFlashWallet
          ? (debtDeducted > 0
              ? `Đã khấu trừ ${debtDeducted.toLocaleString('vi-VN')} đ phí tiền mặt và chuyển ${amount.toLocaleString('vi-VN')} đ vào Ví JobFlash!`
              : `Đã rút thành công ${amount.toLocaleString('vi-VN')} đ về Ví JobFlash!`)
          : (debtDeducted > 0
              ? `Đã khấu trừ ${debtDeducted.toLocaleString('vi-VN')} đ phí tiền mặt và chuyển ${amount.toLocaleString('vi-VN')} đ về ${destText}!`
              : `Lệnh rút ${amount.toLocaleString('vi-VN')} đ về ${destText} đã được xử lý thành công.`),
        withdrawnAmount: amount,
        debtDeducted,
        netPayout: amount,
        remainingBalance: newEarnings,
        remainingDebt: newDebt,
        walletBalance: newDeposit,
        destination: destText,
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

    await this.prisma.walletTransaction.create({
      data: {
        userId,
        type: 'DEPOSIT',
        amount,
        feeDeducted: 0,
        netAmount: amount,
        destination: methodTitle,
        status: 'COMPLETED',
        description: `Nạp tiền vào ví JobFlash: ${amount.toLocaleString('vi-VN')} đ qua ${methodTitle}.`,
      },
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
