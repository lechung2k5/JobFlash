import { Controller, Get, Post, Body, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { WalletService } from './wallet.service.js';

@ApiTags('Wallet - Ví tiền, Thu 10% hoa hồng & Khóa app')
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
