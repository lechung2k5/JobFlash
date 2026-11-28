import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  DollarSign,
  Briefcase,
  Wallet,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ShieldAlert,
  ArrowRight,
  Filter,
  Eye,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Sector,
} from 'recharts';
import {
  initialStats,
  monthlyChartData,
  dailyChartDataNovember,
  serviceCategoryDistribution,
} from '../../data/mockData';
import { Order, DashboardStats } from '../../types';
import { formatCurrency, formatShortCurrency, getCategoryDisplayName } from '../../utils/format';

interface DashboardPageProps {
  orders: Order[];
  onOpenOrder: (order: Order) => void;
  onNavigateToAccounts: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  orders,
  onOpenOrder,
  onNavigateToAccounts,
}) => {
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [chartViewMode, setChartViewMode] = useState<'daily' | 'yearly'>('daily');
  const [selectedDate, setSelectedDate] = useState('2026-11-28');
  const [activeCategoryIndex, setActiveCategoryIndex] = useState<number | null>(null);

  // Live Analytics States từ Database
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [monthlyChart, setMonthlyChart] = useState(monthlyChartData);
  const [dailyChart, setDailyChart] = useState(dailyChartDataNovember);
  const [categoryDistribution, setCategoryDistribution] = useState(serviceCategoryDistribution);

  // Tự động nạp dữ liệu thống kê thực tế từ Database khi chọn tháng
  useEffect(() => {
    fetch(`http://localhost:3001/api/v1/admin/dashboard-stats?month=${encodeURIComponent(selectedMonth)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.stats) {
          setStats(data.stats);
          if (Array.isArray(data.monthlyChartData)) setMonthlyChart(data.monthlyChartData);
          if (Array.isArray(data.dailyChartDataNovember)) setDailyChart(data.dailyChartDataNovember);
          if (Array.isArray(data.serviceCategoryDistribution)) setCategoryDistribution(data.serviceCategoryDistribution);
        }
      })
      .catch((err) => {
        console.log('[Dashboard] Fallback dữ liệu nội bộ:', err);
      });
  }, [selectedMonth]);

  // Active shape rendering on Donut Chart hover
  const renderActiveShape = (props: any) => {
    const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
    return (
      <g>
        <Sector
          cx={cx}
          cy={cy}
          innerRadius={innerRadius - 2}
          outerRadius={outerRadius + 8}
          startAngle={startAngle}
          endAngle={endAngle}
          fill={fill}
          style={{
            filter: `drop-shadow(0px 0px 8px ${fill}aa)`,
            transition: 'all 0.3s ease',
          }}
        />
        <Sector
          cx={cx}
          cy={cy}
          innerRadius={innerRadius - 4}
          outerRadius={innerRadius - 1}
          startAngle={startAngle}
          endAngle={endAngle}
          fill="#ffffff"
          opacity={0.8}
        />
      </g>
    );
  };

  // Lọc đơn hàng theo ngày đang chọn trên Lịch
  const filteredOrders = orders.filter((o) => o.dateStr === selectedDate);

  const calendarDays = Array.from({ length: 30 }, (_, i) => {
    const dayNum = i + 1;
    const dateStr = `2026-11-${dayNum.toString().padStart(2, '0')}`;
    const dayOrders = orders.filter((o) => o.dateStr === dateStr);
    let dot: 'green' | 'orange' | 'red' | null = null;

    if (dayOrders.some((o) => o.status === 'COMPLETED')) {
      dot = 'green';
    } else if (dayOrders.some((o) => ['FINDING_WORKERS', 'ON_THE_WAY', 'IN_PROGRESS'].includes(o.status))) {
      dot = 'orange';
    } else if (dayOrders.some((o) => o.status === 'CANCELLED')) {
      dot = 'red';
    } else {
      if ([28, 27, 24, 21, 15].includes(dayNum)) dot = 'green';
    }

    return {
      day: dayNum,
      dateStr,
      dot,
      isToday: dayNum === 28,
    };
  });

  return (
    <div className="space-y-6 pb-12 text-slate-100">
      {/* 2.1. Header & Live Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
            <span>Tổng quan hoạt động JobFlash</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Giám sát thời gian thực điều phối thợ, luồng tiền ví và doanh thu nền tảng
          </p>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs text-slate-300 bg-[#131827] border border-slate-800 shadow-inner">
            <CalendarIcon className="w-4 h-4 text-blue-400" />
            <span className="font-medium text-slate-400">Kỳ báo cáo:</span>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent font-bold text-white focus:outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[#131827] text-white">Toàn thời gian (Từ T9 - Nay)</option>
              <option value="11/2026" className="bg-[#131827] text-white">Tháng 11/2026</option>
              <option value="10/2026" className="bg-[#131827] text-white">Tháng 10/2026</option>
              <option value="09/2026" className="bg-[#131827] text-white">Tháng 09/2026</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2.2. Hàng Thẻ Chỉ Số Tổng Quan (4 KPI Cards) - Dark Glow Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Doanh thu */}
        <div className="bg-[#131827] border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden group hover:border-slate-700 transition-all duration-300 shadow-lg text-white">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
            <span>{selectedMonth === 'ALL' ? 'Tổng Doanh Thu (Từ T9 - Nay)' : `Tổng Doanh Thu ${selectedMonth}`}</span>
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20 shadow-sm">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-white font-mono tracking-tight">
            {formatCurrency(stats.monthlyRevenueGMV)}
          </div>
          <div className="flex items-center justify-between mt-3 text-xs">
            <span className="text-slate-400">
              Chiết khấu 10%: <b className="text-slate-200">{formatShortCurrency(stats.monthlyCommission)}</b>
            </span>
            <span className="text-emerald-400 font-bold flex items-center">
              +{stats.revenueGrowthPct}% <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
            </span>
          </div>
        </div>

        {/* Card 2: Đơn dịch vụ */}
        <div className="bg-[#131827] border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden group hover:border-slate-700 transition-all duration-300 shadow-lg text-white">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
            <span>{selectedMonth === 'ALL' ? 'Tổng Đơn Dịch Vụ (Từ T9 - Nay)' : `Tổng Đơn Dịch Vụ ${selectedMonth}`}</span>
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20 shadow-sm">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-white font-mono tracking-tight">
            {(selectedMonth === 'ALL' ? Math.max(stats.totalOrders, orders.length) : stats.totalOrders).toLocaleString('vi-VN')}{' '}
            <span className="text-sm font-normal text-slate-400">đơn</span>
          </div>
          <div className="flex items-center justify-between mt-3 text-xs">
            <span className="text-emerald-400 font-medium flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5" />
              {stats.completedOrders.toLocaleString('vi-VN')} xong
            </span>
            <span className="text-rose-400 font-medium flex items-center gap-1" title="Bao gồm các đơn hủy hoặc hết thời gian quét radar">
              <XCircle className="w-3.5 h-3.5" />
              {stats.cancelledOrders} hủy ({stats.autoCancelledTimeout} timeout)
            </span>
          </div>
        </div>

        {/* Card 3: Dòng tiền Ví JobFlash */}
        <div className="bg-[#131827] border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden group hover:border-slate-700 transition-all duration-300 shadow-lg text-white">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
            <span>Dòng Tiền Ví JobFlash</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20 shadow-sm">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-white font-mono tracking-tight">
            {formatShortCurrency(stats.walletAvailableTotal + stats.walletEscrowTotal)}
          </div>
          <div className="flex items-center justify-between mt-3 text-xs">
            <span className="text-slate-400">
              Khả dụng: <b className="text-emerald-400">{formatShortCurrency(stats.walletAvailableTotal)}</b>
            </span>
            <span className="text-amber-400 font-semibold" title="Tiền tạm giữ cho các đơn đang thực hiện">
              Tạm giữ: {formatShortCurrency(stats.walletEscrowTotal)}
            </span>
          </div>
        </div>

        {/* Card 4: Tỷ lệ ghép thợ */}
        <div className="bg-[#131827] border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden group hover:border-slate-700 transition-all duration-300 shadow-lg text-white">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
            <span>Tỷ Lệ Ghép Thợ Thành Công</span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20 shadow-sm">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-white font-mono tracking-tight">
            {stats.workerMatchRatePct}%
          </div>
          <div className="flex items-center justify-between mt-3 text-xs">
            <span className="text-slate-400">
              Thời gian quét: <b className="text-blue-400">~{stats.avgMatchTimeSeconds} giây</b>
            </span>
            <span className="text-emerald-400 font-semibold flex items-center">
              +2.1% <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
            </span>
          </div>
        </div>
      </div>

      {/* 2.3. Biểu Đồ Doanh Thu & Cơ Cấu 8 Nhóm Ngành Nghề Chuẩn App (Grid 8/4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cột trái: ComboChart Doanh thu & Đơn hàng (8 phần) */}
        <div className="lg:col-span-8 bg-[#131827] border border-slate-800/80 rounded-3xl p-6 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>Biến động Doanh Thu (GMV) & Số Lượng Đơn</span>
                <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  Realtime
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Đối chiếu cột Doanh thu (VNĐ) và đường Số đơn hoàn thành nghiệm thu
              </p>
            </div>
            {/* View Mode Toggle */}
            <div className="flex items-center bg-[#0b0f19] border border-slate-800 p-1 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setChartViewMode('daily')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  chartViewMode === 'daily'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Theo Ngày (T11)
              </button>
              <button
                onClick={() => setChartViewMode('yearly')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  chartViewMode === 'yearly'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                12 Tháng (2026)
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartViewMode === 'daily' ? dailyChart : monthlyChart}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey={chartViewMode === 'daily' ? 'day' : 'month'}
                  stroke="#64748b"
                  fontSize={12}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(val) => `${(val / 1000000).toFixed(0)}Tr`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#ec4899"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(val) => `${val}`}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-[#0f172a]/95 backdrop-blur-xl p-3.5 rounded-2xl shadow-xl text-xs space-y-1.5 font-mono border border-slate-700 text-white">
                          <p className="font-bold text-slate-200">
                            {chartViewMode === 'daily' ? `Ngày ${label}/11/2026` : `Tháng ${label}/2026`}
                          </p>
                          <p className="text-blue-400 flex items-center justify-between gap-4">
                            <span>Doanh thu:</span>
                            <b className="text-white">{formatCurrency(data.revenue)}</b>
                          </p>
                          <p className="text-pink-400 flex items-center justify-between gap-4">
                            <span>Đơn hoàn tất:</span>
                            <b className="text-white">{data.orders} đơn</b>
                          </p>
                          <p className="text-emerald-400 flex items-center justify-between gap-4">
                            <span>Hoa hồng thu:</span>
                            <b className="text-white">{formatCurrency(data.revenue * 0.1)}</b>
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="revenue"
                  fill="url(#blueGradient)"
                  radius={[6, 6, 0, 0]}
                  name="Doanh thu"
                />
                <defs>
                  <linearGradient id="blueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#1D4ED8" stopOpacity={0.65} />
                  </linearGradient>
                </defs>
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="orders"
                  stroke="#ec4899"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#ec4899', stroke: '#fff', strokeWidth: 1.5 }}
                  name="Số đơn"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cột phải: DonutChart Cơ cấu 8 nhóm ngành nghề chuẩn App (4 phần) */}
        <div className="lg:col-span-4 bg-[#131827] border border-slate-800/80 rounded-3xl p-6 flex flex-col justify-between shadow-lg text-white">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                Tỷ Trọng 8 Ngành Nghề JobFlash
              </h2>
              {activeCategoryIndex !== null && (
                <button
                  onClick={() => setActiveCategoryIndex(null)}
                  className="text-[10px] text-blue-400 hover:text-blue-300 font-semibold"
                >
                  Đặt lại
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Rà chuột để đối chiếu màu sắc lát cắt và ngành nghề tương ứng
            </p>
          </div>

          <div className="relative h-48 w-full my-2 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={3}
                  dataKey="value"
                  activeIndex={activeCategoryIndex !== null ? activeCategoryIndex : undefined}
                  activeShape={renderActiveShape}
                  onMouseEnter={(_, index) => setActiveCategoryIndex(index)}
                  onMouseLeave={() => setActiveCategoryIndex(null)}
                >
                  {categoryDistribution.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.color}
                      opacity={activeCategoryIndex === null || activeCategoryIndex === index ? 1 : 0.35}
                      stroke={activeCategoryIndex === index ? '#ffffff' : 'transparent'}
                      strokeWidth={activeCategoryIndex === index ? 2 : 0}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>

            {/* Center Label inside Donut Hole */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
              {activeCategoryIndex !== null ? (
                <div className="animate-in fade-in zoom-in-95 duration-150 px-2">
                  <span
                    className="text-[11px] font-bold block max-w-[100px] truncate drop-shadow-sm"
                    style={{ color: categoryDistribution[activeCategoryIndex].color }}
                  >
                    {categoryDistribution[activeCategoryIndex].name}
                  </span>
                  <span className="text-lg font-black text-white font-mono leading-none block my-0.5">
                    {categoryDistribution[activeCategoryIndex].percentage}%
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono block">
                    {formatShortCurrency(categoryDistribution[activeCategoryIndex].value)}
                  </span>
                </div>
              ) : (
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                    8 Ngành
                  </span>
                  <span className="text-base font-black text-blue-400 font-mono block">
                    100%
                  </span>
                  <span className="text-[9px] text-slate-500 block">Rà chuột xem</span>
                </div>
              )}
            </div>
          </div>

          {/* Service breakdown list with explicit color dots matching each slice */}
          <div className="space-y-1.5 text-xs max-h-52 overflow-y-auto pr-1">
            {categoryDistribution.map((cat, idx) => {
              const isHovered = activeCategoryIndex === idx;
              return (
                <div
                  key={cat.name}
                  onMouseEnter={() => setActiveCategoryIndex(idx)}
                  onMouseLeave={() => setActiveCategoryIndex(null)}
                  className={`flex items-center justify-between py-1.5 px-2.5 rounded-xl cursor-pointer transition-all duration-200 border ${
                    isHovered
                      ? 'bg-slate-800/80 border-slate-700 shadow-sm scale-[1.01]'
                      : 'text-slate-300 hover:bg-slate-800/40 border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full flex-shrink-0 transition-all shadow-sm"
                      style={{
                        backgroundColor: cat.color,
                        boxShadow: isHovered ? `0 0 10px ${cat.color}` : 'none',
                        outline: isHovered ? '2px solid #ffffff' : 'none',
                        transform: isHovered ? 'scale(1.25)' : 'scale(1)',
                      }}
                    />
                    <img src={cat.icon} alt={cat.name} className="w-4 h-4 object-contain flex-shrink-0" />
                    <span className={`font-semibold truncate ${isHovered ? 'text-white font-bold' : 'text-slate-300'}`}>
                      {cat.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-slate-400 font-mono text-[11px]">{formatShortCurrency(cat.value)}</span>
                    <span
                      className="font-bold w-9 text-right font-mono text-[11px] px-1.5 py-0.5 rounded transition-colors"
                      style={{
                        color: isHovered ? '#ffffff' : cat.color,
                        backgroundColor: isHovered ? cat.color : `${cat.color}20`,
                      }}
                    >
                      {cat.percentage}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2.4. Lịch Vận Hành Trực Quan & Danh Sách Đơn Theo Ngày (Grid 5/7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cột trái (5 phần): Widget Lịch Tháng */}
        <div className="lg:col-span-5 bg-[#131827] border border-slate-800/80 rounded-3xl p-6 flex flex-col justify-between shadow-lg text-white">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-blue-400" />
                <h3 className="font-bold text-white text-sm">
                  Lịch Vận Hành Tháng 11/2026
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-300 bg-slate-800 px-2.5 py-0.5 rounded-lg border border-slate-700">
                Tháng 11 • 2026
              </span>
            </div>

            {/* Days header */}
            <div className="grid grid-cols-7 text-center text-xs font-bold text-slate-500 mb-2">
              <span>T2</span>
              <span>T3</span>
              <span>T4</span>
              <span>T5</span>
              <span>T6</span>
              <span>T7</span>
              <span className="text-rose-400">CN</span>
            </div>

            {/* Calendar grid */}
            <div className="grid grid-cols-7 gap-1.5 text-xs">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={`empty-${i}`} className="h-10 opacity-0 pointer-events-none"></div>
              ))}

              {calendarDays.map((item) => {
                const isSelected = selectedDate === item.dateStr;
                return (
                  <button
                    key={item.day}
                    onClick={() => setSelectedDate(item.dateStr)}
                    className={`h-10 rounded-xl flex flex-col items-center justify-center relative transition-all duration-200 ${
                      isSelected
                        ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-500/25 scale-105'
                        : item.isToday
                        ? 'bg-blue-950/60 border border-blue-500 text-blue-400 font-bold'
                        : 'bg-[#111625] text-slate-300 hover:bg-slate-800 border border-slate-800/80'
                    }`}
                  >
                    <span>{item.day}</span>
                    {/* Status Dot */}
                    {item.dot && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                          item.dot === 'green'
                            ? isSelected ? 'bg-white' : 'bg-emerald-400'
                            : item.dot === 'orange'
                            ? isSelected ? 'bg-amber-200' : 'bg-amber-400'
                            : isSelected ? 'bg-rose-200' : 'bg-rose-400'
                        }`}
                      ></span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Calendar Indicators Legend */}
          <div className="pt-4 mt-4 border-t border-slate-800 grid grid-cols-3 gap-2 text-[11px] text-slate-400">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>Đơn hoàn tất</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              <span>Đơn đặt trước</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-400"></span>
              <span>Đơn hủy/sự cố</span>
            </div>
          </div>
        </div>

        {/* Cột phải (7 phần): Bảng Đơn Hàng Theo Ngày Đang Chọn */}
        <div className="lg:col-span-7 bg-[#131827] border border-slate-800/80 rounded-3xl p-6 flex flex-col justify-between shadow-lg text-white">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <span>Hoạt động ngày {selectedDate.split('-').reverse().join('/')}</span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-xs font-mono font-bold border border-blue-500/30">
                    {filteredOrders.length} đơn
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Danh sách cuốc việc phát sinh trong ngày được chọn trên lịch
                </p>
              </div>

              <button
                onClick={onNavigateToAccounts}
                className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors"
              >
                <span>Xem tất cả đơn</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Orders list */}
            {filteredOrders.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                Không có dữ liệu đơn hàng trong ngày {selectedDate.split('-').reverse().join('/')}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                {filteredOrders.map((order) => {
                  return (
                    <div
                      key={order.id}
                      className="p-3.5 rounded-2xl bg-[#111625] hover:bg-slate-800/50 transition-all flex items-center justify-between gap-3 text-xs border border-slate-800/80 text-slate-300"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-blue-400">{order.id}</span>
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium text-[10px] border border-slate-700">
                            {getCategoryDisplayName(order.category)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              order.status === 'COMPLETED'
                                ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30'
                                : order.status === 'IN_PROGRESS'
                                ? 'bg-blue-950/60 text-blue-400 border border-blue-500/30'
                                : order.status === 'ON_THE_WAY'
                                ? 'bg-amber-950/60 text-amber-400 border border-amber-500/30'
                                : order.status === 'FINDING_WORKERS'
                                ? 'bg-sky-950/60 text-sky-400 border border-sky-500/30'
                                : 'bg-rose-950/60 text-rose-400 border border-rose-500/30'
                            }`}
                          >
                            {order.status === 'COMPLETED'
                              ? 'Đã hoàn thành'
                              : order.status === 'IN_PROGRESS'
                              ? 'Đang thực hiện'
                              : order.status === 'ON_THE_WAY'
                              ? 'Thợ đang đến'
                              : order.status === 'FINDING_WORKERS'
                              ? 'Đang quét thợ'
                              : 'Đã hủy'}
                          </span>
                        </div>
                        <p className="font-semibold text-white mt-1 truncate">{order.title}</p>
                        <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-3">
                          <span>Khách: <b className="text-slate-200">{order.customerName}</b></span>
                          {order.workerName && (
                            <span className="truncate">Thợ: <b className="text-slate-200">{order.workerName}</b></span>
                          )}
                        </div>
                      </div>

                      <div className="text-right flex flex-col items-end gap-1.5 flex-shrink-0">
                        <span className="font-mono font-bold text-white text-sm">
                          {formatCurrency(order.totalWage)}
                        </span>
                        <button
                          onClick={() => onOpenOrder(order)}
                          className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 border border-slate-700 transition-all shadow-sm"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Chi tiết</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Dữ liệu đồng bộ trực tiếp với Mobile App & Database</span>
            <span className="font-mono text-emerald-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Socket.IO Realtime</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
