import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { useAuthStore } from '../store/useAuthStore';

// Tự động nhận diện URL máy chủ Backend (ưu tiên EXPO_PUBLIC_API_URL khi đã deploy, fallback về local dev)
const normalizeApiBaseUrl = (rawUrl: string): string => {
  const cleaned = rawUrl.trim().replace(/\/+$/, '');
  return cleaned.endsWith('/api/v1') ? cleaned : `${cleaned}/api/v1`;
};

const DEPLOYED_API_URL = 'https://jobflash-backend.onrender.com/api/v1';

const getBaseUrl = () => {
  try {
    // 0. Ưu tiên biến môi trường EXPO_PUBLIC_API_URL nếu đã trỏ tới server deploy (không phải localhost)
    const envUrl = process.env.EXPO_PUBLIC_API_URL;
    if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
      return normalizeApiBaseUrl(envUrl);
    }

    // Bản build Release (!__DEV__) luôn dùng server deploy thay vì localhost/LAN IP
    if (typeof __DEV__ !== 'undefined' && !__DEV__) {
      return DEPLOYED_API_URL;
    }

    // 1. Trên trình duyệt Web: dùng trực tiếp hostname hiện tại (localhost hoặc LAN IP)
    if (Platform.OS === 'web') {
      const webHost =
        typeof window !== 'undefined' && window.location?.hostname
          ? window.location.hostname
          : 'localhost';
      return `http://${webHost}:3001/api/v1`;
    }

    // 2. Lấy IP máy tính đang chạy Expo từ hostUri (tự động cập nhật theo Wi-Fi, vd: "192.168.1.8:8081")
    const hostUri = Constants?.expoConfig?.hostUri;
    const hostIp = hostUri ? hostUri.split(':')[0] : null;

    if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1') {
      return `http://${hostIp}:3001/api/v1`;
    }

    // 3. Trường hợp Android không có hostUri:
    // - Máy ảo (Emulator) -> 10.0.2.2
    // - Máy thật cắm cáp USB (adb reverse tcp:3001 tcp:3001) -> localhost
    if (Platform.OS === 'android' && !hostUri) {
      return Device.isDevice
        ? 'http://localhost:3001/api/v1'
        : 'http://10.0.2.2:3001/api/v1';
    }

    // 4. Mặc định IP Wi-Fi máy tính
    return 'http://192.168.1.8:3001/api/v1';
  } catch {
    return 'http://192.168.1.8:3001/api/v1';
  }
};

export const API_BASE_URL = getBaseUrl();

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = useAuthStore.getState().token;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data?.message || `Lỗi yêu cầu: ${response.status}`;
    const err: any = new Error(Array.isArray(errorMsg) ? errorMsg.join(', ') : errorMsg);
    err.status = response.status;
    err.code = data?.code;
    err.data = data;
    throw err;
  }

  return data as T;
}

export const JobFlashAPI = {
  // Auth APIs
  auth: {
    sendOtp: (phone: string) =>
      request<{ success: boolean; devOtp: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      }),

    verifyOtp: (phone: string, otp: string, role?: string) =>
      request<{ accessToken: string; user: any }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ phone, otp, role }),
      }),
  },

  // Users & Thợ APIs
  users: {
    getMe: () => request<any>('/users/me'),
    updateProfile: (profileData: {
      fullName?: string;
      email?: string;
      address?: string;
      gender?: string;
      dateOfBirth?: string;
      avatarUrl?: string;
      latitude?: number;
      longitude?: number;
    }) =>
      request<any>('/users/profile', {
        method: 'PUT',
        body: JSON.stringify(profileData),
      }),
    updateWorkerProfile: (profileData: any) =>
      request<any>('/users/worker-profile', {
        method: 'PUT',
        body: JSON.stringify(profileData),
      }),
    switchRole: (role: string) =>
      request<any>('/users/switch-role', {
        method: 'PUT',
        body: JSON.stringify({ role }),
      }),
    toggleWorkerOnline: (isOnline: boolean, latitude?: number, longitude?: number) =>
      request<any>('/users/worker-online', {
        method: 'PUT',
        body: JSON.stringify({ isOnline, latitude, longitude }),
      }),
    savePushToken: (pushToken: string) =>
      request<{ success: boolean }>('/users/push-token', {
        method: 'PUT',
        body: JSON.stringify({ pushToken }),
      }),
    getMySupportTickets: () => request<any[]>('/users/support-tickets'),
    submitSupportTicket: (data: { subject: string; message: string; category?: string }) =>
      request<{ success: boolean; ticketId: string; message: string }>('/users/support-ticket', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    deleteAccount: () =>
      request<{ success: boolean; message: string }>('/users/me', {
        method: 'DELETE',
      }),
  },

  // Upload Cloudinary APIs
  upload: {
    uploadImage: (fileBase64: string, folder: string = 'jobflash/avatars') =>
      request<{ success: boolean; data: { url: string; publicId: string } }>('/upload/image', {
        method: 'POST',
        body: JSON.stringify({ file: fileBase64, folder }),
      }),
    verifyIdCard: (fileBase64: string, side: 'front' | 'back') =>
      request<{
        success: boolean;
        data: {
          isClear: boolean;
          qualityScore: number;
          message: string;
          url?: string;
          side: 'front' | 'back';
          detectedIdNumber?: string;
          fullName?: string;
          dateOfBirth?: string;
          address?: string;
        };
      }>('/upload/verify-id-card', {
        method: 'POST',
        body: JSON.stringify({ file: fileBase64, side }),
      }),
    getUploadConfig: (folder: string = 'jobflash/avatars') =>
      request<{ success: boolean; data: any }>(`/upload/config?folder=${folder}`),
  },

  // Jobs & Radar APIs
  jobs: {
    createJob: (jobData: any) =>
      request<any>('/jobs', {
        method: 'POST',
        body: JSON.stringify(jobData),
      }),

    findNearestWorkers: (lat: number, lng: number, radiusKm: number = 10, category?: string) =>
      request<any[]>(
        `/jobs/nearest-workers?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}${category ? `&category=${encodeURIComponent(category)}` : ''}`
      ),

    getAvailableJobs: (lat?: number, lng?: number, radiusKm: number = 15) => {
      const params = new URLSearchParams();
      if (lat !== undefined) params.append('lat', String(lat));
      if (lng !== undefined) params.append('lng', String(lng));
      params.append('radiusKm', String(radiusKm));
      return request<any[]>(`/jobs/available?${params.toString()}`);
    },

    getMyActiveJob: () => request<{ requesterJob: any; workerAssignment: any }>('/jobs/my-active'),

    getHistory: (page = 1, limit = 10) =>
      request<{
        page: number;
        limit: number;
        requesterJobs: any[];
        requesterTotal: number;
        hasMoreRequester: boolean;
        workerAssignments: any[];
        workerTotal: number;
        hasMoreWorker: boolean;
      }>(`/jobs/history?page=${page}&limit=${limit}`),

    getJobById: (jobId: string) => request<any>(`/jobs/${jobId}`),

    cancelJob: (jobId: string) =>
      request<any>(`/jobs/${jobId}/cancel`, {
        method: 'POST',
      }),

    acceptJob: (jobId: string) =>
      request<any>(`/jobs/${jobId}/accept`, {
        method: 'POST',
      }),

    updateAssignmentStatus: (
      assignmentId: string,
      status: 'ON_THE_WAY' | 'ARRIVED' | 'IN_PROGRESS',
      pickupImageUrl?: string
    ) =>
      request<any>(`/jobs/assignments/${assignmentId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...(pickupImageUrl ? { pickupImageUrl } : {}) }),
      }),

    cancelAssignment: (assignmentId: string, reason: string) =>
      request<any>(`/jobs/assignments/${assignmentId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),

    completeAssignment: (assignmentId: string, proofImageUrl?: string, cashConfirmed?: boolean) =>
      request<any>(`/jobs/assignments/${assignmentId}/complete`, {
        method: 'POST',
        body: JSON.stringify({ proofImageUrl, cashConfirmed }),
      }),

    getJobMessages: (jobId: string, partnerId?: string) =>
      request<any[]>(
        `/jobs/${jobId}/messages${partnerId ? `?partnerId=${encodeURIComponent(partnerId)}` : ''}`,
      ),

    rateJob: (
      jobId: string,
      rating: number,
      comment?: string,
      workerRatings?: Array<{ workerId: string; rating: number; comment?: string }>,
    ) =>
      request<any>(`/jobs/${jobId}/rate`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment, workerRatings }),
      }),

    validateVoucher: (code: string, orderAmount: number) =>
      request<{ valid: boolean; code: string; title: string; discountAmount: number }>('/jobs/validate-voucher', {
        method: 'POST',
        body: JSON.stringify({ code, orderAmount }),
      }),
  },

  // Wallet & Nợ hoa hồng 10% APIs
  wallet: {
    getMyWallet: () => request<any>('/wallet/me'),
    settleDebt: (paidAmount: number) => {
      const phone = useAuthStore.getState().user?.phone || '0912345678';
      return request<any>('/wallet/webhook/payment-settlement', {
        method: 'POST',
        body: JSON.stringify({ phone, paidAmount }),
      });
    },
    withdraw: (amount: number, methodTitle: string, pin: string) => {
      return request<any>('/wallet/withdraw', {
        method: 'POST',
        body: JSON.stringify({ amount, methodTitle, pin }),
      });
    },
    deposit: (amount: number, methodTitle?: string) => {
      return request<any>('/wallet/deposit', {
        method: 'POST',
        body: JSON.stringify({ amount, methodTitle }),
      });
    },
    getTransactions: (limit?: number) => {
      return request<any[]>(`/wallet/transactions${limit ? `?limit=${limit}` : ''}`);
    },
    triggerAutoSettlement: (workerId?: string) => {
      return request<any>('/wallet/auto-settlement/run', {
        method: 'POST',
        body: JSON.stringify({ workerId }),
      });
    },
  },
};
