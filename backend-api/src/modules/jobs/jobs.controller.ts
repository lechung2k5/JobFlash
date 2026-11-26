import { Controller, Post, Get, Patch, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JobsService } from './jobs.service.js';
import { CreateJobDto } from './dto/create-job.dto.js';
import { AssignmentStatus } from '@prisma/client';

@ApiTags('Jobs - Quản lý Công việc & Radar thợ gần nhất')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post()
  @ApiOperation({ summary: 'Người thuê tạo công việc mới' })
  async createJob(@Request() req: any, @Body() dto: CreateJobDto) {
    return this.jobsService.createJob(req.user.id, dto);
  }

  @Get('nearest-workers')
  @ApiOperation({ summary: 'Tìm kiếm top thợ gần nhất dựa trên tọa độ OpenStreetMap & PostGIS' })
  @ApiQuery({ name: 'lat', type: Number, example: 10.7924 })
  @ApiQuery({ name: 'lng', type: Number, example: 106.6835 })
  @ApiQuery({ name: 'radiusKm', type: Number, required: false, example: 10 })
  @ApiQuery({ name: 'category', type: String, required: false, example: 'van-chuyen' })
  async findNearestWorkers(
    @Query('lat') lat: number,
    @Query('lng') lng: number,
    @Query('radiusKm') radiusKm?: number,
    @Query('category') category?: string,
  ) {
    return this.jobsService.findNearestWorkers(
      Number(lat),
      Number(lng),
      radiusKm ? Number(radiusKm) : 10,
      category,
    );
  }

  @Get('available')
  @ApiOperation({ summary: 'Lấy danh sách công việc đang tìm thợ quanh vị trí hiện tại (Ưu tiên đúng ngành nghề)' })
  @ApiQuery({ name: 'lat', type: Number, required: false })
  @ApiQuery({ name: 'lng', type: Number, required: false })
  @ApiQuery({ name: 'radiusKm', type: Number, required: false })
  async getAvailableJobs(
    @Request() req: any,
    @Query('lat') lat?: number,
    @Query('lng') lng?: number,
    @Query('radiusKm') radiusKm?: number,
  ) {
    return this.jobsService.getAvailableJobsForWorker(
      req.user.id,
      lat ? Number(lat) : undefined,
      lng ? Number(lng) : undefined,
      radiusKm ? Number(radiusKm) : 15,
    );
  }

  @Get('my-active')
  @ApiOperation({ summary: 'Lấy đơn đang tìm / đang thực hiện của tài khoản hiện tại để khôi phục khi reload app' })
  async getMyActiveJob(@Request() req: any) {
    return this.jobsService.getMyActiveJob(req.user.id);
  }

  @Get('history')
  @ApiOperation({ summary: 'Lấy lịch sử công việc có phân trang cho cả 2 vai trò' })
  async getJobHistory(
    @Request() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.jobsService.getJobHistory(
      req.user.id,
      page ? Number(page) : 1,
      limit ? Number(limit) : 10,
    );
  }

  @Post('validate-voucher')
  @ApiOperation({ summary: 'Kiểm tra và tính mức giảm giá của mã Voucher trong DB' })
  async validateVoucher(
    @Body('code') code: string,
    @Body('orderAmount') orderAmount: number,
  ) {
    return this.jobsService.validateVoucher(code, Number(orderAmount || 0));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Xem chi tiết công việc & danh sách thợ đã nhận' })
  async getJobById(@Param('id') jobId: string) {
    return this.jobsService.getJobById(jobId);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Người thuê hủy công việc đang tìm thợ' })
  async cancelJob(@Param('id') jobId: string, @Request() req: any) {
    return this.jobsService.cancelJob(jobId, req.user.id);
  }

  @Post(':id/accept')
  @ApiOperation({ summary: 'Thợ bấm chấp nhận cuốc việc (Atomic Locking)' })
  async acceptJob(@Param('id') jobId: string, @Request() req: any) {
    return this.jobsService.acceptJob(jobId, req.user.id);
  }

  @Patch('assignments/:id/status')
  @ApiOperation({ summary: 'Thợ cập nhật tiến độ thực hiện (ON_THE_WAY, ARRIVED, IN_PROGRESS)' })
  async updateAssignmentStatus(
    @Param('id') assignmentId: string,
    @Request() req: any,
    @Body('status') status: AssignmentStatus,
    @Body('pickupImageUrl') pickupImageUrl?: string,
  ) {
    return this.jobsService.updateAssignmentStatus(assignmentId, req.user.id, status, pickupImageUrl);
  }

  @Post('assignments/:id/cancel')
  @ApiOperation({ summary: 'Thợ hủy nhận đơn (bắt buộc phải có lý do)' })
  async cancelAssignment(
    @Param('id') assignmentId: string,
    @Request() req: any,
    @Body('reason') reason: string,
  ) {
    return this.jobsService.cancelAssignment(assignmentId, req.user.id, reason);
  }

  @Post('assignments/:id/complete')
  @ApiOperation({ summary: 'Nghiệm thu ca làm việc, cộng tiền ví (nếu trả Online) hoặc ghi nợ 10% (nếu trả Tiền mặt)' })
  async completeAssignment(
    @Param('id') assignmentId: string,
    @Body('proofImageUrl') proofImageUrl?: string,
    @Body('cashConfirmed') cashConfirmed?: boolean,
  ) {
    return this.jobsService.completeAssignment(assignmentId, proofImageUrl, cashConfirmed);
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'Lấy lịch sử tin nhắn 1-1 theo đơn hàng và đối tác' })
  async getJobMessages(
    @Param('id') jobId: string,
    @Request() req: any,
    @Query('partnerId') partnerId?: string,
  ) {
    return this.jobsService.getJobMessages(jobId, req.user?.id || req.user?.userId, partnerId);
  }

  @Post(':id/rate')
  @ApiOperation({ summary: 'Người thuê đánh giá sao chất lượng thợ sau khi hoàn thành' })
  async rateJob(
    @Param('id') jobId: string,
    @Request() req: any,
    @Body('rating') rating: number,
    @Body('comment') comment?: string,
    @Body('workerRatings') workerRatings?: Array<{ workerId: string; rating: number; comment?: string }>,
  ) {
    return this.jobsService.rateJob(jobId, req.user.id, Number(rating), comment, workerRatings);
  }
}
