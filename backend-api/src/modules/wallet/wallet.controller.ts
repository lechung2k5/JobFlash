import { Controller, Get, Post, Body, UseGuards, Request, Query } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { WalletService } from './wallet.service.js';
import { AdminGuard } from '../admin/admin.guard.js';

@ApiTags('Wallet - Ví tiền, Thu 10% hoa hồng, Rút tiền & Tự động quyết toán qua ngày')
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Lấy số dư, công nợ 10% và mã VietQR thanh toán mở khóa app' })
  async getMyWallet(@Request() req: any) {
    return this.walletService.getWalletInfo(req.user.id);
  }

  @Get('transactions')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Lấy lịch sử giao dịch ví (Nạp, Rút, Tự động quyết toán qua ngày)' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getMyTransactions(@Request() req: any, @Query('limit') limit?: number) {
    return this.walletService.getWalletTransactions(req.user.id, limit ? Number(limit) : 30);
  }

  @Post('auto-settlement/run')
  @ApiBearerAuth()
  @UseGuards(AdminGuard)
  @ApiOperation({ summary: 'Kích hoạt tự động quyết toán rút tiền qua ngày mới cho thợ (trừ nợ hoa hồng & rút về ví)' })
  async triggerAutoSettlement(@Body('workerId') workerId?: string) {
    return this.walletService.processDailyAutoSettlement(workerId);
  }

  @Get('auto-settlement/history')
  @ApiBearerAuth()
  @UseGuards(AdminGuard)
  @ApiOperation({ summary: 'Xem lịch sử các đợt hệ thống tự động quyết toán rút tiền qua ngày mới' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getAutoSettlementHistory(@Query('limit') limit?: number) {
    return this.walletService.getAutoSettlementHistory(limit ? Number(limit) : 50);
  }

  @Post('webhook/payment-settlement')
  @ApiOperation({ summary: 'Webhook nhận thông báo chuyển khoản ngân hàng tự động nạp ví / mở khóa app' })
  async handlePaymentWebhook(
    @Request() req: any,
    @Body('phone') phone: string,
    @Body('paidAmount') paidAmount: number,
    @Body('content') content?: string,
  ) {
    const secret = req.headers?.['x-webhook-secret'];
    return this.walletService.handlePaymentWebhook(phone, Number(paidAmount), content, secret);
  }

  @Post('withdraw')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Rút tiền từ ví JobFlash về tài khoản/ví liên kết' })
  async withdraw(
    @Request() req: any,
    @Body('amount') amount: number,
    @Body('methodTitle') methodTitle: string,
    @Body('pin') pin: string,
  ) {
    return this.walletService.withdraw(req.user.id, amount, methodTitle, pin);
  }

  @Post('deposit')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Nạp tiền vào ví JobFlash' })
  async deposit(
    @Request() req: any,
    @Body('amount') amount: number,
    @Body('methodTitle') methodTitle?: string,
  ) {
    return this.walletService.deposit(req.user.id, Number(amount), methodTitle);
  }
}
