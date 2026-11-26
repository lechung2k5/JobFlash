import { IsString, IsOptional, IsNumber, IsBoolean, IsArray, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateWorkerProfileDto {
  @ApiProperty({ example: 'Nguyễn Hoàng Long', required: false })
  @IsString()
  @IsOptional()
  fullName?: string;

  @ApiProperty({ example: '079099012345', required: false, description: 'Số CCCD 12 số' })
  @IsString()
  @IsOptional()
  idCardNumber?: string;

  @ApiProperty({ example: '2022-05-15', required: false })
  @IsDateString()
  @IsOptional()
  idCardIssueDate?: string;

  @ApiProperty({ example: 'Cục Cảnh sát QLHC về TTXH', required: false })
  @IsString()
  @IsOptional()
  idCardIssuePlace?: string;

  @ApiProperty({ example: 'https://cdn.jobflash.vn/cccd-front.jpg', required: false })
  @IsString()
  @IsOptional()
  idCardFrontUrl?: string;

  @ApiProperty({ example: 'https://cdn.jobflash.vn/cccd-back.jpg', required: false })
  @IsString()
  @IsOptional()
  idCardBackUrl?: string;

  @ApiProperty({ example: 'https://cdn.jobflash.vn/portrait.jpg', required: false })
  @IsString()
  @IsOptional()
  portraitUrl?: string;

  @ApiProperty({ example: '1998-10-20', required: false })
  @IsDateString()
  @IsOptional()
  dateOfBirth?: string;

  @ApiProperty({ example: 'MALE', required: false })
  @IsString()
  @IsOptional()
  gender?: string;

  @ApiProperty({ example: 'Phường 7, Quận Phú Nhuận, TP.HCM', required: false })
  @IsString()
  @IsOptional()
  currentAddress?: string;

  @ApiProperty({ example: ['Bốc xếp', 'Sự kiện', 'Phục vụ'], required: false })
  @IsArray()
  @IsOptional()
  skills?: string[];

  @ApiProperty({ example: ['van-chuyen', 'viec-nang'], required: false })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  preferredCategories?: string[];

  @ApiProperty({ example: 'B2', required: false })
  @IsString()
  @IsOptional()
  driverLicenseType?: string;

  @ApiProperty({ example: '790198012345', required: false })
  @IsString()
  @IsOptional()
  driverLicenseNumber?: string;

  @ApiProperty({ example: 'https://cdn.jobflash.vn/license-front.jpg', required: false })
  @IsString()
  @IsOptional()
  driverLicenseFrontUrl?: string;

  @ApiProperty({ example: 'https://cdn.jobflash.vn/license-back.jpg', required: false })
  @IsString()
  @IsOptional()
  driverLicenseBackUrl?: string;

  @ApiProperty({ example: '51C-888.99', required: false })
  @IsString()
  @IsOptional()
  vehiclePlateNumber?: string;

  @ApiProperty({ example: 'van', required: false })
  @IsString()
  @IsOptional()
  vehicleType?: string;

  @ApiProperty({ example: '123456/ĐKX', required: false })
  @IsString()
  @IsOptional()
  vehicleRegNumber?: string;

  @ApiProperty({ example: 'https://cdn.jobflash.vn/reg-front.jpg', required: false })
  @IsString()
  @IsOptional()
  vehicleRegFrontUrl?: string;

  @ApiProperty({ example: 'https://cdn.jobflash.vn/reg-back.jpg', required: false })
  @IsString()
  @IsOptional()
  vehicleRegBackUrl?: string;

  @ApiProperty({ example: 2, required: false })
  @IsNumber()
  @IsOptional()
  experienceYears?: number;

  @ApiProperty({ example: 'Thợ điện lạnh 4 năm kinh nghiệm, có đầy đủ máy khoan, đồng hồ đo áp suất', required: false })
  @IsString()
  @IsOptional()
  specialistBio?: string;

  @ApiProperty({ example: 'https://cdn.jobflash.vn/specialist-cert.jpg', required: false })
  @IsString()
  @IsOptional()
  specialistCertUrl?: string;

  @ApiProperty({ example: 'MBBank', required: false })
  @IsString()
  @IsOptional()
  bankName?: string;

  @ApiProperty({ example: '0912345678', required: false })
  @IsString()
  @IsOptional()
  bankAccountNumber?: string;

  @ApiProperty({ example: 'NGUYEN HOANG LONG', required: false })
  @IsString()
  @IsOptional()
  bankAccountHolder?: string;

  @ApiProperty({ example: 'Nguyễn Văn A', required: false })
  @IsString()
  @IsOptional()
  emergencyContactName?: string;

  @ApiProperty({ example: '0988777666', required: false })
  @IsString()
  @IsOptional()
  emergencyContactPhone?: string;

  @ApiProperty({ example: 'Bố ruột', required: false })
  @IsString()
  @IsOptional()
  emergencyContactRelation?: string;

  @ApiProperty({ example: 10.7924, required: false })
  @IsNumber()
  @IsOptional()
  latitude?: number;

  @ApiProperty({ example: 106.6835, required: false })
  @IsNumber()
  @IsOptional()
  longitude?: number;

  @ApiProperty({ example: true, required: false })
  @IsBoolean()
  @IsOptional()
  isOnline?: boolean;
}
