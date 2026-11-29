import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface TrackingWorker {
    id: string;
    name: string;
    initials: string;
    avatarUrl?: string;
    star: string;
    phone: string;
    statusText: string;
    statusType: 'en_route' | 'arrived' | 'working';
    statusColor: string;
    lat: number;
    lng: number;
    distanceText?: string;
    etaText?: string;
    proofImageUrl?: string;
}

export interface ActiveJob {
    id: string; // VD: '#JF-2048'
    title: string;
    category: string;
    address: string;
    lat: number;
    lng: number;
    workersCount: number;
    totalPrice: number;
    paymentMethod: 'wallet' | 'card' | 'cash';
    paymentMethodLabel: string;
    paymentStatusText: string;
    isTechnicalOrRepair: boolean;
    currentStep: 1 | 2 | 3 | 4; // 1: Đã nhận, 2: Di chuyển, 3: Đang làm, 4: Nghiệm thu
    status: 'in_progress' | 'completed' | 'cancelled';
    startTime: string;
    workers: TrackingWorker[];
    jobDetails: {
        addressDetail: string;
        workingTime: string;
        description: string;
        materialsNote: string;
    };
    materialCost?: number;
    pickupImageUrl?: string;
    proofImageUrl?: string;
    unreadMessagesCount: number;
    createdAt: string;
}

export interface PendingJobData {
    category: string;
    title: string;
    address: string;
    addressDetail?: string;
    lat: number;
    lng: number;
    workersCount: number;
    totalPrice: number;
    paymentMethod: 'wallet' | 'card' | 'cash';
    paymentMethodLabel: string;
    paymentStatusText: string;
    workingTime?: string;
    description?: string;
    materialsNote?: string;
    isTechnicalOrRepair?: boolean;
}

export interface CompletedJobItem {
    id: string;
    title: string;
    address: string;
    totalPrice: number;
    materialCost?: number;
    workersCount: number;
    completedAt: string;
    status: 'completed' | 'cancelled';
    paymentMethodLabel: string;
    cancelReason?: string;
    rating?: number;
}

interface JobTrackingState {
    pendingJob: PendingJobData | null;
    activeJob: ActiveJob | null;
    activeWorkerAssignment: {
        jobId: string;
        assignmentId: string;
        title: string;
        category: string;
        address: string;
        description?: string;
        wagePerWorker: string;
        requesterName?: string;
        requesterPhone?: string;
        jobLat?: string;
        jobLng?: string;
        paymentMethod?: string;
        status?: string;
        startedAt?: number;
    } | null;
    completedJobs: CompletedJobItem[];
    unreadChatCount: number;

    // Actions
    incrementUnreadChat: () => void;
    clearUnreadChat: () => void;
    setActiveWorkerAssignment: (assignment: JobTrackingState['activeWorkerAssignment']) => void;
    setPendingJob: (job: PendingJobData) => void;
    startJobFromRadar: (params?: {
        jobId?: string;
        category?: string;
        title?: string;
        address?: string;
        addressDetail?: string;
        lat?: number;
        lng?: number;
        workersCount?: number;
        totalPrice?: number;
        paymentMethod?: 'wallet' | 'card' | 'cash';
        paymentMethodLabel?: string;
        paymentStatusText?: string;
        workingTime?: string;
        description?: string;
        materialsNote?: string;
        jobNote?: string;
        acceptedWorker?: {
            id: string;
            fullName: string;
            phone: string;
            avatarUrl?: string;
            workerProfile?: {
                ratingAvg?: number;
                portraitUrl?: string;
                latitude?: number;
                longitude?: number;
                vehiclePlateNumber?: string;
            };
        };
        acceptedWorkers?: Array<{
            id: string;
            fullName: string;
            phone: string;
            avatarUrl?: string;
            workerProfile?: {
                ratingAvg?: number;
                portraitUrl?: string;
                latitude?: number;
                longitude?: number;
                vehiclePlateNumber?: string;
            };
        }>;
    }) => void;
    setStep: (step: 1 | 2 | 3 | 4) => void;
    updateWorkerStatus: (workerId: string, statusType: 'en_route' | 'arrived' | 'working', statusText: string) => void;
    updateWorkerLocation: (workerId: string, lat: number, lng: number) => void;
    setPickupImageUrl: (url: string) => void;
    setProofImageUrl: (url: string, workerId?: string) => void;
    completeJob: (rating?: number, materialCost?: number) => void;
    cancelJob: (reason: string) => void;
    clearActiveJob: () => void;
}

const DEFAULT_DEMO_JOB: ActiveJob = {
    id: '#JF-2048',
    title: 'Dọn dẹp & Phục vụ sự kiện',
    category: 'phuc-vu',
    address: 'Sảnh Diamond, White Palace, 194 Hoàng Văn Thụ, Phú Nhuận',
    lat: 10.8031,
    lng: 106.6784,
    workersCount: 3,
    totalPrice: 1050000,
    paymentMethod: 'wallet',
    paymentMethodLabel: 'Ví JobFlash',
    paymentStatusText: 'Ví JobFlash • Đã tạm giữ',
    isTechnicalOrRepair: false,
    currentStep: 3,
    status: 'in_progress',
    startTime: '14:00',
    unreadMessagesCount: 2,
    createdAt: 'Hôm nay, 14:15',
    workers: [
        {
            id: 'w1',
            name: 'Lê Chung',
            initials: 'LC',
            star: '5.0',
            phone: '0912 345 678',
            statusText: 'Đang di chuyển (500m • dự kiến đến 14:35)',
            statusType: 'en_route',
            statusColor: '#d97706',
            lat: 10.8005,
            lng: 106.6738,
            distanceText: '500m',
            etaText: '~3 phút',
        },
        {
            id: 'w2',
            name: 'Trần Nam',
            initials: 'TN',
            star: '4.9',
            phone: '0987 654 321',
            statusText: 'Đã có mặt tại địa điểm (14:20)',
            statusType: 'arrived',
            statusColor: '#16a34a',
            lat: 10.8038,
            lng: 106.6792,
            distanceText: 'Tại điểm',
            etaText: 'Đã đến',
        },
        {
            id: 'w3',
            name: 'Hoàng Huy',
            initials: 'HH',
            star: '5.0',
            phone: '0901 234 567',
            statusText: 'Đang làm việc tại sảnh (từ 14:25)',
            statusType: 'working',
            statusColor: '#2563eb',
            lat: 10.8024,
            lng: 106.6775,
            distanceText: 'Tại điểm',
            etaText: 'Đang làm',
        },
    ],
    jobDetails: {
        addressDetail: 'Sảnh Diamond, Tầng 2, White Palace Hoàng Văn Thụ, P.9, Q. Phú Nhuận, TP.HCM',
        workingTime: 'Hôm nay (Ca chiều 14:00 - 18:00)',
        description: 'Phụ bưng bê tiệc hội nghị, hỗ trợ setup bàn ghế đại biểu và dọn dẹp sau sự kiện.',
        materialsNote: 'Trang phục áo sơ mi trắng, quần tây đen sẫm màu. Dụng cụ tiệc đã có sẵn tại sảnh.',
    },
};

const INITIAL_HISTORY: CompletedJobItem[] = [
    {
        id: '#JF-1982',
        title: 'Tổng vệ sinh căn hộ 3 phòng ngủ',
        address: 'Chung cư Vinhomes Central Park, Bình Thạnh',
        totalPrice: 480000,
        workersCount: 2,
        completedAt: '24/11/2026',
        status: 'completed',
        paymentMethodLabel: 'Ví JobFlash',
        rating: 5,
    },
    {
        id: '#JF-1854',
        title: 'Sửa chữa điện nước & thay aptomat',
        address: '45/12 Nguyễn Đình Chiểu, P. Đa Kao, Q.1',
        totalPrice: 350000,
        materialCost: 85000,
        workersCount: 1,
        completedAt: '21/11/2026',
        status: 'completed',
        paymentMethodLabel: 'Ví JobFlash',
        rating: 5,
    },
];

// Hàm tạo danh sách thợ theo tọa độ thực tế của khách hàng
function generateWorkers(centerLat: number, centerLng: number, count: number): TrackingWorker[] {
    const list: TrackingWorker[] = [
        {
            id: 'w1',
            name: 'Lê Chung',
            initials: 'LC',
            star: '5.0',
            phone: '0912 345 678',
            statusText: 'Đang di chuyển (500m • dự kiến đến 14:35)',
            statusType: 'en_route',
            statusColor: '#d97706',
            lat: centerLat - 0.0026,
            lng: centerLng - 0.0046,
            distanceText: '500m',
            etaText: '~3 phút',
        },
    ];

    if (count >= 2) {
        list.push({
            id: 'w2',
            name: 'Trần Nam',
            initials: 'TN',
            star: '4.9',
            phone: '0987 654 321',
            statusText: 'Đã có mặt tại địa điểm (14:20)',
            statusType: 'arrived',
            statusColor: '#16a34a',
            lat: centerLat + 0.0007,
            lng: centerLng + 0.0008,
            distanceText: 'Tại điểm',
            etaText: 'Đã đến',
        });
    }

    if (count >= 3) {
        list.push({
            id: 'w3',
            name: 'Hoàng Huy',
            initials: 'HH',
            star: '5.0',
            phone: '0901 234 567',
            statusText: 'Đang làm việc tại điểm (từ 14:25)',
            statusType: 'working',
            statusColor: '#2563eb',
            lat: centerLat - 0.0007,
            lng: centerLng - 0.0009,
            distanceText: 'Tại điểm',
            etaText: 'Đang làm',
        });
    }

    return list;
}

export const useJobTrackingStore = create<JobTrackingState>()(
    persist(
        (set, get) => ({
            pendingJob: null,
            activeJob: null, // Mặc định chưa có việc để hiển thị đúng trạng thái thực tế
            activeWorkerAssignment: null,
            completedJobs: [],
            unreadChatCount: 0,

            incrementUnreadChat: () => set((s) => ({ unreadChatCount: s.unreadChatCount + 1 })),
            clearUnreadChat: () => set({ unreadChatCount: 0 }),

            setActiveWorkerAssignment: (assignment) => set({ activeWorkerAssignment: assignment }),

            // Lưu trữ thông tin đơn việc từ Form khi khách bấm tìm thợ
            setPendingJob: (job) => {
                const workersCount = job.workersCount || 1;
                const workers = generateWorkers(job.lat, job.lng, workersCount);
                const randomId = `#JF-${Math.floor(1000 + Math.random() * 9000)}`;

                const newActiveJob: ActiveJob = {
                    id: randomId,
                    title: job.title,
                    category: job.category,
                    address: job.address,
                    lat: job.lat,
                    lng: job.lng,
                    workersCount,
                    totalPrice: job.totalPrice,
                    paymentMethod: job.paymentMethod,
                    paymentMethodLabel: job.paymentMethodLabel,
                    paymentStatusText: job.paymentStatusText,
                    isTechnicalOrRepair: Boolean(job.isTechnicalOrRepair),
                    currentStep: 3,
                    status: 'in_progress',
                    startTime: '14:00',
                    workers,
                    jobDetails: {
                        addressDetail: job.addressDetail || job.address,
                        workingTime: job.workingTime || 'Hôm nay (Nhận việc ngay)',
                        description: job.description || 'Thực hiện công việc theo yêu cầu thỏa thuận.',
                        materialsNote: job.materialsNote || (job.isTechnicalOrRepair ? 'Chi phí vật tư sẽ được đối soát thực tế tại công trình.' : 'Dụng cụ và trang phục chuẩn theo yêu cầu công việc.'),
                    },
                    unreadMessagesCount: 2,
                    createdAt: 'Hôm nay',
                };

                set({ pendingJob: job, activeJob: newActiveJob });
            },

            // Khởi tạo/Kích hoạt tiến độ công việc từ Radar
            startJobFromRadar: (params) => {
                const pending = get().pendingJob;
                const currentActive = get().activeJob;

                const buildRealWorkerList = (lat: number, lng: number, count: number): TrackingWorker[] => {
                    const list =
                        params?.acceptedWorkers && params.acceptedWorkers.length > 0
                            ? params.acceptedWorkers
                            : params?.acceptedWorker
                            ? [params.acceptedWorker]
                            : [];
                    if (list.length === 0) return generateWorkers(lat, lng, count);
                    return list.map((rw, idx) => {
                        const parts = (rw.fullName || 'Thợ').trim().split(/\s+/);
                        const initials = parts.map((p) => p[0]?.toUpperCase() || '').join('').slice(0, 2) || 'JF';
                        return {
                            id: rw.id,
                            name: rw.fullName || 'Đối tác thợ',
                            initials,
                            avatarUrl: rw.avatarUrl || rw.workerProfile?.portraitUrl,
                            star: String((rw.workerProfile?.ratingAvg || 5.0).toFixed(1)),
                            phone: rw.phone || '',
                            statusText: 'Đang di chuyển tới điểm hẹn',
                            statusType: 'en_route',
                            statusColor: '#d97706',
                            lat: rw.workerProfile?.latitude || lat - 0.002 * (idx + 1),
                            lng: rw.workerProfile?.longitude || lng - 0.003 * (idx + 1),
                            distanceText: 'Đang đến',
                            etaText: 'Đang di chuyển',
                        };
                    });
                };

                // Nếu đã có pendingJob từ Form trước đó, ưu tiên sử dụng thông tin chính xác từ Form
                if (pending) {
                    const lat = params?.lat || pending.lat || 10.8031;
                    const lng = params?.lng || pending.lng || 106.6784;
                    const workersCount = params?.workersCount || pending.workersCount || 1;
                    const workers = buildRealWorkerList(lat, lng, workersCount);
                    const finalPrice = params?.totalPrice && params.totalPrice > 0 ? params.totalPrice : pending.totalPrice;

                    const updatedJob: ActiveJob = {
                        id: params?.jobId || currentActive?.id || `#JF-${Math.floor(1000 + Math.random() * 9000)}`,
                        title: params?.title || pending.title,
                        category: params?.category || pending.category,
                        address: params?.address || pending.address,
                        lat,
                        lng,
                        workersCount,
                        totalPrice: finalPrice,
                        paymentMethod: params?.paymentMethod || pending.paymentMethod,
                        paymentMethodLabel: params?.paymentMethodLabel || pending.paymentMethodLabel,
                        paymentStatusText: params?.paymentStatusText || pending.paymentStatusText,
                        isTechnicalOrRepair: Boolean(pending.isTechnicalOrRepair),
                        currentStep: 3,
                        status: 'in_progress',
                        startTime: '14:00',
                        workers,
                        jobDetails: {
                            addressDetail: params?.addressDetail || pending.addressDetail || pending.address,
                            workingTime: params?.workingTime || pending.workingTime || 'Hôm nay (Nhận việc ngay)',
                            description: params?.description || pending.description || 'Thực hiện công việc theo thỏa thuận.',
                            materialsNote: params?.materialsNote || pending.materialsNote || 'Dụng cụ và trang phục chuẩn theo yêu cầu.',
                        },
                        unreadMessagesCount: 2,
                        createdAt: 'Hôm nay',
                    };

                    set({ activeJob: updatedJob });
                    return;
                }

                // Nếu không có pendingJob (ví dụ quét trực tiếp từ Radar): khởi tạo theo params
                const category = params?.category || 'phuc-vu';
                const isTechnical = category === 'sua-chua' || category === 'chuyen-mon';
                const paymentMethod = params?.paymentMethod || 'wallet';
                const pmUpper = String(paymentMethod).toUpperCase();
                let methodLabel = params?.paymentMethodLabel || 'Ví JobFlash';
                let statusText = params?.paymentStatusText || 'Ví JobFlash • Đã tạm giữ';
                if (['CARD', 'CREDIT_CARD', 'ATM_NAPAS', 'E_WALLET'].includes(pmUpper)) {
                    methodLabel = params?.paymentMethodLabel || 'Thẻ / Ví liên kết (MoMo/Visa)';
                    statusText = 'Thẻ / Ví liên kết • Thanh toán tự động';
                } else if (pmUpper === 'CASH') {
                    methodLabel = 'Tiền mặt';
                    statusText = 'Tiền mặt • Trả trực tiếp khi hoàn tất';
                }

                const workersCount = params?.workersCount || 1;
                const lat = params?.lat || 10.8031;
                const lng = params?.lng || 106.6784;
                const workers = buildRealWorkerList(lat, lng, workersCount);
                const jobId = params?.jobId || `#JF-${Math.floor(1000 + Math.random() * 9000)}`;

                const newJob: ActiveJob = {
                    id: jobId,
                    title: params?.title || (category === 'sua-chua'
                        ? 'Sửa chữa điện nước & thiết bị'
                        : category === 've-sinh-don-dep'
                        ? 'Vệ sinh dọn dẹp căn hộ'
                        : category === 'viec-nang'
                        ? 'Bốc xếp đồ đạc & việc nặng'
                        : category === 'van-chuyen'
                        ? 'Vận chuyển hàng hóa'
                        : category === 'cham-soc'
                        ? 'Chăm sóc người thân & thú cưng'
                        : category === 'chuyen-mon'
                        ? 'Thợ kỹ thuật chuyên môn cao'
                        : 'Dọn dẹp & Phục vụ sự kiện'),
                    category,
                    address: params?.address || 'Sảnh Diamond, White Palace, 194 Hoàng Văn Thụ, Phú Nhuận',
                    lat,
                    lng,
                    workersCount,
                    totalPrice: params?.totalPrice && params.totalPrice > 0 ? params.totalPrice : 1050000,
                    paymentMethod,
                    paymentMethodLabel: methodLabel,
                    paymentStatusText: statusText,
                    isTechnicalOrRepair: isTechnical,
                    currentStep: params?.acceptedWorker ? 2 : 3,
                    status: 'in_progress',
                    startTime: 'Hiện tại',
                    workers,
                    jobDetails: {
                        addressDetail: params?.addressDetail || params?.address || 'Sảnh Diamond, Tầng 2, White Palace Hoàng Văn Thụ, P.9, Q. Phú Nhuận, TP.HCM',
                        workingTime: params?.workingTime || 'Hôm nay (Ca chiều)',
                        description: params?.jobNote || 'Yêu cầu thợ làm việc cẩn thận, đúng giờ và hoàn thành tốt nhiệm vụ.',
                        materialsNote: isTechnical ? 'Chi phí vật tư sẽ được đối soát thực tế tại công trình.' : 'Dụng cụ và trang phục chuẩn theo yêu cầu công việc.',
                    },
                    unreadMessagesCount: 2,
                    createdAt: 'Hôm nay',
                };

                set({ activeJob: newJob });
            },

            setStep: (step) => {
                const current = get().activeJob;
                if (!current) return;
                set({ activeJob: { ...current, currentStep: step } });
            },

            updateWorkerLocation: (workerId, lat, lng) => {
                const current = get().activeJob;
                if (!current) return;
                const toRad = (d: number) => (d * Math.PI) / 180;
                const dLat = toRad(current.lat - lat);
                const dLng = toRad(current.lng - lng);
                const a =
                    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                    Math.cos(toRad(lat)) * Math.cos(toRad(current.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
                const distM = Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
                const distText = distM >= 1000 ? `${(distM / 1000).toFixed(1)} km` : `${distM} m`;
                const etaMin = Math.max(1, Math.ceil((distM / 1000) * 3));

                const nextWorkers = current.workers.map((w) =>
                    w.id === workerId
                        ? {
                              ...w,
                              lat,
                              lng,
                              distanceText: distM < 80 ? 'Tại điểm' : distText,
                              etaText: distM < 80 ? 'Đã đến' : `~${etaMin} phút`,
                              statusText:
                                  w.statusType === 'en_route'
                                      ? `Đang di chuyển (${distText} • ~${etaMin} phút)`
                                      : w.statusText,
                          }
                        : w
                );
                set({ activeJob: { ...current, workers: nextWorkers } });
            },

            setPickupImageUrl: (url) => {
                const current = get().activeJob;
                if (!current) return;
                set({ activeJob: { ...current, pickupImageUrl: url } });
            },

            setProofImageUrl: (url, workerId) => {
                const current = get().activeJob;
                if (!current) return;
                set({
                    activeJob: {
                        ...current,
                        proofImageUrl: url,
                        workers: workerId
                            ? current.workers.map((w) =>
                                  w.id === workerId ? { ...w, proofImageUrl: url } : w
                              )
                            : current.workers,
                    },
                });
            },

            updateWorkerStatus: (workerId, statusType, statusText) => {
                const current = get().activeJob;
                if (!current) return;
                const updatedWorkers = current.workers.map((w) =>
                    w.id === workerId ? { ...w, statusType, statusText } : w
                );
                set({ activeJob: { ...current, workers: updatedWorkers } });
            },

            completeJob: (rating = 5, materialCost = 0) => {
                const current = get().activeJob;
                if (!current) return;

                const completedItem: CompletedJobItem = {
                    id: current.id,
                    title: current.title,
                    address: current.address,
                    totalPrice: current.totalPrice + (materialCost || 0),
                    materialCost,
                    workersCount: current.workersCount,
                    completedAt: 'Hôm nay',
                    status: 'completed',
                    paymentMethodLabel: current.paymentMethodLabel,
                    rating,
                };

                set({
                    activeJob: null,
                    pendingJob: null,
                    completedJobs: [completedItem, ...get().completedJobs],
                });
            },

            cancelJob: (reason) => {
                const current = get().activeJob;
                if (!current) return;

                const cancelledItem: CompletedJobItem = {
                    id: current.id,
                    title: current.title,
                    address: current.address,
                    totalPrice: current.totalPrice,
                    workersCount: current.workersCount,
                    completedAt: 'Hôm nay',
                    status: 'cancelled',
                    paymentMethodLabel: current.paymentMethodLabel,
                    cancelReason: reason,
                };

                set({
                    activeJob: null,
                    pendingJob: null,
                    completedJobs: [cancelledItem, ...get().completedJobs],
                });
            },

            clearActiveJob: () => {
                set({ activeJob: null, pendingJob: null });
            },
        }),
        {
            name: 'jobflash-tracking-storage',
            storage: createJSONStorage(() => AsyncStorage),
        }
    )
);
