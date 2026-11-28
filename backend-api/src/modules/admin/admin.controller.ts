import { Controller, Get, Post, Patch, Param, Body, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AdminService } from './admin.service.js';

@ApiTags('Admin Dashboard - Duyệt eKYC, Hỗ trợ & Voucher')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Post('login')
  @ApiOperation({ summary: 'Đăng nhập tài khoản Quản trị viên (Admin)' })
  login(@Body() body: { username?: string; password?: string }) {
    const { username, password } = body;
    if (username === 'admin' && password === 'admin123') {
      return {
        success: true,
        message: 'Đăng nhập Quản trị viên JobFlash thành công.',
        token: 'jobflash_admin_jwt_role_admin_2026_secured_token',
        user: {
          id: 'admin_master',
          username: 'admin',
          fullName: 'Ban Quản Trị JobFlash',
          role: 'ROLE_ADMIN',
          avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=JobFlashAdmin',
        },
      };
    }
    throw new UnauthorizedException('Tài khoản hoặc mật khẩu Quản trị viên không chính xác.');
  }

  @Get('stats')
  @ApiOperation({ summary: 'Thống kê tổng quan hệ thống JobFlash' })
  getStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('kyc')
  @ApiOperation({ summary: 'Danh sách hồ sơ thợ chờ duyệt / đã duyệt eKYC' })
  getPendingKyc() {
    return this.adminService.getPendingKyc();
  }

  @Patch('kyc/:userId')
  @ApiOperation({ summary: 'Duyệt hoặc từ chối hồ sơ eKYC của thợ' })
  reviewKyc(
    @Param('userId') userId: string,
    @Body('status') status: 'VERIFIED' | 'REJECTED',
  ) {
    return this.adminService.reviewKyc(userId, status);
  }

  @Get('tickets')
  @ApiOperation({ summary: 'Danh sách yêu cầu hỗ trợ / khiếu nại' })
  getTickets() {
    return this.adminService.getSupportTickets();
  }

  @Patch('tickets/:id')
  @ApiOperation({ summary: 'Cập nhật trạng thái xử lý yêu cầu hỗ trợ' })
  updateTicket(
    @Param('id') id: string,
    @Body('status') status: string,
    @Body('adminNote') adminNote?: string,
  ) {
    return this.adminService.updateSupportTicket(id, status, adminNote);
  }

  @Get('vouchers')
  @ApiOperation({ summary: 'Danh sách mã giảm giá' })
  getVouchers() {
    return this.adminService.getVouchers();
  }

  @Post('vouchers')
  @ApiOperation({ summary: 'Tạo mã giảm giá mới' })
  createVoucher(@Body() body: any) {
    return this.adminService.createVoucher(body);
  }

  @Patch('vouchers/:id/toggle')
  @ApiOperation({ summary: 'Bật/tắt trạng thái mã giảm giá' })
  toggleVoucher(@Param('id') id: string) {
    return this.adminService.toggleVoucher(id);
  }

  @Post('vouchers/sync')
  @ApiOperation({ summary: 'Đồng bộ danh sách mã giảm giá từ Web Admin' })
  syncVouchers(@Body() body: { vouchers?: any[] }) {
    return this.adminService.syncVouchers(body.vouchers || []);
  }

  @Get('users')
  @ApiOperation({ summary: 'Lấy toàn bộ danh sách tài khoản người dùng & thợ' })
  getAllUsers() {
    return this.adminService.getAllUsers();
  }

  @Get('orders')
  @ApiOperation({ summary: 'Lấy toàn bộ danh sách đơn hàng JobFlash' })
  getAllJobs() {
    return this.adminService.getAllJobs();
  }

  @Post('orders/:id/cancel')
  @ApiOperation({ summary: 'Admin can thiệp hủy đơn khẩn cấp & hoàn tiền' })
  forceCancelJob(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @Body('refundFull') refundFull?: boolean,
  ) {
    return this.adminService.forceCancelJob(id, reason || 'Admin can thiệp', refundFull !== false);
  }
}
