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


