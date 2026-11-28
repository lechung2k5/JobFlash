/**
 * JOBFLASH - SEED DATA SCRIPT
 * Tạo 30 Người thuê (Requesters) + 20 Người thợ (Workers) đầy đủ trường (trừ avatarUrl)
 * + 1500 Đơn hàng phân bổ từ 01/09/2026 đến 28/11/2026 phục vụ thống kê Dashboard thực tế.
 *
 * Cách chạy:
 *   cd backend-api
 *   npm run seed:dashboard
 *   (hoặc: node prisma/seed-data.cjs)
 */

const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

// 1. Tự động nạp biến môi trường từ .env
const envPaths = [
  path.resolve(__dirname, '../../.env'),
  path.resolve(__dirname, '../.env'),
  path.resolve(process.cwd(), '.env'),
];

for (const p of envPaths) {
  if (fs.existsSync(p)) {
    const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^([^#][^=]+)=(.*)$/);
      if (m) {
        const k = m[1].trim();
        const v = m[2].trim().replace(/^["']|["']$/g, '');
        if (!process.env[k]) process.env[k] = v;
      }
    }
    break;
  }
}

const prisma = new PrismaClient();

// Danh sách họ tên thật phổ biến tại Việt Nam
const requesterNames = [
  'Nguyễn Văn An', 'Trần Thị Bích', 'Lê Minh Cường', 'Phạm Quốc Dũng', 'Hoàng Thu Giang',
  'Đặng Tuấn Hải', 'Vũ Mai Hương', 'Bùi Thế Kiên', 'Đỗ Lan Phương', 'Hồ Đức Minh',
  'Ngô Thanh Tùng', 'Dương Gia Bảo', 'Lý Khánh Linh', 'Đinh Hữu Phước', 'Trương Thảo Vy',
  'Lâm Quang Khải', 'Võ Mỹ Duyên', 'Phan Trọng Nghĩa', 'Hà Kim Ngân', 'Tạ Nhật Huy',
  'Châu Ngọc Hân', 'Lương Đình Trọng', 'Cao Thùy Trang', 'Mai Văn Toàn', 'Tạ Thanh Bình',
  'Quách Diệu Hoa', 'Thân Trọng Đạt', 'Diệp Cẩm Tú', 'Doãn Nhật Minh', 'Khổng Tú Quỳnh',
];

const workerNames = [
  'Trần Văn Hùng', 'Nguyễn Đình Trọng', 'Lê Thanh Sơn', 'Phạm Văn Long', 'Võ Quốc Cường',
  'Đặng Hữu Tài', 'Hoàng Đức Nam', 'Bùi Văn Thành', 'Đỗ Quang Vinh', 'Hồ Văn Dũng',
  'Ngô Tiến Đạt', 'Dương Văn Quyết', 'Lý Thanh Bình', 'Đinh Trọng Tấn', 'Trương Đình Luật',
  'Lâm Văn Phong', 'Phan Bá Hưng', 'Hà Văn Toản', 'Tạ Minh Vương', 'Châu Khắc Tiệp',
];

// Danh sách địa chỉ thực tế tại các quận huyện TP. Hồ Chí Minh
const hcmAddresses = [
  { address: '123 Lê Lợi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh', lat: 10.7731, lng: 106.7008 },
  { address: '45 Nam Kỳ Khởi Nghĩa, Phường Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh', lat: 10.7825, lng: 106.6912 },
  { address: '88 Nguyễn Tri Phương, Phường 7, Quận 5, TP. Hồ Chí Minh', lat: 10.7548, lng: 106.6669 },
  { address: '210 Nguyễn Thị Thập, Phường Tân Quy, Quận 7, TP. Hồ Chí Minh', lat: 10.7381, lng: 106.7125 },
  { address: '15 Ba Tháng Hai, Phường 11, Quận 10, TP. Hồ Chí Minh', lat: 10.7719, lng: 106.6734 },
  { address: '72 Bạch Đằng, Phường 24, Quận Bình Thạnh, TP. Hồ Chí Minh', lat: 10.8032, lng: 106.7056 },
  { address: '34 Phan Xích Long, Phường 2, Quận Phú Nhuận, TP. Hồ Chí Minh', lat: 10.7963, lng: 106.6874 },
  { address: '56 Cộng Hòa, Phường 13, Quận Tân Bình, TP. Hồ Chí Minh', lat: 10.8015, lng: 106.6492 },
  { address: '102 Quang Trung, Phường 10, Quận Gò Vấp, TP. Hồ Chí Minh', lat: 10.8351, lng: 106.6648 },
  { address: '89 Võ Văn Ngân, Phường Linh Chiểu, TP. Thủ Đức, TP. Hồ Chí Minh', lat: 10.8504, lng: 106.7645 },
  { address: '142 Sư Vạn Hạnh, Phường 12, Quận 10, TP. Hồ Chí Minh', lat: 10.7758, lng: 106.6682 },
  { address: '25 Lý Thường Kiệt, Phường 7, Quận Tân Bình, TP. Hồ Chí Minh', lat: 10.7884, lng: 106.6559 },
  { address: '68 Hoàng Văn Thụ, Phường 9, Quận Phú Nhuận, TP. Hồ Chí Minh', lat: 10.7997, lng: 106.6781 },
  { address: '315 Huỳnh Tấn Phát, Phường Tân Thuận Đông, Quận 7, TP. Hồ Chí Minh', lat: 10.7492, lng: 106.7265 },
  { address: '17 Điện Biên Phủ, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh', lat: 10.7891, lng: 106.6998 },
  { address: '90 Cách Mạng Tháng Tám, Phường 7, Quận 3, TP. Hồ Chí Minh', lat: 10.7786, lng: 106.6853 },
  { address: '52 Nguyễn Oanh, Phường 7, Quận Gò Vấp, TP. Hồ Chí Minh', lat: 10.8312, lng: 106.6789 },
  { address: '78 Trường Chinh, Phường Tây Thạnh, Quận Tân Phú, TP. Hồ Chí Minh', lat: 10.8124, lng: 106.6315 },
  { address: '42 Lê Văn Sỹ, Phường 14, Quận 3, TP. Hồ Chí Minh', lat: 10.7899, lng: 106.6775 },
  { address: '110 Đỗ Xuân Hợp, Phường Phước Long B, TP. Thủ Đức, TP. Hồ Chí Minh', lat: 10.8198, lng: 106.7724 },
];

// Danh mục 8 nhóm ngành nghề chuẩn App JobFlash kèm công việc mẫu
const categoriesData = [
  {
    category: 'van-chuyen',
    name: 'Vận chuyển',
    titles: [
      'Chở tủ lạnh từ Q1 sang Bình Thạnh xe bán tải',
      'Giao kiện hàng tài liệu hỏa tốc trong 45 phút',
      'Chở đồ chuyển phòng trọ sinh viên xe ba gác',
      'Ship thùng linh kiện điện tử cồng kềnh',
      'Chuyển máy giặt và đệm cao su sang căn hộ mới',
      'Chở bàn ghế sofa phòng khách bằng xe van',
      'Vận chuyển 15 thùng gốm sứ mỹ nghệ an toàn',
      'Giao gấp hợp đồng kinh doanh cho đối tác',
    ],
    wageRange: [180000, 650000],
  },
  {
    category: 'sua-chua',
    name: 'Sửa chữa & Cứu hộ',
    titles: [
      'Sửa đường ống nước bồn rửa chén bị rò rỉ ngấm tường',
      'Thay mới aptomat chống giật và 4 ổ cắm điện âm tường',
      'Bảo dưỡng, nạp gas và vệ sinh máy lạnh Inverter',
      'Cứu hộ xe máy ngập nước chết máy dọc đường',
      'Thay vòi sen tắm đứng và van khóa nước tổng',
      'Sửa quạt trần rung lắc và thay tụ điều khiển',
      'Xử lý chập điện tầng lửng mất điện đột ngột',
      'Sửa khóa cửa tay gạt phòng ngủ bị kẹt then',
    ],
    wageRange: [150000, 850000],
  },
  {
    category: 've-sinh-don-dep',
    name: 'Vệ sinh dọn dẹp',
    titles: [
      'Tổng dọn dẹp vệ sinh căn hộ 2 phòng ngủ 70m2',
      'Giặt sâu sofa nỉ và khử mùi thảm phòng khách',
      'Lau dọn văn phòng công ty 120m2 cuối tuần',
      'Vệ sinh toàn diện nhà tắm, tẩy cặn vôi kính',
      'Dọn dẹp nhà sau cải tạo sơn sửa xong xuôi',
      'Lau chùi cửa kính mặt ngoài và ban công căn hộ',
      'Vệ sinh máy hút mùi và làm sạch dầu mỡ bếp ăn',
      'Dọn nhà theo giờ chuẩn bị đón người thân',
    ],
    wageRange: [200000, 750000],
  },
  {
    category: 'viec-nang',
    name: 'Bốc vác & Việc nặng',
    titles: [
      'Bốc vác 30 bao xi măng và cát lên tầng 3',
      'Khuân vác tủ gỗ sồi nặng 100kg lên lầu 2',
      'Hỗ trợ bốc xếp 50 thùng sơn nước vào kho',
      'Khiêng hạ 4 chậu cây cảnh bonsai lớn vào sân',
      'Tháo dỡ giường tủ gỗ công nghiệp chuyển đi',
      'Bốc dỡ hàng nông sản từ xe tải xuống kho lạnh',
      'Khuân vác chuyển vật tư cơ khí nặng tầng trệt',
      'Phụ chuyển nhà bốc vác đồ nặng trong 3 tiếng',
    ],
    wageRange: [250000, 900000],
  },
  {
    category: 'phuc-vu',
    name: 'Phục vụ sự kiện / F&B',
    titles: [
      'Phục vụ bưng bê tiệc sinh nhật gia đình 4 tiếng',
      'Phụ bếp nhặt rau thái thịt tiệc đám cưới',
      'Phục vụ bàn quán ăn giờ cao điểm buổi tối',
      'Rửa bát dọn dẹp sau tiệc liên hoan 5 mâm',
      'Hỗ trợ bưng trà nước tiếp khách hội thảo',
      'Phục vụ tiệc BBQ ngoài trời tại biệt thự',
    ],
    wageRange: [160000, 500000],
  },
  {
    category: 'cham-soc',
    name: 'Chăm sóc & Trông nom',
    titles: [
      'Chăm sóc và dắt chó đi dạo công viên 2 tiếng',
      'Trông coi thú cưng tại nhà theo giờ cuối tuần',
      'Chăm sóc cây cảnh tưới nước tỉa cành sân thượng',
      'Hỗ trợ phụ người lớn tuổi đi dạo và trò chuyện',
      'Trông nhà và cho mèo ăn trong ngày chủ nhật',
    ],
    wageRange: [150000, 450000],
  },
  {
    category: 'chuyen-mon',
    name: 'Kỹ thuật & Chuyên môn',
    titles: [
      'Lắp đặt hệ thống 4 mắt camera an ninh Full HD',
      'Bấm đầu dây và đi lại hệ thống mạng LAN văn phòng',
      'Lắp đặt giá treo tivi 65 inch lên tường thạch cao',
      'Khảo sát và đấu nối tủ điện 3 pha công xưởng',
      'Cài đặt router Wi-Fi Mesh phủ sóng 3 tầng nhà',
    ],
    wageRange: [300000, 1200000],
  },
  {
    category: 'khac',
    name: 'Dịch vụ theo yêu cầu',
    titles: [
      'Xếp hàng lấy số khám bệnh sớm tại bệnh viện',
      'Hỗ trợ mua sắm vật tư điện nước theo danh sách',
      'Setup bàn ghế và dựng backdrop hội chợ sinh viên',
      'Trông coi gian hàng hội chợ triển lãm 1 buổi',
    ],
    wageRange: [150000, 400000],
  },
];

const customerReviewComments = [
  'Thợ làm việc rất tận tâm, đúng giờ và cẩn thận!',
  'Đồ nghề chuyên nghiệp, làm việc nhanh gọn và sạch sẽ.',
  'Rất hài lòng, thợ vui vẻ thân thiện, chắc chắn sẽ ủng hộ tiếp.',
  'Dịch vụ hỏa tốc tuyệt vời, tìm thợ có ngay trong 15 phút.',
  'Thợ có tay nghề cao, xử lý sự cố rất chuẩn xác và trung thực.',
  'Giá cả minh bạch, không phát sinh chi phí, đánh giá 5 sao!',
  'Nhanh nhẹn, đúng hẹn, hỗ trợ nhiệt tình ngoài mong đợi.',
  'Thợ lịch sự, trang phục gọn gàng, thái độ phục vụ rất tốt.',
];

// Helper sinh số nguyên ngẫu nhiên
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Helper chọn phần tử ngẫu nhiên
function pickOne(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Helper sinh ngày ngẫu nhiên giữa 2 mốc
function randomDate(start, end) {
  const date = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  return date;
}

async function main() {
  console.log('\n=============================================================');
  console.log('🚀 BẮT ĐẦU SEED DỮ LIỆU JOBFLASH: 50 USERS & 1500 ORDERS');
  console.log('=============================================================');

  // 1. Dọn dữ liệu seed cũ nếu đã từng chạy (giữ lại 2 tài khoản demo chính)
  console.log('\n🧹 Đang kiểm tra và dọn dẹp các tài khoản seed mẫu cũ...');
  const oldSeedRequesters = await prisma.user.findMany({
    where: { phone: { startsWith: '09010000' } },
    select: { id: true },
  });
  const oldSeedWorkers = await prisma.user.findMany({
    where: { phone: { startsWith: '09020000' } },
    select: { id: true },
  });

  const oldUserIds = [...oldSeedRequesters, ...oldSeedWorkers].map((u) => u.id);
  if (oldUserIds.length > 0) {
    console.log(`   -> Phát hiện ${oldUserIds.length} tài khoản seed cũ. Đang dọn dẹp cascading...`);
    // Xóa jobs và liên quan do các user này tạo
    await prisma.job.deleteMany({
      where: { requesterId: { in: oldUserIds } },
    });
    // Xóa user (prisma cascade sẽ xóa workerProfile, wallet, assignments...)
    await prisma.user.deleteMany({
      where: { id: { in: oldUserIds } },
    });
    console.log('   -> Đã làm sạch dữ liệu cũ an toàn.');
  }

  // 2. Tạo 30 Người thuê việc (Requesters)
  console.log('\n👤 1/3. Đang tạo 30 Người thuê việc (Requesters)...');
  const createdRequesters = [];
  for (let i = 0; i < 30; i++) {
    const fullName = requesterNames[i] || `Khách hàng ${i + 1}`;
    const phone = `09010000${(i + 1).toString().padStart(2, '0')}`;
    const email = `requester.${phone}@jobflash.vn`;
    const loc = hcmAddresses[i % hcmAddresses.length];
    const isMale = i % 2 === 0;

    const user = await prisma.user.create({
      data: {
        phone,
        fullName,
        email,
        address: loc.address,
        gender: isMale ? 'MALE' : 'FEMALE',
        dateOfBirth: new Date(1985 + (i % 15), (i % 12), (i % 28) + 1),
        role: 'REQUESTER',
        activeRole: 'requester',
        status: 'ACTIVE',
        avatarUrl: null, // Yêu cầu: trừ ảnh đại diện
        wallet: {
          create: {
            depositBalance: randInt(200000, 3500000),
            debtBalance: 0,
            debtLimit: 200000,
          },
        },
      },
    });
    createdRequesters.push(user);
  }
  console.log(`   ✅ Đã tạo thành công 30 Người thuê (SĐT từ 0901000001 -> 0901000030)`);

  // 3. Tạo 20 Người thợ (Workers)
  console.log('\n🔧 2/3. Đang tạo 20 Người thợ (Workers) đầy đủ hồ sơ eKYC...');
  const createdWorkers = [];
  for (let i = 0; i < 20; i++) {
    const fullName = workerNames[i] || `Thợ Chuyên Nghiệp ${i + 1}`;
    const phone = `09020000${(i + 1).toString().padStart(2, '0')}`;
    const email = `worker.${phone}@jobflash.vn`;
    const loc = hcmAddresses[(i + 5) % hcmAddresses.length];

    const bankList = ['Vietcombank', 'MB Bank Quân Đội', 'Techcombank', 'ACB', 'VietinBank', 'BIDV'];
    const selectedBank = pickOne(bankList);
    const idCard = `0790950000${(i + 1).toString().padStart(2, '0')}`;

    const user = await prisma.user.create({
      data: {
        phone,
        fullName,
        email,
        address: loc.address,
        gender: 'MALE',
        dateOfBirth: new Date(1982 + (i % 18), (i % 12), (i % 28) + 1),
        role: 'WORKER',
        activeRole: 'worker',
        status: 'ACTIVE',
        avatarUrl: null, // Yêu cầu: trừ ảnh đại diện
        wallet: {
          create: {
            depositBalance: randInt(350000, 4800000),
            earningsBalance: randInt(0, 550000),
            debtBalance: randInt(0, 75000),
            debtLimit: 200000,
          },
        },
        workerProfile: {
          create: {
            idCardNumber: idCard,
            idCardIssueDate: new Date('2021-05-15'),
            idCardIssuePlace: 'Cục Cảnh sát Quản lý hành chính về trật tự xã hội',
            dateOfBirth: new Date(1982 + (i % 18), (i % 12), (i % 28) + 1),
            gender: 'MALE',
            permanentAddress: loc.address,
            currentAddress: loc.address,
            skills: [
              'Sửa chữa & Cứu hộ điện nước',
              'Vận chuyển hỏa tốc & Bốc vác',
              'Vệ sinh dọn dẹp nhà cửa',
              'Lắp đặt thiết bị kỹ thuật chuyên môn',
            ],
            preferredCategories: [
              'van-chuyen',
              'sua-chua',
              've-sinh-don-dep',
              'viec-nang',
              'phuc-vu',
              'cham-soc',
              'chuyen-mon',
              'khac',
            ],
            experienceYears: randInt(3, 12),
            specialistBio: `Thợ trưởng JobFlash chuyên nghiệp, có hơn ${randInt(3, 10)} năm kinh nghiệm. Đầy đủ trang thiết bị đồ nghề chuyên dụng, làm việc uy tín, trách nhiệm.`,
            driverLicenseType: i % 3 === 0 ? 'B2' : 'A1',
            driverLicenseNumber: `7901234500${(i + 1).toString().padStart(2, '0')}`,
            vehiclePlateNumber: `59-${pickOne(['S1', 'S2', 'X3', 'D2', 'P1', 'B1'])} ${randInt(100, 999)}.${randInt(10, 99)}`,
            vehicleType: i % 3 === 0 ? 'pickup' : 'bike',
            vehicleRegNumber: `123450${(i + 1).toString().padStart(2, '0')}`,
            bankName: selectedBank,
            bankAccountNumber: `10${randInt(10000000, 99999999)}`,
            bankAccountHolder: fullName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(),
            emergencyContactName: 'Người thân liên hệ khẩn cấp',
            emergencyContactPhone: `09090000${(i + 1).toString().padStart(2, '0')}`,
            emergencyContactRelation: pickOne(['Vợ', 'Mẹ', 'Anh trai']),
            latitude: loc.lat + (Math.random() - 0.5) * 0.02,
            longitude: loc.lng + (Math.random() - 0.5) * 0.02,
            isOnline: i < 12, // 12 thợ đang online, 8 thợ offline
            ratingAvg: Number((4.75 + Math.random() * 0.25).toFixed(1)),
            totalCompletedJobs: 0,
            completionRate: 100.0,
          },
        },
      },
    });
    createdWorkers.push(user);
  }
  console.log(`   ✅ Đã tạo thành công 20 Người thợ (SĐT từ 0902000001 -> 0902000020)`);

  // 4. Tạo 1500 Đơn hàng phân bổ ngẫu nhiên từ 01/09/2026 đến 28/11/2026
  console.log('\n📦 3/3. Đang tạo 1500 Đơn hàng thực tế chia đều cho 30 khách & 20 thợ...');
  const startDate = new Date('2026-09-01T07:00:00.000Z');
  const now = new Date('2026-11-28T21:00:00.000Z');

  const totalOrdersToCreate = 1500;
  const workerJobCounts = {};
  createdWorkers.forEach((w) => { workerJobCounts[w.id] = 0; });

  // Gom các batch để ghi DB nhanh
  const jobsData = [];
  const assignmentsData = [];
  const debtLogsData = [];

  for (let i = 0; i < totalOrdersToCreate; i++) {
    const requester = pickOne(createdRequesters);
    const worker = pickOne(createdWorkers);
    const catObj = pickOne(categoriesData);
    const title = pickOne(catObj.titles);
    const loc = pickOne(hcmAddresses);

    // Phân bổ thời gian: từ 01/09/2026 đến 28/11/2026
    const createdAt = randomDate(startDate, now);
    const isToday = createdAt.toISOString().startsWith('2026-11-28');

    // Xác định trạng thái
    let status = 'COMPLETED';
    let assignmentStatus = 'COMPLETED';

    if (isToday) {
      const randToday = Math.random();
      if (randToday < 0.25) {
        status = 'ONDUTY';
        assignmentStatus = 'IN_PROGRESS';
      } else if (randToday < 0.4) {
        status = 'FINDING_WORKERS';
        assignmentStatus = null;
      } else if (randToday < 0.48) {
        status = 'CANCELLED';
        assignmentStatus = 'CANCELLED';
      } else {
        status = 'COMPLETED';
        assignmentStatus = 'COMPLETED';
      }
    } else {
      // Đơn quá khứ (T9, T10, T11 trước hôm nay): 93% hoàn thành, 7% hủy
      if (Math.random() < 0.07) {
        status = 'CANCELLED';
        assignmentStatus = Math.random() < 0.5 ? 'CANCELLED' : null;
      } else {
        status = 'COMPLETED';
        assignmentStatus = 'COMPLETED';
      }
    }

    // Tiền công
    const rawWage = randInt(catObj.wageRange[0], catObj.wageRange[1]);
    const wagePerWorker = Math.round(rawWage / 10000) * 10000; // Làm tròn chục ngàn
    const workersNeeded = 1;
    const totalWage = wagePerWorker * workersNeeded;

    // Phương thức thanh toán
    const payRoll = Math.random();
    const paymentMethod = payRoll < 0.65 ? 'CASH' : payRoll < 0.95 ? 'WALLET' : 'CARD';

    const jobId = `job_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 7)}`;

    jobsData.push({
      id: jobId,
      requesterId: requester.id,
      title,
      category: catObj.category,
      description: `Yêu cầu dịch vụ ${catObj.name}: ${title}. Đảm bảo đúng hẹn, an toàn và chuyên nghiệp.`,
      paymentMethod,
      workersNeeded,
      workersAccepted: status === 'FINDING_WORKERS' ? 0 : 1,
      wageType: 'PACKAGE',
      wagePerWorker,
      totalWage,
      latitude: loc.lat + (Math.random() - 0.5) * 0.015,
      longitude: loc.lng + (Math.random() - 0.5) * 0.015,
      address: loc.address,
      status,
      createdAt,
      updatedAt: createdAt,
    });

    // Nếu có thợ nhận việc
    if (assignmentStatus && assignmentStatus !== null) {
      const startedAt = new Date(createdAt.getTime() + randInt(15, 30) * 60000);
      const completedAt =
        assignmentStatus === 'COMPLETED'
          ? new Date(startedAt.getTime() + randInt(30, 180) * 60000)
          : null;

      const hasRating = assignmentStatus === 'COMPLETED' && Math.random() < 0.85;
      const rating = hasRating ? (Math.random() < 0.8 ? 5 : 4) : null;
      const ratingComment = hasRating ? pickOne(customerReviewComments) : null;
      const ratedAt = completedAt ? new Date(completedAt.getTime() + 10 * 60000) : null;

      assignmentsData.push({
        id: `asg_${jobId}`,
        jobId,
        workerId: worker.id,
        status: assignmentStatus,
        startedAt,
        completedAt,
        rating,
        ratingComment,
        ratedAt,
        createdAt,
        updatedAt: completedAt || startedAt,
      });

      if (assignmentStatus === 'COMPLETED') {
        workerJobCounts[worker.id] = (workerJobCounts[worker.id] || 0) + 1;

        // Ghi nhận 10% hoa hồng nền tảng
        const commissionAmount = Math.round(totalWage * 0.1);
        debtLogsData.push({
          id: `debt_${jobId}`,
          userId: worker.id,
          jobId,
          jobTotalWage: totalWage,
          commissionAmount,
          paymentMethod,
          status: 'PAID',
          createdAt: completedAt || createdAt,
        });
      }
    }
  }

  // 5. Thực hiện Batch Insert để đạt tốc độ tối đa
  console.log(`   -> Đang ghi 1500 Jobs vào database theo các mẻ (batch 300)...`);
  const chunkSize = 300;
  for (let c = 0; c < jobsData.length; c += chunkSize) {
    const chunk = jobsData.slice(c, c + chunkSize);
    await prisma.job.createMany({ data: chunk });
  }

  console.log(`   -> Đang ghi ${assignmentsData.length} JobAssignments vào database...`);
  for (let c = 0; c < assignmentsData.length; c += chunkSize) {
    const chunk = assignmentsData.slice(c, c + chunkSize);
    await prisma.jobAssignment.createMany({ data: chunk });
  }

  console.log(`   -> Đang ghi ${debtLogsData.length} DebtLogs (Hoa hồng 10%) vào database...`);
  for (let c = 0; c < debtLogsData.length; c += chunkSize) {
    const chunk = debtLogsData.slice(c, c + chunkSize);
    await prisma.debtLog.createMany({ data: chunk });
  }

  // Cập nhật số đơn hoàn thành cho từng Worker
  console.log(`   -> Đang cập nhật chỉ số totalCompletedJobs cho 20 thợ...`);
  for (const worker of createdWorkers) {
    const totalDone = workerJobCounts[worker.id] || 0;
    await prisma.workerProfile.update({
      where: { userId: worker.id },
      data: { totalCompletedJobs: totalDone },
    });
  }

  // Thống kê kiểm tra sau khi seed
  const [totalJobsInDb, completedJobsInDb, totalUsersInDb] = await Promise.all([
    prisma.job.count(),
    prisma.job.count({ where: { status: 'COMPLETED' } }),
    prisma.user.count(),
  ]);

  console.log('\n=============================================================');
  console.log('🎉 SEED DỮ LIỆU HOÀN TẤT THÀNH CÔNG RỰC RỠ!');
  console.log(`📊 Tổng số Người dùng hiện tại : ${totalUsersInDb} tài khoản`);
  console.log(`   - 30 Người thuê việc mới tạo: SĐT 0901000001 -> 0901000030`);
  console.log(`   - 20 Người thợ mới tạo     : SĐT 0902000001 -> 0902000020`);
  console.log(`📦 Tổng số Đơn hàng trong DB  : ${totalJobsInDb} đơn`);
  console.log(`   - Đơn hoàn thành (COMPLETED): ${completedJobsInDb} đơn`);
  console.log(`   - Phân bổ đều từ Tháng 9/2026 đến 28/11/2026`);
  console.log('=============================================================\n');
}

main()
  .catch((err) => {
    console.error('❌ Lỗi thực thi Seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
