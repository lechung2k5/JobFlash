const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

// Nạp biến môi trường từ ../.env nếu có
const envPath = path.resolve(__dirname, '../../.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) {
      const k = m[1].trim();
      const v = m[2].trim().replace(/^["']|["']$/g, '');
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

const prisma = new PrismaClient();

async function main() {
  const phone = '0988888888';
  const categories = [
    'van-chuyen',
    've-sinh-don-dep',
    'viec-nang',
    'sua-chua',
    'phuc-vu',
    'cham-soc',
    'chuyen-mon',
    'khac',
  ];

  const user = await prisma.user.upsert({
    where: { phone },
    update: {
      fullName: 'Thợ Demo Web',
      address: 'Quận 1, TP. Hồ Chí Minh',
      activeRole: 'worker',
      status: 'ACTIVE',
    },
    create: {
      phone,
      fullName: 'Thợ Demo Web',
      address: 'Quận 1, TP. Hồ Chí Minh',
      role: 'BOTH',
      activeRole: 'worker',
      status: 'ACTIVE',
    },
  });

  await prisma.workerProfile.upsert({
    where: { userId: user.id },
    update: {
      isOnline: true,
      latitude: 10.7769,
      longitude: 106.7009,
      preferredCategories: categories,
    },
    create: {
      userId: user.id,
      isOnline: true,
      latitude: 10.7769,
      longitude: 106.7009,
      preferredCategories: categories,
    },
  });

  await prisma.userWallet.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      depositBalance: 500000,
    },
  });

  console.log('✅ Seeded Web Worker successfully! Phone:', user.phone);
}

main()
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
