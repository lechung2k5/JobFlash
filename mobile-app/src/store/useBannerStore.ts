import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import defaultBannersData from '../data/banners.json';
import { API_BASE_URL } from '../services/apiClient';

// Cấu trúc Raw Banner đồng bộ giữa Web Admin & Mobile App
export interface RawBanner {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  imageUrl: string;
  badgeText?: string;
  clickActionType?: 'PROMOTION' | 'SERVICE' | 'NOTICE';
  clickActionTarget?: string;
  isActive?: boolean;
}

// Cấu trúc Banner hiển thị trong Carousel Hero trên Màn hình Home
export interface CarouselBannerItem {
  id: string;
  image: any;
  title: string;
  subtitle: string;
  badgeText: string;
  actionRoute: string;
  clickActionType?: 'PROMOTION' | 'SERVICE' | 'NOTICE';
  clickActionTarget?: string;
  isActive: boolean;
  order: number;
}

// Ánh xạ ảnh banner từ assets tĩnh hoặc Cloudinary CDN
export function resolveIntroduceBannerImage(imageUrl?: string): any {
  if (!imageUrl) {
    return require('../../assets/banner-introduce/banner-1.png');
  }
  const clean = imageUrl.toLowerCase();
  if (clean.includes('banner-1')) {
    return require('../../assets/banner-introduce/banner-1.png');
  }
  if (clean.includes('banner-2')) {
    return require('../../assets/banner-introduce/banner-2.png');
  }
  if (clean.includes('banner-3')) {
    return require('../../assets/banner-introduce/banner-3.png');
  }
  if (clean.includes('banner-4')) {
    return require('../../assets/banner-introduce/banner-4.png');
  }
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return { uri: imageUrl };
  }
  return require('../../assets/banner-introduce/banner-1.png');
}

// Chuyển đổi từ RawBanner sang CarouselBannerItem
export function mapRawBannerToCarouselItem(b: RawBanner): CarouselBannerItem {
  let actionRoute = '/(requester)/create';
  if (b.clickActionType === 'PROMOTION') {
    actionRoute = '/(requester)';
  } else if (b.clickActionType === 'NOTICE') {
    actionRoute = '/(requester)/create';
  }

  return {
    id: b.id,
    image: resolveIntroduceBannerImage(b.imageUrl),
    title: b.title,
    subtitle: b.subtitle,
    badgeText: b.badgeText || 'MỚI',
    actionRoute,
    clickActionType: b.clickActionType,
    clickActionTarget: b.clickActionTarget,
    isActive: b.isActive !== false,
    order: b.order || 0,
  };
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

interface BannerStoreState {
  banners: RawBanner[];
  carouselItems: CarouselBannerItem[];
  setBanners: (banners: RawBanner[]) => void;
  syncWithServer: () => Promise<void>;
}

const initialRawBanners: RawBanner[] = (defaultBannersData as RawBanner[]) || [];

export const useBannerStore = create<BannerStoreState>()(
  persist(
    (set, get) => ({
      banners: initialRawBanners,
      carouselItems: initialRawBanners
        .filter((b) => b.isActive !== false)
        .sort((a, b) => a.order - b.order)
        .map(mapRawBannerToCarouselItem),

      setBanners: (newBanners: RawBanner[]) => {
        if (!Array.isArray(newBanners) || newBanners.length === 0) return;
        const activeBanners = newBanners
          .filter((b) => b.isActive !== false)
          .sort((a, b) => a.order - b.order);
        set({
          banners: newBanners,
          carouselItems: activeBanners.map(mapRawBannerToCarouselItem),
        });
      },

      // Đồng bộ từ Backend (deploy/local) hoặc Web Admin Dev Server (port 5173)
      syncWithServer: async () => {
        const host = getSyncServerHost();
        const urls = [
          `${API_BASE_URL}/admin/banners`,
          `http://${host}:5173/api/sync-banners`,
          `http://localhost:5173/api/sync-banners`,
          `http://${host}:3001/api/v1/admin/banners`,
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
                : Array.isArray(data?.banners)
                ? data.banners
                : null;
              if (list && list.length > 0) {
                get().setBanners(list);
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
      name: 'jobflash-banners-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
