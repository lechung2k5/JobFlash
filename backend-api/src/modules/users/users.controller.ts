import { Controller, Get, Put, Post, Delete, Body, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service.js';
import { UpdateWorkerProfileDto } from './dto/update-worker-profile.dto.js';
import { UpdateUserProfileDto } from './dto/update-user-profile.dto.js';

@ApiTags('Users - Quản lý Hồ sơ & Thợ')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Lấy thông tin tài khoản hiện tại (bao gồm hồ sơ thợ & ví tiền)' })
  async getMyProfile(@Request() req: any) {
    return this.usersService.getProfile(req.user.id);
  }

  @Put('profile')
  @ApiOperation({ summary: 'Cập nhật thông tin hồ sơ người dùng / Người thuê việc' })
  async updateProfile(@Request() req: any, @Body() dto: UpdateUserProfileDto) {
    return this.usersService.updateProfile(req.user.id, dto);
  }

  @Put('worker-profile')
  @ApiOperation({ summary: 'Cập nhật hồ sơ thợ: CCCD, ngân hàng, kỹ năng, liên hệ khẩn cấp, GPS' })
  async updateWorkerProfile(@Request() req: any, @Body() dto: UpdateWorkerProfileDto) {
    return this.usersService.updateWorkerProfile(req.user.id, dto);
  }

  @Put('switch-role')
  @ApiOperation({ summary: 'Chuyển đổi vai trò hiển thị (requester <-> worker)' })
  async switchRole(@Request() req: any, @Body('role') role: string) {
    return this.usersService.switchRole(req.user.id, role);
  }

  @Put('worker-online')
  @ApiOperation({ summary: 'Bật/tắt trạng thái Sẵn sàng nhận việc & cập nhật tọa độ thợ' })
  async toggleWorkerOnline(
    @Request() req: any,
    @Body() body: { isOnline: boolean; latitude?: number; longitude?: number },
  ) {
    return this.usersService.setWorkerOnline(req.user.id, body.isOnline, body.latitude, body.longitude);
  }

  @Put('push-token')
  @ApiOperation({ summary: 'Lưu Expo Push Token để nhận thông báo đẩy khi chạy nền' })
  async savePushToken(@Request() req: any, @Body('pushToken') pushToken: string) {
    return this.usersService.savePushToken(req.user.id, pushToken);
  }

  @Get('support-tickets')
  @ApiOperation({ summary: 'Lấy danh sách yêu cầu hỗ trợ đã gửi của tài khoản hiện tại' })
  async getMySupportTickets(@Request() req: any) {
    return this.usersService.getMySupportTickets(req.user.id);
  }

  @Post('support-ticket')
  @ApiOperation({ summary: 'Gửi yêu cầu hỗ trợ / khiếu nại từ người dùng' })
  async submitSupportTicket(
    @Request() req: any,
    @Body() body: { subject: string; message: string; category?: string },
  ) {
    return this.usersService.submitSupportTicket(req.user.id, body);
  }

  @Delete('me')
  @ApiOperation({ summary: 'Yêu cầu vô hiệu hóa / xóa tài khoản hiện tại' })
  async deleteMyAccount(@Request() req: any) {
    return this.usersService.deleteAccount(req.user.id);
  }
}
