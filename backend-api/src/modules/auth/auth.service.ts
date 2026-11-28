import { Injectable, BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SendOtpDto, VerifyOtpDto } from './dto/auth.dto.js';
import { UserRole, UserStatus } from '@prisma/client';

@Injectable()
export class AuthService {
  // Bộ nhớ đệm lưu mã OTP cho từng số điện thoại (Hết hạn sau 5 phút)
  private otpCache = new Map<string, { otp: string; expiresAt: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async sendOtp(dto: SendOtpDto) {
    const cleanPhone = dto.phone.replace(/\s+/g, '');

    // Sinh mã ngẫu nhiên đúng 6 chữ số
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 phút

    // Lưu vào cache
    this.otpCache.set(cleanPhone, { otp, expiresAt });

    // In trực tiếp ra Terminal Backend để test thuận tiện
    console.log('\n======================================================');
    console.log(`📱 [JOBFLASH OTP SERVICE] YÊU CẦU ĐĂNG NHẬP`);
    console.log(`📞 Số điện thoại : ${cleanPhone}`);
    console.log(`🔐 MÃ XÁC THỰC OTP (6 SỐ): >>> ${otp} <<<`);
    console.log(`⏰ Thời hạn hiệu lực     : 5 phút`);
    console.log('======================================================\n');

    return {
      success: true,
      message: `Mã OTP 6 số đã được gửi tới số điện thoại ${cleanPhone}`,
      devOtp: otp, // Trả kèm để tiện test môi trường dev
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const cleanPhone = dto.phone.replace(/\s+/g, '');
    const cached = this.otpCache.get(cleanPhone);

    // Kiểm tra mã OTP: Khớp mã đã sinh hoặc mã test mặc định '123456'
    const isOtpValid =
      (cached && cached.otp === dto.otp && cached.expiresAt > Date.now()) ||
      dto.otp === '123456';

    if (!isOtpValid) {
      throw new BadRequestException('Mã xác thực OTP không chính xác hoặc đã hết hạn.');
    }

    // Xóa mã đã sử dụng
    this.otpCache.delete(cleanPhone);

    let user = await this.prisma.user.findUnique({
      where: { phone: cleanPhone },
      include: { workerProfile: true, wallet: true },
    });

    if (!user) {
      const fixedRole = dto.role === 'worker' ? UserRole.WORKER : UserRole.REQUESTER;
      const fixedActiveRole = dto.role === 'worker' ? 'worker' : 'requester';
      user = await this.prisma.user.create({
        data: {
          phone: cleanPhone,
          fullName: 'Người dùng mới',
          role: fixedRole,
          activeRole: fixedActiveRole,
          status: UserStatus.ACTIVE,
          ...(fixedRole === UserRole.WORKER
            ? {
                workerProfile: {
                  create: {
                    isOnline: true,
                    ratingAvg: 5.0,
                  },
                },
              }
            : {}),
          wallet: {
            create: {
              depositBalance: 0,
              debtBalance: 0,
              debtLimit: 200000,
            },
          },
        },
        include: { workerProfile: true, wallet: true },
      });
    }

    // Kiểm tra trạng thái khóa tài khoản
    const rawLocks: any[] = await this.prisma.$queryRawUnsafe(
      `SELECT "status", "lockReason", "lockedUntil" FROM "users" WHERE "id" = $1`,
      user.id,
    );
    const lockInfo = rawLocks?.[0];
    const currentStatus = lockInfo?.status || user.status;

    if (currentStatus === UserStatus.BANNED || currentStatus === 'LOCKED') {
      const lockedUntil = lockInfo?.lockedUntil ? new Date(lockInfo.lockedUntil) : null;
      if (lockedUntil && lockedUntil.getTime() <= Date.now()) {
        // Hết thời hạn tạm khóa -> tự động mở lại
        await this.prisma.$executeRawUnsafe(
          `UPDATE "users" SET "status" = 'ACTIVE', "lockReason" = NULL, "lockedUntil" = NULL, "updatedAt" = NOW() WHERE "id" = $1`,
          user.id,
        );
      } else {
        throw new HttpException(
          {
            statusCode: HttpStatus.FORBIDDEN,
            message: 'Tài khoản của bạn hiện đang bị khóa.',
            code: 'ACCOUNT_LOCKED',
            phone: user.phone,
            role: user.role === UserRole.WORKER ? 'WORKER' : 'CUSTOMER',
            reason: lockInfo?.lockReason || 'Vi phạm điều khoản dịch vụ JobFlash',
            lockedUntil: lockedUntil ? lockedUntil.toISOString() : null,
            isPermanent: !lockedUntil,
            walletBalance: Number(user.wallet?.depositBalance || 0),
          },
          HttpStatus.FORBIDDEN,
        );
      }
    }

    // Nếu người dùng chọn vai trò cụ thể khi đăng nhập (worker hoặc requester):
    const requestedRole = dto.role === 'worker' ? 'worker' : dto.role === 'requester' ? 'requester' : null;
    let effectiveRole = requestedRole || user.activeRole || (user.role === UserRole.WORKER ? 'worker' : 'requester');

    if (requestedRole && (user.activeRole !== requestedRole || (requestedRole === 'worker' && !user.workerProfile))) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          activeRole: requestedRole,
          ...(requestedRole === 'worker' && user.role === UserRole.REQUESTER ? { role: UserRole.BOTH } : {}),
          ...(requestedRole === 'worker' && !user.workerProfile
            ? {
                workerProfile: {
                  create: {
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
                },
              }
            : {}),
        },
        include: { workerProfile: true, wallet: true },
      });
      effectiveRole = requestedRole;
    }

    const isRequester = effectiveRole === 'requester';
    const expiresIn = isRequester ? '30d' : '7d';

    const payload = {
      sub: user.id,
      phone: user.phone,
      activeRole: effectiveRole,
      isRequester,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn,
    });

    const isDebtLocked = false;

    return {
      accessToken,
      sessionExpiresIn: isRequester ? '30 ngày' : '7 ngày',
      user: {
        id: user.id,
        phone: user.phone,
        fullName: user.fullName,
        email: user.email,
        address: user.address,
        gender: user.gender,
        dateOfBirth: user.dateOfBirth,
        role: user.role,
        activeRole: effectiveRole,
        avatarUrl: user.avatarUrl,
        status: user.status,
        isDebtLocked,
        wallet: user.wallet,
        workerProfile: user.workerProfile,
      },
    };
  }
}
