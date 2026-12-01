import React from 'react';
import {
  Zap,
  MapPin,
  ShieldCheck,
  PhoneCall,
  Lock,
  Wallet,
  RefreshCw,
  Database,
  Layers,
  Smartphone,
  Server,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Rocket,
  ArrowRight,
  Users,
  Briefcase,
  LayoutDashboard,
} from 'lucide-react';
import { TechLogos } from './TechLogos';

interface IntroLandingPageProps {
  onGoToAdmin: () => void;
}

const TECH_GROUPS = [
  {
    title: 'Mobile App (mobile-app)',
    subtitle: 'Ứng dụng đa nền tảng cho Người thuê & Thợ',
    items: [
      { name: 'React Native 0.88', role: 'Cross-platform Mobile UI', icon: TechLogos.react },
      { name: 'Expo ~58 & Router', role: 'File-based Navigation & Build', icon: TechLogos.expo },
      { name: 'TypeScript', role: 'Strict Type Safety', icon: TechLogos.typescript },
      { name: 'Zustand', role: 'Auth, Theme & Tracking State', icon: TechLogos.zustand },
      { name: 'Goong Maps + MapLibre', role: 'Vector Tiles, Autocomplete, Route', icon: TechLogos.goong },
      { name: 'WebRTC P2P', role: 'Gọi thoại miễn phí không lộ SĐT', icon: TechLogos.webrtc },
    ],
  },
  {
    title: 'Backend API & Realtime (backend-api)',
    subtitle: 'Xử lý nghiệp vụ, điều phối & khóa giao dịch',
    items: [
      { name: 'NestJS', role: 'Modular Enterprise Backend', icon: TechLogos.nestjs },
      { name: 'Prisma ORM', role: 'ACID Transaction & Row Lock', icon: TechLogos.prisma },
      { name: 'PostgreSQL + PostGIS', role: 'Spatial DB & Haversine Dispatch', icon: TechLogos.postgres },
      { name: 'Supabase', role: 'Cloud PostgreSQL Production Host', icon: TechLogos.supabase },
      { name: 'Redis 7', role: 'Geohash Cache & Pub/Sub', icon: TechLogos.redis },
      { name: 'Socket.io', role: 'Realtime Tracking, Chat & Signal', icon: TechLogos.socketio },
      { name: 'Docker Compose', role: 'Đóng gói DB & Cache đồng bộ', icon: TechLogos.docker },
    ],
  },
  {
    title: 'Web Admin Dashboard (web-admin)',
    subtitle: 'Cổng điều hành, duyệt KYC & thống kê GMV',
    items: [
      { name: 'React 18', role: 'Component-based Admin SPA', icon: TechLogos.react },
      { name: 'Vite', role: 'Fast Bundler & Dev Server', icon: TechLogos.vite },
      { name: 'Tailwind CSS', role: 'Liquid Glass Design System', icon: TechLogos.tailwind },
      { name: 'TypeScript', role: 'Type-safe API Mapping', icon: TechLogos.typescript },
      { name: 'Socket.io Client', role: 'Cập nhật admin_room tức thời', icon: TechLogos.socketio },
    ],
  },
];

const CATEGORIES = [
  'Vận chuyển & Dọn nhà',
  'Vệ sinh & Dọn dẹp',
  'Bốc xếp & Việc nặng',
  'Sửa chữa điện nước',
  'Phục vụ & Sự kiện',
  'Chăm sóc người thân',
  'Thợ kỹ thuật chuyên môn',
  'Việc làm linh hoạt khác',
];

const LIFECYCLE = [
  { step: '01', title: 'Tạo đơn', code: 'FINDING_WORKERS', desc: 'Chọn danh mục, vị trí bản đồ Goong, số thợ, giá & thanh toán.' },
  { step: '02', title: 'Nhận đơn', code: 'ONDUTY / ASSIGNED', desc: 'Phát sóng thợ gần nhất; khóa hàng FOR UPDATE khi bấm nhận.' },
  { step: '03', title: 'Di chuyển', code: 'ON_THE_WAY → ARRIVED', desc: 'Thợ đi theo chỉ đường Goong; khách xem GPS realtime.' },
  { step: '04', title: 'Thực hiện', code: 'IN_PROGRESS', desc: 'Thợ làm việc, chụp ảnh nhận hàng (nếu là đơn vận chuyển).' },
  { step: '05', title: 'Nghiệm thu', code: 'COMPLETED', desc: 'Chụp ảnh kết quả; cộng 90% ví hoặc ghi nợ 10% phí.' },
  { step: '06', title: 'Đánh giá', code: 'RATING & REVIEW', desc: 'Người thuê xem ảnh nghiệm thu, chấm 1–5★ cập nhật uy tín.' },
];

const DB_GROUPS = [
  {
    tag: '01 • Tài khoản & KYC',
    tables: ['users (tài khoản, vai trò, trạng thái)', 'worker_profiles (CCCD, KYC, tọa độ, rating, loại xe)'],
  },
  {
    tag: '02 • Đơn việc & Phân bổ',
    tables: ['jobs (danh mục, vị trí, số thợ, thù lao, trạng thái)', 'job_assignments (unique jobId+workerId, ảnh nhận/nghiệm thu)'],
  },
  {
    tag: '03 • Ví & Công nợ',
    tables: ['user_wallets (depositBalance, earningsBalance, debtBalance)', 'wallet_transactions (nạp/rút)', 'debt_logs (hoa hồng 10%)'],
  },
  {
    tag: '04 • Tương tác & Hệ thống',
    tables: ['messages (chat 1-1)', 'support_tickets (khiếu nại)', 'vouchers (mã giảm giá)'],
  },
];

export const IntroLandingPage: React.FC<IntroLandingPageProps> = ({ onGoToAdmin }) => {
  return (
    <div className="min-h-screen bg-[#050814] text-slate-100 relative overflow-x-hidden">
      {/* Ambient Liquid Mesh Orbs (khớp style Web Admin) */}
      <div className="fixed -top-24 -left-24 w-[520px] h-[520px] bg-sky-500/15 rounded-full blur-[150px] pointer-events-none" />
      <div className="fixed top-1/3 -right-24 w-[520px] h-[520px] bg-indigo-500/15 rounded-full blur-[160px] pointer-events-none" />
      <div className="fixed bottom-0 left-1/3 w-[480px] h-[480px] bg-cyan-500/10 rounded-full blur-[150px] pointer-events-none" />

      {/* Sticky Frosted Glass Header */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#050814]/75 backdrop-blur-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/25 shadow-lg shadow-sky-500/20">
              <img src="/logo.png" alt="JobFlash" className="w-full h-full object-cover" />
            </div>
            <div>
              <div className="text-base font-black tracking-tight text-white flex items-center gap-1.5">
                JobFlash <span className="text-sky-400">Presentation</span>
              </div>
              <div className="text-[11px] text-slate-400 hidden sm:block">
                Báo cáo Đồ án • Realtime On-Demand Gig Platform
              </div>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <a href="#chuong-1" className="px-3 py-1.5 rounded-xl hover:bg-white/10 hover:text-white transition">01. Giới thiệu</a>
            <a href="#chuong-2" className="px-3 py-1.5 rounded-xl hover:bg-white/10 hover:text-white transition">02. Công nghệ</a>
            <a href="#chuong-3" className="px-3 py-1.5 rounded-xl hover:bg-white/10 hover:text-white transition">03. Thiết kế</a>
            <a href="#chuong-4" className="px-3 py-1.5 rounded-xl hover:bg-white/10 hover:text-white transition">04. Triển khai</a>
            <a href="#chuong-5" className="px-3 py-1.5 rounded-xl hover:bg-white/10 hover:text-white transition">05. Kết luận</a>
          </nav>

          <button
            onClick={onGoToAdmin}
            className="liquid-btn-primary px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <span>Cổng Admin</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-20 relative z-10">
        {/* HERO SECTION */}
        <section className="glass-card-glow rounded-3xl p-8 sm:p-12 relative overflow-hidden">
          <div className="inline-flex items-center gap-2 glass-pill px-3.5 py-1.5 rounded-full text-xs font-bold text-sky-300 mb-6">
            <Zap className="w-3.5 h-3.5 text-sky-400" />
            <span>BÁO CÁO ĐỒ ÁN • MÔ HÌNH ĐIỀU PHỐI THỢ HỎA TỐC</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight max-w-4xl">
            JobFlash — Nền tảng Kết nối{' '}
            <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-indigo-400 bg-clip-text text-transparent">
              Thợ & Việc làm Tức thì
            </span>
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            Kết nối người thuê (Requester) và thợ kỹ thuật/lao động tự do (Worker) theo mô hình{' '}
            <strong className="text-white">On-Demand 30–60 phút</strong>: định vị Goong Maps, phát sóng đơn realtime qua Socket.io,
            khóa tranh chấp mức PostgreSQL, nghiệm thu bằng ảnh và gọi thoại WebRTC P2P ngay trong ứng dụng.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8">
            {[
              { label: 'Danh mục dịch vụ', value: '08 ngành nghề' },
              { label: 'Phân hệ hệ thống', value: 'Mobile • API • Admin' },
              { label: 'Thiết kế CSDL', value: '10 Bảng lõi' },
              { label: 'Thời gian có mặt', value: '30 – 60 phút' },
            ].map((stat) => (
              <div key={stat.label} className="liquid-subcard rounded-2xl p-4">
                <div className="text-xs text-slate-400">{stat.label}</div>
                <div className="text-lg sm:text-xl font-black text-sky-300 mt-1">{stat.value}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 mt-8">
            <a
              href="#chuong-2"
              className="liquid-btn-primary px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold text-white inline-flex items-center gap-2"
            >
              <span>Xem Kiến trúc & Công nghệ</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="#chuong-3"
              className="glass-pill px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold text-slate-200 hover:bg-white/15 transition inline-flex items-center gap-2"
            >
              <span>Cơ chế kỹ thuật lõi</span>
            </a>
          </div>
        </section>

        {/* CHƯƠNG 1: GIỚI THIỆU */}
        <section id="chuong-1" className="space-y-8 scroll-mt-24">
          <SectionHeader
            chapter="01 • GIỚI THIỆU"
            title="Vấn đề đặt ra & Giải pháp JobFlash"
            desc="Giải quyết bài toán tìm thợ gấp, minh bạch chi phí và theo dõi an toàn tại hiện trường."
          />

          <div className="grid md:grid-cols-3 gap-5">
            {[
              {
                num: '01',
                title: 'Khó tìm thợ gấp tức thì',
                desc: 'Khi hỏng điện nước, dọn nhà hay bốc xếp gấp, việc gọi hỏi truyền thống tốn nhiều thời gian và không biết thợ nào đang rảnh gần mình.',
              },
              {
                num: '02',
                title: 'Thiếu minh bạch giá & KYC',
                desc: 'Thỏa thuận miệng dễ phát sinh hét giá, không có xác minh danh tính thợ và thiếu hình ảnh bằng chứng nghiệm thu.',
              },
              {
                num: '03',
                title: 'Trải nghiệm kết nối rời rạc',
                desc: 'Không theo dõi được vị trí thợ đang di chuyển trên bản đồ, phải lộ số điện thoại cá nhân khi liên hệ.',
              },
            ].map((item) => (
              <div key={item.num} className="liquid-glass rounded-3xl p-6">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/30 text-rose-300 font-black text-xs mb-4">
                  {item.num}
                </span>
                <h3 className="text-lg font-bold text-white mb-2">{item.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: MapPin, title: 'Điều phối bán kính', desc: 'Tính khoảng cách Haversine ưu tiên đúng ngành nghề và phát sóng ngay tới 15 thợ gần nhất.' },
              { icon: Zap, title: 'Gợi ý thù lao & Voucher', desc: 'Tự động tính giá tham khảo theo khối lượng công việc và hỗ trợ áp mã giảm giá.' },
              { icon: ShieldCheck, title: 'KYC & Nghiệm thu ảnh', desc: 'Duyệt CCCD thợ trên Admin; bắt buộc chụp ảnh hoàn tất công việc để đối chiếu.' },
              { icon: PhoneCall, title: 'GPS & WebRTC trong app', desc: 'Theo dõi thợ trên bản đồ Goong, chat 1-1 và gọi thoại P2P không lộ số điện thoại.' },
            ].map((sol) => (
              <div key={sol.title} className="glass-panel rounded-3xl p-5">
                <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300 mb-3">
                  <sol.icon className="w-5 h-5" />
                </div>
                <h4 className="text-base font-bold text-white mb-1.5">{sol.title}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{sol.desc}</p>
              </div>
            ))}
          </div>

          <div className="liquid-glass rounded-3xl p-6">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-300 mb-3">
              8 Danh mục dịch vụ cốt lõi trên ứng dụng
            </div>
            <div className="flex flex-wrap gap-2.5">
              {CATEGORIES.map((cat) => (
                <span key={cat} className="glass-pill px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-200">
                  {cat}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* CHƯƠNG 2: CƠ SỞ LÝ THUYẾT & LOGO CÔNG NGHỆ */}
        <section id="chuong-2" className="space-y-8 scroll-mt-24">
          <SectionHeader
            chapter="02 • CƠ SỞ LÝ THUYẾT"
            title="Kiến trúc Công nghệ & Tích hợp Hệ thống"
            desc="Các công nghệ cốt lõi trên Mobile App, Backend API, Database và Web Admin."
          />

          <div className="space-y-6">
            {TECH_GROUPS.map((group) => (
              <div key={group.title} className="liquid-glass rounded-3xl p-6 sm:p-7">
                <div className="mb-5">
                  <h3 className="text-lg font-black text-white">{group.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{group.subtitle}</p>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {group.items.map((tech) => (
                    <div
                      key={tech.name}
                      className="liquid-subcard rounded-2xl p-4 flex items-center gap-3.5 hover:border-sky-400/40 transition"
                    >
                      <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0">
                        {tech.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{tech.name}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{tech.role}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CHƯƠNG 3: PHÂN TÍCH & THIẾT KẾ */}
        <section id="chuong-3" className="space-y-8 scroll-mt-24">
          <SectionHeader
            chapter="03 • PHÂN TÍCH & THIẾT KẾ"
            title="Use Case, Vòng đời Đơn, Cơ chế Khóa & Cơ sở dữ liệu"
            desc="Thiết kế nghiệp vụ cho 3 tác nhân và các giải pháp xử lý đồng thời ở tầng Backend."
          />

          {/* 3 Tác nhân */}
          <div className="grid md:grid-cols-3 gap-5">
            {[
              {
                icon: Users,
                badge: 'REQUESTER',
                title: 'Người thuê thợ',
                points: [
                  'Đặt đơn theo 8 danh mục, chọn vị trí Goong & áp Voucher',
                  'Theo dõi Radar tìm thợ & vị trí thợ di chuyển realtime',
                  'Chat 1-1, gọi WebRTC & đánh giá sao sau nghiệm thu',
                ],
              },
              {
                icon: Briefcase,
                badge: 'WORKER',
                title: 'Thợ / Lao động',
                points: [
                  'Xác minh KYC (CCCD, phương tiện) & bật Online nhận đơn',
                  'Nhận đơn nổ kèm chuông báo, dẫn đường bản đồ Goong',
                  'Chụp ảnh nghiệm thu, nhận 90% ví hoặc ghi nợ 10% phí',
                ],
              },
              {
                icon: LayoutDashboard,
                badge: 'ADMIN',
                title: 'Quản trị viên',
                points: [
                  'Dashboard thống kê GMV, đơn hoàn thành & tỷ lệ khớp thợ',
                  'Duyệt hồ sơ KYC, quản lý Voucher & Banner khuyến mãi',
                  'Giám sát đơn realtime (admin_room), khóa/mở tài khoản',
                ],
              },
            ].map((actor) => (
              <div key={actor.badge} className="glass-panel rounded-3xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold text-sky-300">
                    {actor.badge}
                  </span>
                  <actor.icon className="w-5 h-5 text-sky-400" />
                </div>
                <h3 className="text-lg font-bold text-white mb-3">{actor.title}</h3>
                <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  {actor.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Vòng đời 6 bước */}
          <div className="liquid-glass rounded-3xl p-6 sm:p-7">
            <h3 className="text-lg font-black text-white mb-5">Vòng đời Đơn việc (6 Giai đoạn)</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {LIFECYCLE.map((st) => (
                <div key={st.step} className="liquid-subcard rounded-2xl p-4">
                  <div className="flex items-center gap-2.5 mb-2">
                    <span className="w-7 h-7 rounded-lg bg-sky-500/20 text-sky-300 text-xs font-black flex items-center justify-center">
                      {st.step}
                    </span>
                    <div>
                      <div className="text-sm font-bold text-white">{st.title}</div>
                      <div className="text-[10px] font-mono text-sky-400">{st.code}</div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{st.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 3 Cơ chế kỹ thuật trọng tâm */}
          <div className="grid md:grid-cols-3 gap-5">
            {[
              {
                icon: Lock,
                title: 'Khóa tranh chấp nhận đơn',
                desc: 'Dùng SELECT ... FOR UPDATE trong transaction của acceptJob(). Khi 2 thợ bấm cùng lúc, thợ nhanh hơn nhận đơn; thợ chậm hơn bị chặn với 409 Conflict.',
              },
              {
                icon: Wallet,
                title: 'Thanh toán Ví & Hoa hồng 10%',
                desc: 'Đơn Ví cộng thẳng 90% vào depositBalance của thợ. Đơn Tiền mặt ghi DebtLog 10% phí và tự động bù 100% tiền Voucher vào ví thợ.',
              },
              {
                icon: RefreshCw,
                title: 'DB Retry & Đồng bộ Socket',
                desc: 'runWithDbRetry() tự động thử lại tối đa 3 lần khi rớt kết nối Postgres cloud; phía app có syncJobFromServer() tránh kẹt màn hình khi mất socket.',
              },
            ].map((tech) => (
              <div key={tech.title} className="glass-card-glow rounded-3xl p-6">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 mb-3">
                  <tech.icon className="w-5 h-5" />
                </div>
                <h4 className="text-base font-bold text-white mb-2">{tech.title}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{tech.desc}</p>
              </div>
            ))}
          </div>

          {/* 10 Bảng CSDL */}
          <div className="liquid-glass rounded-3xl p-6 sm:p-7">
            <div className="flex items-center gap-2.5 mb-5">
              <Database className="w-5 h-5 text-sky-400" />
              <h3 className="text-lg font-black text-white">Thiết kế Cơ sở dữ liệu (10 Bảng PostgreSQL + Prisma)</h3>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {DB_GROUPS.map((g) => (
                <div key={g.tag} className="liquid-subcard rounded-2xl p-4">
                  <div className="text-xs font-bold text-sky-300 mb-2">{g.tag}</div>
                  <ul className="space-y-1.5 text-xs text-slate-300 font-mono">
                    {g.tables.map((t) => (
                      <li key={t}>• {t}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CHƯƠNG 4: TRIỂN KHAI */}
        <section id="chuong-4" className="space-y-8 scroll-mt-24">
          <SectionHeader
            chapter="04 • TRIỂN KHAI ỨNG DỤNG"
            title="Kiến trúc Triển khai & Kiểm thử Thực tế"
            desc="Vận hành đồng bộ giữa Mobile APK, Web Admin trên Vercel và Backend API trên Render."
          />

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: Smartphone, title: 'Mobile App', env: 'Android Release APK / Expo', desc: 'Kiểm thử song song trên điện thoại thật và Android Studio Emulator.' },
              { icon: Globe, title: 'Web Admin', env: 'React + Vite • Vercel', desc: 'Điều hành đơn hàng, duyệt KYC, cấu hình Voucher & Banner.' },
              { icon: Server, title: 'Backend API', env: 'NestJS • Render', desc: 'REST API /api/v1, JWT Auth, Socket.io Gateway & Vitest Unit Test.' },
              { icon: Layers, title: 'Data & Maps', env: 'PostGIS • Redis • Goong', desc: 'Docker Compose ở local, Cloud DB trên production & Goong API.' },
            ].map((node) => (
              <div key={node.title} className="glass-panel rounded-3xl p-5">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 mb-3">
                  <node.icon className="w-5 h-5" />
                </div>
                <div className="text-base font-bold text-white">{node.title}</div>
                <div className="text-[11px] font-bold text-sky-400 mt-0.5 mb-2">{node.env}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{node.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CHƯƠNG 5: KẾT LUẬN */}
        <section id="chuong-5" className="space-y-8 scroll-mt-24">
          <SectionHeader
            chapter="05 • KẾT LUẬN"
            title="Kết quả đạt được, Hạn chế & Hướng phát triển"
            desc="Tổng kết giá trị đồ án và lộ trình nâng cấp sản phẩm thực tế."
          />

          <div className="grid md:grid-cols-3 gap-5">
            <div className="liquid-glass rounded-3xl p-6">
              <div className="inline-flex items-center gap-2 text-emerald-300 text-xs font-bold mb-3">
                <CheckCircle2 className="w-4 h-4" />
                <span>KẾT QUẢ ĐẠT ĐƯỢC</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li>• Hoàn thiện 3 phân hệ Mobile, Backend API & Web Admin đồng bộ realtime.</li>
                <li>• Hỗ trợ Glass UI Sáng/Tối, song ngữ Việt/Anh, bản đồ Goong & gọi WebRTC.</li>
                <li>• Xử lý an toàn tranh chấp nhận đơn & đối soát ví/hoa hồng 10%.</li>
              </ul>
            </div>

            <div className="liquid-glass rounded-3xl p-6">
              <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-bold mb-3">
                <AlertTriangle className="w-4 h-4" />
                <span>HẠN CHẾ HIỆN TẠI</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li>• Ví JobFlash đang mô phỏng nội bộ, chưa nối cổng VietQR/VNPay/MoMo thật.</li>
                <li>• Chưa có Push Notification (FCM/APNs) khi app tắt hoàn toàn.</li>
                <li>• WebRTC chưa có TURN server riêng cho mạng 4G/NAT khắt khe.</li>
              </ul>
            </div>

            <div className="liquid-glass rounded-3xl p-6">
              <div className="inline-flex items-center gap-2 text-sky-300 text-xs font-bold mb-3">
                <Rocket className="w-4 h-4" />
                <span>HƯỚNG PHÁT TRIỂN</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li>• Tích hợp thanh toán VietQR / VNPay / MoMo đối soát tự động.</li>
                <li>• Bổ sung Firebase FCM nổ đơn chạy ngầm & TURN server cho WebRTC.</li>
                <li>• Ứng dụng AI gợi ý giá và kiểm duyệt chất lượng ảnh nghiệm thu.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* FOOTER CTA */}
        <footer className="glass-card-glow rounded-3xl p-8 text-center">
          <h2 className="text-2xl font-black text-white">Cảm ơn Thầy Cô và Các Bạn đã lắng nghe!</h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-2">
            JobFlash — Kết nối đúng thợ, đúng việc, đúng lúc • Sẵn sàng Demo trực tiếp trên thiết bị & Web Admin.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              onClick={onGoToAdmin}
              className="liquid-btn-primary px-5 py-2.5 rounded-2xl text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Mở Cổng Quản Trị Admin</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
};

const SectionHeader: React.FC<{ chapter: string; title: string; desc: string }> = ({
  chapter,
  title,
  desc,
}) => (
  <div>
    <div className="inline-flex items-center glass-pill px-3 py-1 rounded-full text-[11px] font-bold text-sky-300 mb-2.5">
      {chapter}
    </div>
    <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">{title}</h2>
    <p className="text-xs sm:text-sm text-slate-400 mt-1">{desc}</p>
  </div>
);
