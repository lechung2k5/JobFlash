import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      transactionOptions: {
        maxWait: 10000,
        timeout: 20000,
      },
    });
  }

  async onModuleInit() {
    try {
      await this.$connect();
      console.log('✅ Kết nối PostgreSQL (PostGIS) thành công.');
    } catch (error: any) {
      console.warn('⚠️ [Prisma] Chưa kết nối được PostgreSQL tại localhost:5499:', error.message);
      console.warn('💡 Gợi ý: Hãy bật Docker Desktop và chạy lệnh "docker compose up -d" nếu cần lưu Database.');
    }
  }

  async onModuleDestroy() {
    try {
      await this.$disconnect();
    } catch (_) {}
  }
}
