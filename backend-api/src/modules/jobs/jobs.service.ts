import { Injectable, BadRequestException, NotFoundException, ForbiddenException, ConflictException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateJobDto } from './dto/create-job.dto.js';
import { JobStatus, AssignmentStatus, UserStatus } from '@prisma/client';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';

// Nhóm công việc phổ thông không đòi hỏi bằng lái hay chứng chỉ chuyên môn
const GENERAL_NO_SKILL_CATEGORIES = ['ve-sinh-don-dep', 'viec-nang', 'phuc-vu', 'khac'];
// Ngưỡng số thợ online để điều chỉnh tần suất hiện việc ngoài chuyên môn
const LOW_ONLINE_WORKERS_THRESHOLD = 5;

function calcDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  private isTransientDbError(err: any): boolean {
    const code = err?.code;
    if (code === 'P1001' || code === 'P1017' || code === 'P2024' || code === 'P2028' || code === 'P2034') {
      return true;
    }
    const msg = String(err?.message || '').toLowerCase();
    return (
      msg.includes('server has closed the connection') ||
      msg.includes('connection terminated') ||
      msg.includes('unable to start a transaction') ||
      msg.includes('transaction already closed') ||
      msg.includes('deadlock detected')
    );
  }

  private async runWithDbRetry<T>(operationName: string, fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
    let lastError: any;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (err: any) {
        lastError = err;
        if (attempt < maxAttempts && this.isTransientDbError(err)) {
          this.logger.warn(
            `[DB Retry ${attempt}/${maxAttempts}] ${operationName} gặp lỗi kết nối/transaction tạm thời (${err?.code || err?.message}), đang thử lại...`,
          );
          await new Promise((r) => setTimeout(r, 200 * attempt));
          continue;
        }
        if (!err?.status) {
          this.logger.error(`[${operationName}] Lỗi không mong muốn: ${err?.message}`, err?.stack);
        }
        throw err;
      }
    }
    throw lastError;
  }

  // 1. Tạo công việc mới (Dành cho Người Thuê) & Phát sóng tới thợ gần nhất
  async createJob(requesterId: string, dto: CreateJobDto) {
    const existingActiveJob = await this.prisma.job.findFirst({
      where: {
        requesterId,
        status: { in: [JobStatus.FINDING_WORKERS, JobStatus.ONDUTY] },
      },
      select: { id: true, status: true },
    });
    if (existingActiveJob) {
      throw new BadRequestException(
        'Bạn đang có một đơn hàng chưa hoàn tất. Vui lòng hoàn thành hoặc hủy đơn hiện tại trước khi đặt đơn mới.',
      );
    }

    const totalWage = dto.workersNeeded * dto.wagePerWorker;
    const discountAmount = Number(dto.discountAmount || 0);
    const customerPayAmount =
      dto.customerPaid !== undefined
        ? Number(dto.customerPaid)
        : Math.max(0, totalWage - discountAmount);
    const rawPm = (dto.paymentMethod || 'CASH').toUpperCase();
    const isJobFlashWallet = rawPm === 'WALLET' || rawPm.includes('JOBFLASH');

    // Ghép thông tin voucher vào description để lưu vết đầy đủ & hiển thị hóa đơn rõ ràng
    let finalDescription = dto.description || '';
    if (discountAmount > 0) {
      const voucherLabel = dto.voucherCode ? `Mã ${dto.voucherCode}` : 'Mã giảm giá';
      finalDescription += `\n[Khuyến mãi]: ${voucherLabel} (-${discountAmount}đ do JobFlash tài trợ) | [Giá gốc]: ${totalWage}đ | [Khách thanh toán]: ${customerPayAmount}đ`;
    }

    const job = await this.prisma.$transaction(async (tx) => {
      if (isJobFlashWallet) {
        const reqWallet = await tx.userWallet.findUnique({ where: { userId: requesterId } });
        const avail = Number(reqWallet?.depositBalance || 0);
        if (avail < customerPayAmount) {
          throw new BadRequestException(
            `Số dư Ví JobFlash (${avail.toLocaleString('vi-VN')}đ) không đủ để tạm giữ ${customerPayAmount.toLocaleString('vi-VN')}đ. Vui lòng nạp thêm hoặc chọn Tiền mặt.`,
          );
        }
        await tx.userWallet.update({
          where: { userId: requesterId },
          data: { depositBalance: { decrement: customerPayAmount } },
        });
      }

      return tx.job.create({
        data: {
          requesterId,
          title: dto.title,
          category: dto.category,
          description: finalDescription,
          paymentMethod: dto.paymentMethod || 'CASH',
          workersNeeded: dto.workersNeeded,
          wageType: dto.wageType,
          wagePerWorker: dto.wagePerWorker,
          totalWage: totalWage,
          latitude: dto.latitude,
          longitude: dto.longitude,
          address: dto.address,
          status: JobStatus.FINDING_WORKERS,
        },
        include: {
          requester: {
            select: { id: true, fullName: true, phone: true, avatarUrl: true },
          },
        },
      });
    });

    // Bắn thông báo realtime tới Web Admin để lưu và hiển thị hóa đơn mới tức thì
    try {
      const dateStr = job.createdAt.toISOString().slice(0, 10);
      const hours = job.createdAt.getHours().toString().padStart(2, '0');
      const mins = job.createdAt.getMinutes().toString().padStart(2, '0');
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
      this.realtimeGateway.notifyOrderCreated({
        id: `#JF-${job.id.replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase()}`,
        rawId: job.id,
        title: job.title,
        category: categoryDisplayName[job.category] || job.category,
        customerId: job.requesterId,
        customerName: job.requester?.fullName || 'Khách hàng',
        customerPhone: job.requester?.phone || '',
        customerAvatar: job.requester?.avatarUrl || '',
        workersNeeded: job.workersNeeded,
        workersAccepted: 0,
        address: job.address,
        scheduledTime: `${hours}:${mins}, ${dateStr.split('-').reverse().join('/')}`,
        dateStr,
        totalWage: Number(job.totalWage),
        wagePerWorker: Number(job.wagePerWorker),
        originalPrice: Number(job.totalWage),
        discountAmount: discountAmount,
        voucherCode: dto.voucherCode || '',
        customerPaid: customerPayAmount,
        paymentMethod: (() => {
          const raw = String(job.paymentMethod || '').toUpperCase().trim();
          if (raw === 'CASH' || raw === 'TIỀN MẶT' || raw === 'TIEN_MAT') return 'TIỀN MẶT';
          if (raw === 'WALLET' || raw.includes('JOBFLASH')) return 'VÍ JOBFLASH';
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
          return raw || 'TIỀN MẶT';
        })(),
        status: JobStatus.FINDING_WORKERS,
        createdAt: job.createdAt.toISOString(),
      });
      this.realtimeGateway.notifyOrdersUpdated();
    } catch (err) {
      console.warn('[JobsService] Lỗi thông báo realtime hóa đơn mới tới Admin:', err);
    }

    // Tìm các thợ đang Online phù hợp: bắt đầu từ 5km, nếu chưa có thợ tự động mở rộng ra xa dần (5 -> 10 -> 20 -> 35 -> 60 km)
    let eligibleWorkers: any[] = [];
    let matchedRadiusKm = 5;
    try {
      const radiusStepsKm = [5, 10, 20, 35, 60];
      for (const rKm of radiusStepsKm) {
        matchedRadiusKm = rKm;
        const nearestWorkers = await this.findNearestWorkers(dto.latitude, dto.longitude, rKm, dto.category);
        const preferredOnlineCount = nearestWorkers.filter(
          (nw) =>
            nw.id !== requesterId &&
            Array.isArray(nw.preferredCategories) &&
            nw.preferredCategories.includes(dto.category),
        ).length;

        eligibleWorkers = nearestWorkers.filter((w) => {
          if (w.id === requesterId) return false;
          const cats: string[] = Array.isArray(w.preferredCategories) ? w.preferredCategories : [];
          if (cats.includes(dto.category)) return true;
          // Nếu là việc phổ thông và ít thợ đúng nghề đang online -> mở rộng cho thợ khác
          if (GENERAL_NO_SKILL_CATEGORIES.includes(dto.category)) {
            return preferredOnlineCount < 3;
          }
          return false;
        });

        if (eligibleWorkers.length > 0) {
          break;
        }
      }

      if (eligibleWorkers.length > 0) {
        this.realtimeGateway.notifyNearestWorkers(job, eligibleWorkers);
        this.sendPushToWorkers(job, eligibleWorkers).catch(() => {});
      }
    } catch (err) {
      console.warn('[JobsService] Không thể phát sóng tới thợ gần nhất:', err);
    }

    return {
      ...job,
      matchedWorkersCount: eligibleWorkers.length,
      matchedRadiusKm,
    };
  }

  // 2. Thuật toán tìm thợ gần nhất (Type-safe Prisma + Haversine, ưu tiên đúng ngành nghề)
  async findNearestWorkers(lat: number, lng: number, radiusKm: number = 10, category?: string) {
    const targetCategory = category || '';
    const profiles = await this.prisma.workerProfile.findMany({
      where: {
        isOnline: true,
        latitude: { not: null },
        longitude: { not: null },
        user: { status: UserStatus.ACTIVE },
      },
      include: {
        user: {
          select: {
            id: true,
            phone: true,
            fullName: true,
            avatarUrl: true,
            pushToken: true,
          },
        },
      },
    });

    const maxMeters = radiusKm * 1000;
    return profiles
      .map((w) => {
        const distanceMeters = calcDistanceMeters(lat, lng, w.latitude!, w.longitude!);
        return {
          id: w.user.id,
          phone: w.user.phone,
          fullName: w.user.fullName,
          avatarUrl: w.user.avatarUrl,
          skills: w.skills,
          preferredCategories: w.preferredCategories,
          vehicleType: w.vehicleType,
          experienceYears: w.experienceYears,
          ratingAvg: w.ratingAvg,
          totalCompletedJobs: w.totalCompletedJobs,
          latitude: w.latitude,
          longitude: w.longitude,
          distanceMeters,
        };
      })
      .filter((w) => w.distanceMeters <= maxMeters)
      .sort((a, b) => {
        const aMatch = targetCategory && a.preferredCategories.includes(targetCategory) ? 0 : 1;
        const bMatch = targetCategory && b.preferredCategories.includes(targetCategory) ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        return a.distanceMeters - b.distanceMeters;
      })
      .slice(0, 15);
  }

  // 2b. Lấy danh sách việc đang tìm thợ cho Thợ:
  // - Luôn ưu tiên 100% các đơn thuộc ngành nghề thợ đã chọn lúc đăng ký
  // - Có thể hiện thêm việc phổ thông không cần chuyên môn; giảm tần suất khi nhiều thợ online, hiện đầy đủ khi ít thợ
  async getAvailableJobsForWorker(workerId: string, lat?: number, lng?: number, radiusKm: number = 50) {
    const [profile, onlineWorkersCount, openJobs] = await Promise.all([
      this.prisma.workerProfile.findUnique({
        where: { userId: workerId },
        select: { preferredCategories: true, latitude: true, longitude: true },
      }),
      this.prisma.workerProfile.count({
        where: { isOnline: true },
      }),
      this.prisma.job.findMany({
        where: {
          status: JobStatus.FINDING_WORKERS,
          requesterId: { not: workerId },
          wagePerWorker: { gt: 0 },
          createdAt: { gte: new Date(Date.now() - 15 * 60 * 1000) }, // Chỉ lấy đơn còn hiệu lực trong 15 phút gần nhất
        },
        include: {
          requester: {
            select: { id: true, fullName: true, phone: true, avatarUrl: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
    ]);

    const workerLat = lat ?? profile?.latitude;
    const workerLng = lng ?? profile?.longitude;
    const preferred = profile?.preferredCategories || [];
    const isHighSupply = onlineWorkersCount > LOW_ONLINE_WORKERS_THRESHOLD;
    // Khung thời gian 2 phút giúp xoay vòng tần suất hiển thị việc phổ thông khi đông thợ
    const timeBucket = Math.floor(Date.now() / 120000);

    const preferredJobs: any[] = [];
    const generalExtraJobs: any[] = [];

    for (const job of openJobs) {
      const distanceMeters =
        workerLat !== null && workerLat !== undefined && workerLng !== null && workerLng !== undefined
          ? calcDistanceMeters(workerLat, workerLng, job.latitude, job.longitude)
          : null;

      if (distanceMeters !== null && distanceMeters > radiusKm * 1000) {
        continue;
      }

      const isPreferredCategory = preferred.includes(job.category);
      const isGeneralJob = GENERAL_NO_SKILL_CATEGORIES.includes(job.category);

      if (isPreferredCategory) {
        preferredJobs.push({
          ...job,
          distanceMeters,
          isPreferredCategory: true,
          matchType: 'PREFERRED',
        });
      } else if (isGeneralJob) {
        // Khi đông thợ bật app (> ngưỡng): giảm tần suất hiện việc ngoài ngành nghề (~33% theo lượt xoay vòng)
        if (isHighSupply) {
          const seed = (workerId.charCodeAt(0) + job.id.charCodeAt(0) + timeBucket) % 3;
          if (seed !== 0) continue;
        }
        generalExtraJobs.push({
          ...job,
          distanceMeters,
          isPreferredCategory: false,
          matchType: 'GENERAL_SUGGESTED',
        });
      }
      // Các nghề đặc thù (van-chuyen, chuyen-mon...) mà thợ chưa đăng ký thì không hiển thị
    }

    preferredJobs.sort((a, b) => (a.distanceMeters ?? 999999) - (b.distanceMeters ?? 999999));
    generalExtraJobs.sort((a, b) => (a.distanceMeters ?? 999999) - (b.distanceMeters ?? 999999));

    // Khi đông thợ, giới hạn tối đa 2 đơn phổ thông ngoài nghề để ưu tiên đơn đúng nghề của thợ
    const limitedGeneralJobs = isHighSupply ? generalExtraJobs.slice(0, 2) : generalExtraJobs;

    return [...preferredJobs, ...limitedGeneralJobs];
  }

  // 2c. Lấy đơn hàng / ca làm việc đang diễn ra của user (để khôi phục khi reload / mở lại app)
  async getMyActiveJob(userId: string) {
    const [activeRequesterJob, activeWorkerAssignment] = await Promise.all([
      this.prisma.job.findFirst({
        where: {
          requesterId: userId,
          status: { in: [JobStatus.FINDING_WORKERS, JobStatus.ONDUTY] },
        },
        include: {
          assignments: {
            where: { status: { not: AssignmentStatus.CANCELLED } },
            include: {
              worker: {
                select: {
                  id: true,
                  fullName: true,
                  phone: true,
                  avatarUrl: true,
                  workerProfile: {
                    select: {
                      ratingAvg: true,
                      portraitUrl: true,
                      latitude: true,
                      longitude: true,
                      vehicleType: true,
                      vehiclePlateNumber: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.jobAssignment.findFirst({
        where: {
          workerId: userId,
          status: {
            in: [AssignmentStatus.ASSIGNED, AssignmentStatus.ON_THE_WAY, AssignmentStatus.ARRIVED, AssignmentStatus.IN_PROGRESS],
          },
          job: {
            status: { not: JobStatus.CANCELLED },
          },
        },
        include: {
          job: {
            include: {
              requester: {
                select: { id: true, fullName: true, phone: true, avatarUrl: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      requesterJob: activeRequesterJob,
      workerAssignment: activeWorkerAssignment,
    };
  }

  // 2d. Xem chi tiết 1 công việc
  async getJobById(jobId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: {
        requester: {
          select: { id: true, fullName: true, phone: true, avatarUrl: true },
        },
        assignments: {
          include: {
            worker: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                avatarUrl: true,
                workerProfile: {
                  select: {
                    ratingAvg: true,
                    totalCompletedJobs: true,
                    vehicleType: true,
                    vehiclePlateNumber: true,
                    latitude: true,
                    longitude: true,
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!job) {
      throw new NotFoundException('Không tìm thấy công việc này.');
    }
    return job;
  }

  // 2e. Hủy công việc (Không cho hủy nếu thợ đã đến nơi hoặc đang làm)
  async cancelJob(jobId: string, requesterId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { assignments: true },
    });
    if (!job) throw new NotFoundException('Không tìm thấy công việc này.');
    if (job.requesterId !== requesterId) {
      throw new ForbiddenException('Bạn không có quyền hủy công việc này.');
    }

    const hasArrivedOrWorking = job.assignments.some((a) =>
      ([AssignmentStatus.ARRIVED, AssignmentStatus.IN_PROGRESS, AssignmentStatus.COMPLETED] as AssignmentStatus[]).includes(a.status),
    );
    if (hasArrivedOrWorking) {
      throw new ForbiddenException('Thợ đã đến nơi hoặc đang thực hiện công việc, bạn không thể hủy đơn lúc này.');
    }

    const rawPm = (job.paymentMethod || 'CASH').toUpperCase();
    const isJobFlashWallet = rawPm === 'WALLET' || rawPm.includes('JOBFLASH');

    await this.prisma.$transaction(async (tx) => {
      if (isJobFlashWallet) {
        const paidMatch = job.description?.match(/\[Khách thanh toán\]:\s*(\d+)đ/);
        const refundAmount = paidMatch ? parseInt(paidMatch[1], 10) : Number(job.totalWage);
        await tx.userWallet.upsert({
          where: { userId: requesterId },
          create: { userId: requesterId, depositBalance: refundAmount },
          update: { depositBalance: { increment: refundAmount } },
        });
      }
      await tx.jobAssignment.updateMany({
        where: { jobId, status: { not: AssignmentStatus.COMPLETED } },
        data: { status: AssignmentStatus.CANCELLED },
      });
      await tx.job.update({
        where: { id: jobId },
        data: {
          status: JobStatus.CANCELLED,
          description: job.description
            ? `${job.description}\n[Lý do hủy]: Khách hàng đã hủy yêu cầu tìm thợ`
            : '[Lý do hủy]: Khách hàng đã hủy yêu cầu tìm thợ',
        },
      });
    });
    this.realtimeGateway.notifyJobCancelled(jobId, 'Khách hàng đã hủy yêu cầu tìm thợ');
    return { success: true, cancelledJobId: jobId };
  }

  // 2f. Thợ hủy nhận đơn (Bắt buộc phải có lý do)
  async cancelAssignment(assignmentId: string, workerId: string, reason: string) {
    const cleanReason = (reason || '').trim();
    if (cleanReason.length < 3) {
      throw new BadRequestException('Vui lòng chọn hoặc nhập lý do hủy đơn.');
    }

    const assignment = await this.prisma.jobAssignment.findUnique({
      where: { id: assignmentId },
      include: { job: true },
    });
    if (!assignment) throw new NotFoundException('Không tìm thấy ca làm việc này.');
    if (assignment.workerId !== workerId) {
      throw new ForbiddenException('Bạn không có quyền hủy ca làm việc này.');
    }
    if (
      ([AssignmentStatus.ARRIVED, AssignmentStatus.IN_PROGRESS, AssignmentStatus.COMPLETED] as AssignmentStatus[]).includes(
        assignment.status,
      )
    ) {
      throw new BadRequestException('Bạn đã đến nơi hoặc đang làm việc, không thể hủy ngang lúc này.');
    }

    const updatedJob = await this.prisma.$transaction(async (tx) => {
      await tx.jobAssignment.delete({
        where: { id: assignmentId },
      });

      return tx.job.update({
        where: { id: assignment.jobId },
        data: {
          workersAccepted: Math.max(0, assignment.job.workersAccepted - 1),
          status: JobStatus.FINDING_WORKERS,
        },
      });
    });

    this.realtimeGateway.notifyWorkerCancelled(assignment.jobId, {
      jobId: assignment.jobId,
      assignmentId,
      workerId,
      reason: cleanReason,
      workersAccepted: updatedJob.workersAccepted,
    });

    return { success: true, reason: cleanReason };
  }

  // 3. Thợ chấp nhận cuốc việc (Atomic Row-Level Locking chống tranh chấp slot)
  async acceptJob(jobId: string, workerId: string) {
    const result = await this.runWithDbRetry(`acceptJob(${jobId})`, () =>
      this.prisma.$transaction(async (tx) => {
      // Kiểm tra trạng thái tài khoản thợ có bị khóa nợ không
      const worker = await tx.user.findUnique({
        where: { id: workerId },
        include: {
          wallet: true,
          workerProfile: {
            select: {
              ratingAvg: true,
              totalCompletedJobs: true,
              vehicleType: true,
              vehiclePlateNumber: true,
              portraitUrl: true,
              latitude: true,
              longitude: true,
            },
          },
        },
      });

      if (!worker || worker.status === UserStatus.BANNED) {
        throw new ForbiddenException(
          'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ hỗ trợ.',
        );
      }

      const workerDeposit = Number(worker.wallet?.depositBalance || 0);
      if (workerDeposit < 50000) {
        throw new BadRequestException(
          'Số dư Ví JobFlash hiện tại dưới 50.000 đ. Vui lòng giữ tối thiểu 50.000 đ trong ví để nhận đơn.',
        );
      }

      // Khóa hàng (Row-Level Exclusive Lock) trên bảng jobs để tuần tự hóa 2+ thợ bấm cùng lúc
      if (typeof (tx as any).$executeRaw === 'function') {
        await (tx as any).$executeRaw`SELECT id FROM "jobs" WHERE id = ${jobId} FOR UPDATE`;
      }

      // Đọc bản ghi Job sau khi đã giữ khóa hàng
      const job = await tx.job.findUnique({
        where: { id: jobId },
        include: {
          requester: {
            select: { id: true, fullName: true, phone: true, avatarUrl: true },
          },
        },
      });

      if (!job) {
        throw new NotFoundException('Không tìm thấy công việc này.');
      }

      if (job.status === JobStatus.CANCELLED) {
        throw new BadRequestException('Công việc này đã bị người thuê hủy.');
      }

      if (job.status === JobStatus.COMPLETED) {
        throw new BadRequestException('Công việc này đã hoàn thành.');
      }

      if (job.workersAccepted >= job.workersNeeded) {
        throw new ConflictException('Công việc này vừa có thợ khác nhận nhanh hơn hoặc đã đủ số lượng thợ.');
      }

      // Kiểm tra xem thợ đã từng nhận cuốc này chưa (tránh lỗi P2002 500 khi bấm đúp)
      const existingAssignment = await tx.jobAssignment.findFirst({
        where: { jobId, workerId },
      });
      if (existingAssignment && existingAssignment.status !== AssignmentStatus.CANCELLED) {
        throw new BadRequestException('Bạn đã nhận công việc này rồi.');
      }

      // Tạo hoặc kích hoạt lại Assignment cho thợ
      const assignment = existingAssignment
        ? await tx.jobAssignment.update({
            where: { id: existingAssignment.id },
            data: { status: AssignmentStatus.ASSIGNED, cancelledAt: null },
          })
        : await tx.jobAssignment.create({
            data: {
              jobId,
              workerId,
              status: AssignmentStatus.ASSIGNED,
            },
          });

      // Tăng số thợ đã nhận & lấy toàn bộ danh sách thợ đã nhận (hỗ trợ đơn nhiều người)
      const updatedJob = await tx.job.update({
        where: { id: jobId },
        data: {
          workersAccepted: { increment: 1 },
          status: job.workersAccepted + 1 >= job.workersNeeded ? JobStatus.ONDUTY : JobStatus.FINDING_WORKERS,
        },
        include: {
          assignments: {
            where: { status: { not: AssignmentStatus.CANCELLED } },
            include: {
              worker: {
                select: {
                  id: true,
                  fullName: true,
                  phone: true,
                  avatarUrl: true,
                  workerProfile: {
                    select: {
                      ratingAvg: true,
                      totalCompletedJobs: true,
                      vehicleType: true,
                      vehiclePlateNumber: true,
                      portraitUrl: true,
                      latitude: true,
                      longitude: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      const allWorkers = updatedJob.assignments.map((a) => ({
        id: a.worker.id,
        fullName: a.worker.fullName,
        phone: a.worker.phone,
        avatarUrl: a.worker.avatarUrl || a.worker.workerProfile?.portraitUrl || undefined,
        workerProfile: a.worker.workerProfile,
      }));

      return {
        assignment,
        job: { ...updatedJob, requester: job.requester },
        worker: {
          id: worker.id,
          fullName: worker.fullName,
          phone: worker.phone,
          avatarUrl: worker.avatarUrl || worker.workerProfile?.portraitUrl || undefined,
          workerProfile: worker.workerProfile,
        },
        workers: allWorkers,
      };
      }, { maxWait: 10000, timeout: 15000 }),
    );

    // Bắn thông báo Realtime sang phòng Radar của Người thuê
    try {
      this.realtimeGateway.notifyJobAccepted(jobId, result);
    } catch {
      // Không làm lỗi response nếu socket emit gặp sự cố
    }
    return result;
  }

  // 3b. Thợ cập nhật trạng thái thực hiện (Đang đến / Đã có mặt / Đang làm)
  async updateAssignmentStatus(
    assignmentId: string,
    workerId: string,
    status: AssignmentStatus,
    pickupImageUrl?: string,
  ) {
    const assignment = await this.prisma.jobAssignment.findUnique({
      where: { id: assignmentId },
    });

    if (!assignment) {
      throw new NotFoundException('Không tìm thấy ca làm việc này.');
    }
    if (assignment.workerId !== workerId) {
      throw new ForbiddenException('Bạn không có quyền cập nhật ca làm việc này.');
    }

    const updated = await this.prisma.jobAssignment.update({
      where: { id: assignmentId },
      data: {
        status,
        ...(pickupImageUrl ? { pickupImageUrl } : {}),
        ...((status === AssignmentStatus.IN_PROGRESS || status === AssignmentStatus.ARRIVED) && !assignment.startedAt
          ? { startedAt: new Date() }
          : {}),
      },
    });

    this.realtimeGateway.notifyJobStatusUpdated(assignment.jobId, {
      jobId: assignment.jobId,
      assignmentId,
      workerId,
      status,
      startedAt: updated.startedAt ? updated.startedAt.toISOString() : new Date().toISOString(),
      ...(pickupImageUrl ? { pickupImageUrl } : {}),
    });

    return updated;
  }

  // 4. Nghiệm thu & Chuẩn hóa thanh toán Online (vào số dư ví thợ) vs Tiền mặt (xác nhận đã thu + ghi nợ 10%)
  async completeAssignment(
    assignmentId: string,
    proofImageUrl?: string,
    cashConfirmed?: boolean,
  ) {
    const completion = await this.runWithDbRetry(`completeAssignment(${assignmentId})`, () =>
      this.prisma.$transaction(async (tx) => {
      const assignment = await tx.jobAssignment.findUnique({
        where: { id: assignmentId },
        include: { job: true, worker: { include: { wallet: true } } },
      });

      if (!assignment) {
        throw new NotFoundException('Không tìm thấy ca làm việc này.');
      }

      if (assignment.status === AssignmentStatus.COMPLETED) {
        return {
          success: true,
          message: 'Ca làm việc này đã được nghiệm thu trước đó.',
          jobId: assignment.jobId,
          workerId: assignment.workerId,
          proofImageUrl: assignment.proofImageUrl || proofImageUrl,
        };
      }

      const rawPm = (assignment.job.paymentMethod || 'CASH').toUpperCase();
      const isCashPayment =
        rawPm === 'CASH' || rawPm === 'TIEN_MAT' || rawPm === 'DIRECT';
      const isOnlinePayment = !isCashPayment;

      if (isCashPayment && cashConfirmed === false) {
        throw new BadRequestException(
          'Vui lòng xác nhận đã nhận đủ tiền mặt từ người thuê trước khi hoàn tất.',
        );
      }

      // Cập nhật trạng thái hoàn thành
      await tx.jobAssignment.update({
        where: { id: assignmentId },
        data: {
          status: AssignmentStatus.COMPLETED,
          proofImageUrl,
          completedAt: new Date(),
        },
      });

      // Cập nhật trạng thái công việc sang COMPLETED nếu không còn ca nào chưa xong
      const remaining = await tx.jobAssignment.count({
        where: {
          jobId: assignment.jobId,
          status: { notIn: [AssignmentStatus.COMPLETED, AssignmentStatus.CANCELLED] },
        },
      });
      if (remaining === 0) {
        await tx.job.update({
          where: { id: assignment.jobId },
          data: { status: JobStatus.COMPLETED },
        });
      }

      // Tăng số ca hoàn thành cho hồ sơ thợ
      await tx.workerProfile.updateMany({
        where: { userId: assignment.workerId },
        data: { totalCompletedJobs: { increment: 1 } },
      });

      // Tính 10% hoa hồng nền tảng dựa trên mức lương thợ nhận
      const wage = Number(assignment.job.wagePerWorker);
      const commission = wage * 0.1; // 10%
      const netEarnings = wage - commission; // 90% thực nhận

      if (isOnlinePayment) {
        // Thanh toán Online (Ví JobFlash / Thẻ / Ví liên kết / Chuyển khoản):
        // Tiền đã về túi JobFlash -> cộng thẳng 90% thực nhận vào số dư ví thợ để thợ rút bất cứ lúc nào
        await tx.debtLog.create({
          data: {
            userId: assignment.workerId,
            jobId: assignment.jobId,
            jobTotalWage: wage,
            commissionAmount: commission,
            paymentMethod: rawPm || 'WALLET',
            status: 'PAID',
          },
        });

        const updatedWallet = await tx.userWallet.upsert({
          where: { userId: assignment.workerId },
          create: {
            userId: assignment.workerId,
            depositBalance: netEarnings,
          },
          update: {
            depositBalance: { increment: netEarnings },
          },
        });

        return {
          success: true,
          message: 'Đã hoàn tất & cộng 90% thù lao vào số dư Ví JobFlash của bạn.',
          jobId: assignment.jobId,
          workerId: assignment.workerId,
          proofImageUrl,
          isOnlinePayment: true,
          paymentMethod: rawPm,
          commissionDeducted: commission,
          netCredited: netEarnings,
          newBalance: Number(updatedWallet.depositBalance || 0),
          totalDebt: Number(updatedWallet.debtBalance || 0),
          isDebtLocked: false,
        };
      }

      // Thanh toán tiền mặt / trực tiếp: Ghi nhận công nợ hoa hồng 10%
      await tx.debtLog.create({
        data: {
          userId: assignment.workerId,
          jobId: assignment.jobId,
          jobTotalWage: wage,
          commissionAmount: commission,
          paymentMethod: rawPm || 'CASH',
          status: 'UNPAID',
        },
      });

      // Cập nhật ví công nợ của thợ (upsert để an toàn nếu chưa có ví)
      const currentDebt = Number(assignment.worker.wallet?.debtBalance || 0);
      const newDebt = currentDebt + commission;
      const debtLimit = Number(assignment.worker.wallet?.debtLimit || 200000);

      // Cập nhật nợ, hạn chót trả (24 giờ) và bù khuyến mãi (nếu có) trong 1 lần upsert
      const dueDate = new Date();
      dueDate.setHours(dueDate.getHours() + 24);

      const discountMatch = assignment.job.description?.match(/\[Khuyến mãi\]:[^\(]*\(-(\d+)đ/);
      const discountAmount = discountMatch ? parseInt(discountMatch[1], 10) : 0;

      await tx.userWallet.upsert({
        where: { userId: assignment.workerId },
        create: {
          userId: assignment.workerId,
          debtBalance: newDebt,
          debtDueDate: dueDate,
          ...(discountAmount > 0 ? { depositBalance: discountAmount } : {}),
        },
        update: {
          debtBalance: newDebt,
          debtDueDate: dueDate,
          ...(discountAmount > 0 ? { depositBalance: { increment: discountAmount } } : {}),
        },
      });

      // Phí 10% được hệ thống ghi nhận vào lịch sử và tự động khấu trừ khi rút tiền / quyết toán
      const isLocked = false;

      return {
        success: true,
        message: 'Đã nghiệm thu thành công.',
        jobId: assignment.jobId,
        workerId: assignment.workerId,
        proofImageUrl,
        commissionDeducted: commission,
        totalDebt: newDebt,
        isDebtLocked: isLocked,
      };
      }, { maxWait: 10000, timeout: 20000 }),
    );

    try {
      this.realtimeGateway.notifyJobCompleted(completion.jobId, {
        jobId: completion.jobId,
        assignmentId,
        workerId: completion.workerId,
        proofImageUrl: completion.proofImageUrl,
      });
    } catch {
      // Không làm lỗi response nếu socket emit gặp sự cố
    }

    return completion;
  }

  // 5. Lấy lịch sử tin nhắn 1-1 của công việc giữa người dùng hiện tại và đối tác
  async getJobMessages(jobId: string, currentUserId?: string, partnerId?: string) {
    if (!currentUserId) {
      return [];
    }

    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: {
        requesterId: true,
        assignments: { select: { workerId: true } },
      },
    });
    if (!job) return [];

    // Nếu không truyền partnerId: nếu là thợ thì đối tác là người thuê; nếu là người thuê thì lấy thợ đầu tiên
    let targetPartnerId = partnerId;
    if (!targetPartnerId) {
      targetPartnerId =
        currentUserId === job.requesterId
          ? job.assignments?.[0]?.workerId
          : job.requesterId;
    }

    const where: any = targetPartnerId
      ? {
          jobId,
          OR: [
            { senderId: currentUserId, receiverId: targetPartnerId },
            { senderId: targetPartnerId, receiverId: currentUserId },
            // Hỗ trợ dữ liệu cũ chưa có receiverId
            {
              receiverId: null,
              senderId: { in: [currentUserId, targetPartnerId] },
            },
          ],
        }
      : {
          jobId,
          OR: [{ senderId: currentUserId }, { receiverId: currentUserId }],
        };

    return this.prisma.message.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      include: {
        sender: {
          select: { id: true, fullName: true, avatarUrl: true },
        },
      },
    });
  }

  // 6. Đánh giá sao + ghi chú từng thợ sau khi hoàn thành công việc (tính trung bình làm tròn 1 chữ số thập phân)
  async rateJob(
    jobId: string,
    requesterId: string,
    rating: number,
    comment?: string,
    workerRatings?: Array<{ workerId: string; rating: number; comment?: string }>,
  ) {
    const safeDefaultRating = Math.min(5, Math.max(1, Math.round(rating || 5)));
    const cleanDefaultComment = comment?.trim() || null;

    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: {
        assignments: {
          where: { status: { not: AssignmentStatus.CANCELLED } },
        },
      },
    });
    if (!job) throw new NotFoundException('Không tìm thấy công việc này.');
    if (job.requesterId !== requesterId) {
      throw new ForbiddenException('Bạn không có quyền đánh giá công việc này.');
    }

    const ratingMap = new Map<string, { rating: number; comment: string | null }>();
    if (Array.isArray(workerRatings)) {
      for (const wr of workerRatings) {
        if (wr?.workerId) {
          ratingMap.set(wr.workerId, {
            rating: Math.min(5, Math.max(1, Math.round(wr.rating || safeDefaultRating))),
            comment: wr.comment?.trim() || cleanDefaultComment,
          });
        }
      }
    }

    const now = new Date();
    for (const a of job.assignments) {
      const entry = ratingMap.get(a.workerId) || {
        rating: safeDefaultRating,
        comment: cleanDefaultComment,
      };

      // Lưu điểm sao và ghi chú đánh giá trực tiếp vào ca làm việc
      await this.prisma.jobAssignment.update({
        where: { id: a.id },
        data: {
          rating: entry.rating,
          ratingComment: entry.comment,
          ratedAt: now,
        },
      });

      // Tính trung bình cộng tất cả lượt đã được đánh giá, làm tròn đến 1 chữ số thập phân
      const agg = await this.prisma.jobAssignment.aggregate({
        where: {
          workerId: a.workerId,
          rating: { not: null },
        },
        _avg: { rating: true },
      });
      const rawAvg = agg._avg.rating ?? entry.rating;
      const roundedAvg = Math.round(rawAvg * 10) / 10;

      await this.prisma.workerProfile.updateMany({
        where: { userId: a.workerId },
        data: { ratingAvg: roundedAvg },
      });
    }

    return { success: true, rating: safeDefaultRating };
  }

  // 7. Lấy lịch sử công việc có phân trang cho cả 2 role (loại bỏ đơn đã hủy)
  async getJobHistory(userId: string, page = 1, limit = 10) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
    const skip = (safePage - 1) * safeLimit;

    const requesterWhere = {
      requesterId: userId,
      status: { not: JobStatus.CANCELLED },
    };
    const workerWhere = {
      workerId: userId,
      status: { not: AssignmentStatus.CANCELLED },
      job: { status: { not: JobStatus.CANCELLED } },
    };

    const [requesterJobs, requesterTotal, workerAssignments, workerTotal] = await Promise.all([
      this.prisma.job.findMany({
        where: requesterWhere,
        orderBy: { createdAt: 'desc' },
        skip,
        take: safeLimit,
        include: {
          assignments: {
            where: { status: { not: AssignmentStatus.CANCELLED } },
            include: {
              worker: {
                select: {
                  id: true,
                  fullName: true,
                  phone: true,
                  avatarUrl: true,
                  workerProfile: {
                    select: { ratingAvg: true, portraitUrl: true },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.job.count({ where: requesterWhere }),
      this.prisma.jobAssignment.findMany({
        where: workerWhere,
        orderBy: { createdAt: 'desc' },
        skip,
        take: safeLimit,
        include: {
          job: {
            include: {
              requester: {
                select: { id: true, fullName: true, phone: true, avatarUrl: true },
              },
            },
          },
        },
      }),
      this.prisma.jobAssignment.count({ where: workerWhere }),
    ]);

    return {
      page: safePage,
      limit: safeLimit,
      requesterJobs,
      requesterTotal,
      hasMoreRequester: skip + requesterJobs.length < requesterTotal,
      workerAssignments,
      workerTotal,
      hasMoreWorker: skip + workerAssignments.length < workerTotal,
    };
  }

  // 8. Gửi Expo Push Notification cho thợ khi app chạy nền
  private async sendPushToWorkers(job: any, workers: Array<{ pushToken?: string | null }>) {
    const tokens = workers
      .map((w) => w.pushToken)
      .filter((t): t is string => Boolean(t && t.startsWith('ExponentPushToken')));
    if (tokens.length === 0) return;

    const messages = tokens.map((to) => ({
      to,
      sound: 'default',
      title: `⚡ Việc mới gần bạn: ${job.title}`,
      body: `${Number(job.wagePerWorker || 0).toLocaleString('vi-VN')}đ • ${job.address}`,
      data: { jobId: job.id, type: 'worker:new_job' },
    }));

    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
    });
  }

  // 9. Kiểm tra & tính giảm giá mã Voucher từ Database
  async validateVoucher(code: string, orderAmount: number) {
    const cleanCode = (code || '').trim().toUpperCase();
    if (!cleanCode) throw new BadRequestException('Vui lòng nhập mã giảm giá.');

    const voucher = await this.prisma.voucher.findUnique({ where: { code: cleanCode } });
    if (!voucher || !voucher.isActive) {
      throw new NotFoundException('Mã giảm giá không tồn tại hoặc đã ngừng áp dụng.');
    }
    if (voucher.expiresAt && new Date(voucher.expiresAt) < new Date()) {
      throw new BadRequestException('Mã giảm giá đã hết hạn sử dụng.');
    }
    if (voucher.usedCount >= voucher.maxUses) {
      throw new BadRequestException('Mã giảm giá đã hết lượt sử dụng.');
    }
    if (orderAmount < voucher.minOrderAmount) {
      throw new BadRequestException(
        `Đơn hàng tối thiểu ${voucher.minOrderAmount.toLocaleString('vi-VN')}đ để áp dụng mã này.`,
      );
    }

    let discount =
      voucher.discountType === 'PERCENT'
        ? Math.round((orderAmount * voucher.discountValue) / 100)
        : voucher.discountValue;

    if (voucher.maxDiscount && discount > voucher.maxDiscount) {
      discount = voucher.maxDiscount;
    }

    return {
      valid: true,
      code: voucher.code,
      title: voucher.title,
      discountAmount: Math.min(orderAmount, discount),
    };
  }
}
