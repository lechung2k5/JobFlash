import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import defaultPromotionsData from '../data/promotions.json';
import { API_BASE_URL } from '../services/apiClient';

// Cấu trúc Raw Voucher tương thích 100% giữa Web Admin & Mobile App
export interface RawVoucher {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'PERCENT' | 'FIXED' | 'percent' | 'fixed';
  discountValue: number;
  minOrderAmount?: number;
  minOrderValue?: number;
  maxDiscount?: number;
  maxUses?: number;
  maxUsesPerUser?: number;
  usedCount?: number;
  startDate?: string;
  expiresAt?: string;
  bannerUrl?: string;
  targetCategory?: string;
  ctaText?: string;
  ctaTarget?: string;
  isActive?: boolean;
}

// Cấu trúc PromoItem hiển thị tại Home Screen
export interface PromoItem {
  id: string;
  image: any;
  title: string;
  description: string;
  code: string;
  badge: string;
  badgeColor: string;
  discountText: string;
  expiryText: string;
  isActive: boolean;
  maxUses?: number;
  maxUsesPerUser?: number;
  usedCount?: number;
  remainingUses?: number;
}

// Cấu trúc VoucherItem hiển thị trong Modal Chọn Mã Giảm Giá khi Đặt Việc
export interface VoucherItem {
  code: string;
  title: string;
  description: string;
  discountType: 'fixed' | 'percent';
  discountValue: number;
  maxDiscount?: number;
  minOrderValue: number;
  expiryText: string;
  isActive?: boolean;
  maxUses?: number;
  maxUsesPerUser?: number;
  usedCount?: number;
  remainingUses?: number;
  targetCategory?: string;
}

// Ánh xạ ảnh banner tĩnh từ assets/banner-khuyenmai hoặc URL từ Cloudinary
export function resolveBannerImage(bannerUrl?: string): any {
  if (!bannerUrl) {
    return require('../../assets/banner-khuyenmai/ng-moi.png');
  }
  const clean = bannerUrl.toLowerCase();
  if (clean.includes('ng-thue-moi')) {
    return require('../../assets/banner-khuyenmai/ng-thue-moi.png');
  }
  if (clean.includes('gioi-thieu')) {
    return require('../../assets/banner-khuyenmai/gioi-thieu.png');
  }
  if (clean.includes('ng-moi')) {
    return require('../../assets/banner-khuyenmai/ng-moi.png');
  }
  if (clean.includes('lam-du')) {
    return require('../../assets/banner-khuyenmai/lam-du.png');
  }
  if (clean.includes('tai-app')) {
    return require('../../assets/banner-khuyenmai/tai-app.png');
  }
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return { uri: bannerUrl };
  }
  return require('../../assets/banner-khuyenmai/ng-moi.png');
}

// Chuyển đổi từ RawVoucher sang PromoItem cho Màn hình Home (giữ nguyên đúng thứ tự Admin sắp xếp)
export function mapVoucherToPromoItem(v: RawVoucher): PromoItem {
  const isPercent = String(v.discountType).toUpperCase() === 'PERCENT';
  let badge = 'ƯU ĐÃI';
  let badgeColor = '#3b82f6';

  const codeUpper = (v.code || '').toUpperCase();
  if (codeUpper === 'FLASH20K') {
    badge = 'MỚI';
    badgeColor = '#ec4899';
  } else if (codeUpper === 'BANMOI50K') {
    badge = 'QUÀ TẶNG';
    badgeColor = '#8b5cf6';
  } else if (codeUpper === 'VIP50K') {
    badge = 'HOÀN TIỀN';
    badgeColor = '#f59e0b';
  } else if (codeUpper === 'TAIAPP') {
    badge = 'HOT';
    badgeColor = '#ef4444';
  } else if (isPercent) {
    badge = `GIẢM ${v.discountValue}%`;
    badgeColor = '#10b981';
  }

  const discountText = isPercent
    ? `Giảm ${v.discountValue}%`
    : `Giảm ${(Number(v.discountValue) / 1000).toLocaleString('vi-VN')}K`;

  const maxUses = typeof v.maxUses === 'number' ? v.maxUses : 1000;
  const usedCount = typeof v.usedCount === 'number' ? v.usedCount : 0;
  const remainingUses = Math.max(0, maxUses - usedCount);

  return {
    id: v.id,
    image: resolveBannerImage(v.bannerUrl),
    title: v.title,
    description: v.description,
    code: v.code,
    badge,
    badgeColor,
    discountText,
    maxUses,
    maxUsesPerUser: typeof v.maxUsesPerUser === 'number' ? v.maxUsesPerUser : 1,
    usedCount,
    remainingUses,
    expiryText: v.expiresAt ? `HSD: ${v.expiresAt}` : 'HSD: 31/12/2026',
    isActive: v.isActive !== false,
  };
}

// Chuyển đổi từ RawVoucher sang VoucherItem cho các Màn hình Đặt Việc (Categories)
export function mapVoucherToBookingItem(v: RawVoucher): VoucherItem {
  const isPercent = String(v.discountType).toUpperCase() === 'PERCENT';
  const maxUses = typeof v.maxUses === 'number' ? v.maxUses : 1000;
  const maxUsesPerUser = typeof v.maxUsesPerUser === 'number' ? v.maxUsesPerUser : 1;
  const usedCount = typeof v.usedCount === 'number' ? v.usedCount : 0;
  const remainingUses = Math.max(0, maxUses - usedCount);
  const hsd = v.expiresAt ? `HSD: ${v.expiresAt}` : 'HSD: 31/12/2026';

  return {
    code: v.code,
    title: v.title,
    description: v.description,
    discountType: isPercent ? 'percent' : 'fixed',
    discountValue: Number(v.discountValue) || 0,
    maxDiscount: v.maxDiscount ? Number(v.maxDiscount) : undefined,
    minOrderValue: Number(v.minOrderAmount || v.minOrderValue || 0),
    maxUses,
    maxUsesPerUser,
    usedCount,
    remainingUses,
    expiryText: `${hsd} • Tối đa ${maxUsesPerUser} lần/TK • Còn ${remainingUses.toLocaleString('vi-VN')} lượt`,
    isActive: v.isActive !== false,
    targetCategory: v.targetCategory || 'ALL',
  };
}

// Lọc danh sách voucher phù hợp với nhóm ngành đang đặt việc (hoặc voucher chung cho tất cả ngành)
export function filterVouchersForCategory(vouchers: VoucherItem[], category: string): VoucherItem[] {
  const cleanCat = (category || '').toLowerCase().trim();
  return (vouchers || []).filter((v) => {
    const target = (v.targetCategory || 'ALL').toUpperCase().trim();
    if (target === 'ALL' || !target) return true;
    return target.toLowerCase() === cleanCat;
  });
}

// Tự động nhận diện IP Host máy chủ
function getSyncServerHost(): string {
  try {
    if (Platform.OS === 'web') {
      return typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'localhost';
    }
    const hostUri = Constants?.expoConfig?.hostUri;
    const hostIp = hostUri ? hostUri.split(':')[0] : null;
    if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1') {
      return hostIp;
    }
  } catch {}
  return '192.168.1.8';
}

interface PromotionStoreState {
  vouchers: RawVoucher[];
  promoItems: PromoItem[];
  bookingVouchers: VoucherItem[];
  userVoucherUsage: Record<string, number>;
  recordVoucherUsed: (code: string) => void;
  getUserVoucherUsage: (code: string) => number;
  setVouchers: (vouchers: RawVoucher[]) => void;
  syncWithServer: () => Promise<void>;
}

const initialRawVouchers: RawVoucher[] = (defaultPromotionsData as RawVoucher[]) || [];

export const usePromotionStore = create<PromotionStoreState>()(
  persist(
    (set, get) => ({
      vouchers: initialRawVouchers,
      promoItems: initialRawVouchers
        .filter((v) => v.isActive !== false)
        .map(mapVoucherToPromoItem),
      bookingVouchers: initialRawVouchers
        .filter((v) => v.isActive !== false)
        .map(mapVoucherToBookingItem),
      userVoucherUsage: {},

      recordVoucherUsed: (code: string) => {
        if (!code) return;
        const codeUpper = code.toUpperCase().trim();
        const current = get().userVoucherUsage || {};
        set({
          userVoucherUsage: {
            ...current,
            [codeUpper]: (current[codeUpper] || 0) + 1,
          },
        });
      },

      getUserVoucherUsage: (code: string) => {
        if (!code) return 0;
        const codeUpper = code.toUpperCase().trim();
        return (get().userVoucherUsage || {})[codeUpper] || 0;
      },

      setVouchers: (newVouchers: RawVoucher[]) => {
        if (!Array.isArray(newVouchers) || newVouchers.length === 0) return;
        const activeVouchers = newVouchers.filter((v) => v.isActive !== false);
        set({
          vouchers: newVouchers,
          promoItems: activeVouchers.map(mapVoucherToPromoItem),
          bookingVouchers: activeVouchers.map(mapVoucherToBookingItem),
        });
      },

      // Đồng bộ trực tiếp từ Backend (deploy/local) hoặc Web Admin Dev Server (port 5173)
      syncWithServer: async () => {
        const host = getSyncServerHost();
        const urls = [
          `${API_BASE_URL}/admin/vouchers`,
          `http://${host}:5173/api/sync-promotions`,
          `http://localhost:5173/api/sync-promotions`,
          `http://${host}:3001/api/v1/admin/vouchers`,
        ];

        for (const url of urls) {
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2000);
            const res = await fetch(url, { signal: controller.signal });
            clearTimeout(timeoutId);

            if (res.ok) {
              const data = await res.json();
              const list = Array.isArray(data)
                ? data
                : Array.isArray(data?.vouchers)
                ? data.vouchers
                : null;
              if (list && list.length > 0) {
                get().setVouchers(list);
                return;
              }
            }
          } catch {
            // Thử endpoint tiếp theo
          }
        }
      },
    }),
    {
      name: 'jobflash-promotions-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
