export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('vi-VN').format(amount) + ' đ';
};

export const formatShortCurrency = (amount: number): string => {
  if (amount >= 1_000_000_000) {
    return (amount / 1_000_000_000).toFixed(1).replace('.0', '') + ' tỷ đ';
  }
  if (amount >= 1_000_000) {
    return (amount / 1_000_000).toFixed(1).replace('.0', '') + ' tr đ';
  }
  if (amount >= 1_000) {
    return (amount / 1_000).toFixed(0) + 'k đ';
  }
  return formatCurrency(amount);
};

export const formatDate = (dateStr: string): string => {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

export const formatDateTime = (dateStr: string): string => {
  try {
    const d = new Date(dateStr);
    return `${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} • ${d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
  } catch {
    return dateStr;
  }
};

export const getCategoryDisplayName = (cat?: string): string => {
  if (!cat) return 'Dịch vụ';
  const raw = cat.trim();
  const slug = raw.toLowerCase().replace(/_/g, '-');

  const mapping: Record<string, string> = {
    'viec-nang': 'Bốc vác & Việc nặng',
    'boc-vac': 'Bốc vác & Việc nặng',
    'boc-xep': 'Bốc vác & Việc nặng',
    'boc-vac-viec-nang': 'Bốc vác & Việc nặng',
    've-sinh-don-dep': 'Vệ sinh dọn dẹp',
    've-sinh': 'Vệ sinh dọn dẹp',
    'don-dep': 'Vệ sinh dọn dẹp',
    'phuc-vu': 'Phục vụ sự kiện',
    'phuc-vu-su-kien': 'Phục vụ sự kiện',
    'van-chuyen': 'Vận chuyển',
    'sua-chua': 'Sửa chữa & Cứu hộ',
    'sua-chua-cuu-ho': 'Sửa chữa & Cứu hộ',
    'cham-soc': 'Chăm sóc & Trông nom',
    'cham-soc-trong-nom': 'Chăm sóc & Trông nom',
    'chuyen-mon': 'Chuyên môn & Kỹ thuật',
    'ky-thuat': 'Chuyên môn & Kỹ thuật',
    'chuyen-mon-ky-thuat': 'Chuyên môn & Kỹ thuật',
    'khac': 'Dịch vụ khác',
  };

  return mapping[slug] || raw;
};

export const getPaymentMethodDisplay = (method?: string): string => {
  if (!method) return 'TIỀN MẶT';
  const m = String(method).toUpperCase().trim();
  if (m === 'CASH' || m === 'TIỀN MẶT' || m === 'TIEN_MAT') return 'TIỀN MẶT';
  if (m === 'WALLET' || m === 'VÍ JOBFLASH' || m.includes('JOBFLASH')) return 'VÍ JOBFLASH';
  if (
    m === 'CARD' ||
    m === 'CREDIT_CARD' ||
    m === 'ATM_NAPAS' ||
    m === 'E_WALLET' ||
    m === 'THẺ NGÂN HÀNG' ||
    m === 'THẺ / VÍ LIÊN KẾT' ||
    m.includes('THẺ') ||
    m.includes('CARD') ||
    m.includes('MOMO') ||
    m.includes('ZALO') ||
    m.includes('VNPAY') ||
    m.includes('VISA') ||
    m.includes('MASTER')
  ) {
    return 'THẺ / VÍ LIÊN KẾT';
  }
  return m;
};

export interface OrderStatusInfo {
  label: string;
  badgeClass: string;
  dotClass: string;
  statusGroup: 'COMPLETED' | 'ACTIVE' | 'CANCELLED';
}

export const getOrderStatusInfo = (status?: string): OrderStatusInfo => {
  const s = String(status || '').toUpperCase().trim();

  if (s === 'COMPLETED') {
    return {
      label: 'Đã hoàn thành',
      badgeClass: 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30',
      dotClass: 'bg-emerald-400',
      statusGroup: 'COMPLETED',
    };
  }

  if (s === 'ARRIVED') {
    return {
      label: 'Thợ đã đến nơi',
      badgeClass: 'bg-cyan-950/60 text-cyan-400 border border-cyan-500/30',
      dotClass: 'bg-cyan-400',
      statusGroup: 'ACTIVE',
    };
  }

  if (s === 'IN_PROGRESS' || s === 'ONDUTY' || s === 'WORKING') {
    return {
      label: 'Đang thực hiện',
      badgeClass: 'bg-blue-950/60 text-blue-400 border border-blue-500/30',
      dotClass: 'bg-blue-400',
      statusGroup: 'ACTIVE',
    };
  }

  if (s === 'ON_THE_WAY' || s === 'ASSIGNED' || s === 'EN_ROUTE') {
    return {
      label: 'Thợ đang tới',
      badgeClass: 'bg-amber-950/60 text-amber-400 border border-amber-500/30',
      dotClass: 'bg-amber-400',
      statusGroup: 'ACTIVE',
    };
  }

  if (s === 'FINDING_WORKERS' || s === 'PENDING') {
    return {
      label: 'Đang quét thợ',
      badgeClass: 'bg-indigo-950/60 text-indigo-400 border border-indigo-500/30',
      dotClass: 'bg-indigo-400',
      statusGroup: 'ACTIVE',
    };
  }

  if (s === 'CANCELLED' || s === 'CANCELED') {
    return {
      label: 'Đã hủy',
      badgeClass: 'bg-rose-950/60 text-rose-400 border border-rose-500/30',
      dotClass: 'bg-rose-400',
      statusGroup: 'CANCELLED',
    };
  }

  // Fallback an toàn tuyệt đối (không bao giờ gán nhầm là 'Đã hủy')
  return {
    label: s ? `Đang xử lý` : 'Đang xử lý',
    badgeClass: 'bg-slate-800 text-slate-300 border border-slate-700',
    dotClass: 'bg-slate-400',
    statusGroup: 'ACTIVE',
  };
};


