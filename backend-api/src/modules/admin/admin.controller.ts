import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AdminService } from './admin.service.js';
import { AuthService } from '../auth/auth.service.js';
import { SendOtpDto } from '../auth/dto/auth.dto.js';
import { AdminGuard, getAdminTokenSecret } from './admin.guard.js';

@ApiTags('Admin Dashboard - Duyệt eKYC, Hỗ trợ & Voucher')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly authService: AuthService,
  ) {}

  @Post('login')
  @ApiOperation({ summary: 'Đăng nhập tài khoản Quản trị viên (Admin)' })
  login(@Body() body: { username?: string; password?: string }) {
    const { username, password } = body;
    const validUser = process.env.ADMIN_USERNAME || 'admin';
    const validPass = process.env.ADMIN_PASSWORD || 'admin123';
    if (username === validUser && password === validPass) {
      return {
        success: true,
        message: 'Đăng nhập Quản trị viên JobFlash thành công.',
        token: getAdminTokenSecret(),
        user: {
          id: 'admin_master',
          username: validUser,
          fullName: 'Ban Quản Trị JobFlash',
          role: 'ROLE_ADMIN',
          avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=JobFlashAdmin',
        },
      };
    }
    throw new UnauthorizedException('Tài khoản hoặc mật khẩu Quản trị viên không chính xác.');
  }

  @Get('stats')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thống kê tổng quan hệ thống JobFlash' })
  getStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('dashboard-stats')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thống kê chi tiết thực tế từ Database cho Dashboard JobFlash' })
  getDashboardStatsDetailed(@Query('month') month?: string) {
    return this.adminService.getDashboardAnalytics(month);
  }

  @Get('orders')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Danh sách các đơn hàng thực tế phục vụ Dashboard & Quản lý Hóa đơn' })
  getAllOrders(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : undefined;
    return this.adminService.getAllOrders(limitNum);
  }

  @Get('kyc')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Danh sách hồ sơ thợ chờ duyệt / đã duyệt eKYC' })
  getPendingKyc() {
    return this.adminService.getPendingKyc();
  }

  @Patch('kyc/:userId')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Duyệt hoặc từ chối hồ sơ eKYC của thợ' })
  reviewKyc(
    @Param('userId') userId: string,
    @Body('status') status: 'VERIFIED' | 'REJECTED',
  ) {
    return this.adminService.reviewKyc(userId, status);
  }

  @Get('tickets')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Danh sách yêu cầu hỗ trợ / khiếu nại' })
  getTickets() {
    return this.adminService.getSupportTickets();
  }

  @Patch('tickets/:id')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật trạng thái xử lý yêu cầu hỗ trợ' })
  updateTicket(
    @Param('id') id: string,
    @Body('status') status: string,
    @Body('adminNote') adminNote?: string,
  ) {
    return this.adminService.updateSupportTicket(id, status, adminNote);
  }

  @Get('vouchers')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Danh sách mã giảm giá' })
  getVouchers() {
    return this.adminService.getVouchers();
  }

  @Post('vouchers')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tạo mã giảm giá mới' })
  createVoucher(@Body() body: any) {
    return this.adminService.createVoucher(body);
  }

  @Patch('vouchers/:id/toggle')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Bật/tắt trạng thái mã giảm giá' })
  toggleVoucher(@Param('id') id: string) {
    return this.adminService.toggleVoucher(id);
  }

  @Post('vouchers/sync')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đồng bộ danh sách mã giảm giá từ Web Admin' })
  syncVouchers(@Body() body: { vouchers?: any[] }) {
    return this.adminService.syncVouchers(body.vouchers || []);
  }

  @Get('users')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy toàn bộ danh sách tài khoản người dùng & thợ' })
  getAllUsers() {
    return this.adminService.getAllUsers();
  }

  @Post('users/:id/lock')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Khóa tài khoản người dùng kèm lý do và thời hạn' })
  lockUser(
    @Param('id') id: string,
    @Body() body: { durationType?: string; lockedUntil?: string | null; reason: string },
  ) {
    return this.adminService.lockUser(id, body);
  }

  @Post('users/:id/unlock')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mở khóa tài khoản người dùng' })
  unlockUser(@Param('id') id: string) {
    return this.adminService.unlockUser(id);
  }

  @Post('orders/:id/cancel')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin can thiệp hủy đơn khẩn cấp & hoàn tiền' })
  forceCancelJob(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @Body('refundFull') refundFull?: boolean,
  ) {
    return this.adminService.forceCancelJob(id, reason || 'Admin can thiệp', refundFull !== false);
  }

  @Get('otps')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách OTP realtime cho Cổng Admin OTP (/otp)' })
  getOtps() {
    return this.authService.getOtpHistory();
  }

  @Post('otps/send')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin chủ động tạo & phát sóng mã OTP cho số điện thoại' })
  sendOtpAdmin(@Body() dto: SendOtpDto) {
    return this.authService.sendOtp(dto);
  }

  @Delete('otps')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa toàn bộ lịch sử mã OTP' })
  clearOtps() {
    return this.authService.clearOtpHistory();
  }
}
