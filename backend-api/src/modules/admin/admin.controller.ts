import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AdminService } from './admin.service.js';

@ApiTags('Admin Dashboard - Duyệt eKYC, Hỗ trợ & Voucher')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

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
}
