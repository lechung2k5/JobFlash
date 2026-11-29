import { IsString, IsNotEmpty, IsNumber, IsEnum, Min, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { WageType } from '@prisma/client';

export class CreateJobDto {
  @ApiProperty({ example: 'Bốc xếp bàn ghế tiệc cưới' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ example: 'Sự kiện 🎉' })
  @IsString()
  @IsNotEmpty()
  category: string;

  @ApiProperty({ example: 3, minimum: 1 })
  @IsNumber()
  @Min(1)
  workersNeeded: number;

  @ApiProperty({ enum: WageType, example: WageType.PACKAGE })
  @IsEnum(WageType)
  wageType: WageType;

  @ApiProperty({ example: 350000, description: 'Mức lương trên mỗi thợ (VND)' })
  @IsNumber()
  wagePerWorker: number;

  @ApiProperty({ example: 10.7924, description: 'Vĩ độ điểm tập kết (Latitude)' })
  @IsNumber()
  latitude: number;

  @ApiProperty({ example: 106.6835, description: 'Kinh độ điểm tập kết (Longitude)' })
  @IsNumber()
  longitude: number;

  @ApiProperty({ example: 'Sảnh Diamond, White Palace, Q.Phú Nhuận, TP.HCM' })
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiProperty({ example: 'Giao tới: Q.7 | Người nhận: Trần Bình (0987654321)', required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 'CASH', required: false })
  @IsString()
  @IsOptional()
  paymentMethod?: string;

  @ApiProperty({ example: 260000, description: 'Giá gốc dịch vụ trước khi áp dụng voucher', required: false })
  @IsNumber()
  @IsOptional()
  originalPrice?: number;

  @ApiProperty({ example: 30000, description: 'Số tiền giảm giá do JobFlash tài trợ', required: false })
  @IsNumber()
  @IsOptional()
  discountAmount?: number;

  @ApiProperty({ example: 'FLASH30K', description: 'Mã khuyến mãi khách áp dụng', required: false })
  @IsString()
  @IsOptional()
  voucherCode?: string;

  @ApiProperty({ example: 230000, description: 'Số tiền thực tế khách hàng thanh toán', required: false })
  @IsNumber()
  @IsOptional()
  customerPaid?: number;
}
