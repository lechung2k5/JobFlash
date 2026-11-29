import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    Animated,
    useWindowDimensions,
    ScrollView,
    Modal,
    Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { JobFlashAPI } from '../../services/apiClient';
import { useJobTrackingStore } from '../../store/useJobTrackingStore';
import {
    Plus,
    ArrowRight,
    Bell,
    ShieldCheck,
    Sparkles,
    Ticket,
    ChevronRight,
    X,
    Copy,
    Check,
    Gift,
    BadgePercent,
    Wallet,
    Eye,
    EyeOff,
    User,
} from 'lucide-react-native';
import GlassBottomBar from '../../components/GlassBottomBar';
import LiquidGlassBackdrop from '../../components/LiquidGlassBackdrop';
import { useAuthStore } from '../../store/useAuthStore';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';

// 8 Icon danh mục chuẩn từ thư mục assets/icon-cate
const CATE_ICONS: Record<string, any> = {
    'van-chuyen': require('../../../assets/icon-cate/van-chuyen.png'),
    've-sinh-don-dep': require('../../../assets/icon-cate/ve-sinh-don-dep.png'),
    'viec-nang': require('../../../assets/icon-cate/viec-nang.png'),
    'sua-chua': require('../../../assets/icon-cate/sua-chua.png'),
    'phuc-vu': require('../../../assets/icon-cate/phuc-vu.png'),
    'cham-soc': require('../../../assets/icon-cate/cham-soc.png'),
    'chuyen-mon': require('../../../assets/icon-cate/chuyen-mon.png'),
    'khac': require('../../../assets/icon-cate/khac.png'),
};

// 4 Banner Giới thiệu dịch vụ từ thư mục assets/banner-introduce (Tỉ lệ ngang 3:1)
const INTRODUCE_BANNERS = [
    {
        id: 'intro-1',
        image: require('../../../assets/banner-introduce/banner-1.png'),
        title: 'Thợ nhanh JobFlash',
        subtitle: 'Có mặt ngay trong 30 - 60 phút',
        actionRoute: '/(requester)/create',
        clickActionType: 'SERVICE' as const,
        clickActionTarget: 'Sửa chữa & Cứu hộ',
        badgeText: 'HỎA TỐC',
    },
    {
        id: 'intro-2',
        image: require('../../../assets/banner-introduce/banner-2.png'),
        title: 'Bảo hiểm FlashCare',
        subtitle: 'Thợ xác minh NFC - Đổi thợ trong 15p nếu không hài lòng',
        actionRoute: '/(requester)/create',
        clickActionType: 'NOTICE' as const,
        clickActionTarget: 'FlashCare Bảo hiểm rủi ro 100%',
        badgeText: 'AN TÂM',
    },
    {
        id: 'intro-3',
        image: require('../../../assets/banner-introduce/banner-3.png'),
        title: 'Đa dạng ngành nghề',
        subtitle: '8 nhóm dịch vụ phục vụ mọi nhu cầu gia đình và công việc',
        actionRoute: '/(requester)/create',
        clickActionType: 'PROMOTION' as const,
        clickActionTarget: 'FLASH20K',
        badgeText: 'TIỆN ÍCH',
    },
    {
        id: 'intro-4',
        image: require('../../../assets/banner-introduce/banner-4.png'),
        title: 'Kết nối tức thì',
        subtitle: 'Đăng việc 30 giây - Hàng ngàn thợ sẵn sàng nhận việc',
        actionRoute: '/(requester)/create',
        clickActionType: 'SERVICE' as const,
        clickActionTarget: 'Vận chuyển',
        badgeText: 'TRỌN GÓI',
    },
];

import { usePromotionStore, PromoItem } from '../../store/usePromotionStore';
import { useBannerStore, CarouselBannerItem } from '../../store/useBannerStore';

export default function RequesterHomeScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const currentUser = useAuthStore((state) => state.user);
    const { colors, gradients, shadows, isDark } = useAppTheme();
    const { t, language } = useI18n();
    const { width: SCREEN_WIDTH } = useWindowDimensions();

    // Hiệu ứng cuộn theo dõi vị trí Scroll
    const scrollY = useRef(new Animated.Value(0)).current;

    // Quản lý Carousel Banner Giới Thiệu
    const [activeBannerIdx, setActiveBannerIdx] = useState(0);

    // Modal Chi tiết Ưu đãi / Banner
    const [selectedPromo, setSelectedPromo] = useState<PromoItem | null>(null);
    const [isCopied, setIsCopied] = useState(false);
    const [showAllPromos, setShowAllPromos] = useState(false);

    // State Ví JobFlash trên Header (Theo ui_the_vi_jobflash_tren_trang_chu.md)
    const [walletBalance, setWalletBalance] = useState<number>(0);
    const [isBalanceHidden, setIsBalanceHidden] = useState<boolean>(true); // Mặc định ẩn số dư (đóng mắt)

    const handleToggleBalanceVisibility = async () => {
        const next = !isBalanceHidden;
        setIsBalanceHidden(next);
        await AsyncStorage.setItem('jobflash_wallet_balance_hidden', String(next));
    };

    // Chiều cao chuẩn của Header Gradient hiển thị trên màn hình
    const VISIBLE_BG_HEIGHT = insets.top + 215;
    // Đệm 500px phía trên đỉnh: Cố định cứng, kéo cỡ nào cũng không bị khoảng trắng
    const OVER_PULL_BUFFER = 500;

    // Khi kéo/vuốt xuống (scrollY < 0): Background tự động dài ra theo cử chỉ kéo
    const dynamicBgHeight = scrollY.interpolate({
        inputRange: [-400, 0],
        outputRange: [VISIBLE_BG_HEIGHT + OVER_PULL_BUFFER + 400, VISIBLE_BG_HEIGHT + OVER_PULL_BUFFER],
        extrapolateRight: 'clamp',
    });

    // Khi lướt lên (scrollY > 0): Cả background trôi lên theo ngón tay cuộn 1:1 cùng dòng chữ chào & thẻ đăng việc
    const dynamicBgTranslateY = scrollY.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: [0, 0, -1],
    });

    // Tính toán kích thước 4 cột danh mục vừa vặn mọi màn hình
    const CARD_GAP = 10;
    const HORIZONTAL_PADDING = 16;
    const CARD_WIDTH = (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - CARD_GAP * 3) / 4;

    // Chiều rộng slide banner giới thiệu: chiếm đúng 3/4 (75%) chiều ngang màn hình
    const INTRO_BANNER_WIDTH = Math.round(SCREEN_WIDTH * 0.75);
    const INTRO_BANNER_GAP = 12;
    // Tỉ lệ chuẩn 3:1 của ảnh banner (2172 x 724)
    const INTRO_BANNER_HEIGHT = Math.round(INTRO_BANNER_WIDTH / 3);

    const promoItems = usePromotionStore((state) => state.promoItems);
    const syncWithServer = usePromotionStore((state) => state.syncWithServer);
    const carouselBanners = useBannerStore((state) => state.carouselItems);
    const syncBannersWithServer = useBannerStore((state) => state.syncWithServer);

    useEffect(() => {
        syncWithServer();
        syncBannersWithServer();
    }, [syncWithServer, syncBannersWithServer]);

    // Kích thước card khuyến mãi: layout 2 card / hàng và xuống dòng (Grid 2 cột)
    const PROMO_GRID_GAP = 12;
    const PROMO_CARD_WIDTH = Math.floor((SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - PROMO_GRID_GAP) / 2);
    const PROMO_CARD_IMG_HEIGHT = Math.round(PROMO_CARD_WIDTH * 0.92);
    const displayedPromos = showAllPromos ? promoItems : promoItems.slice(0, 4);

    // 8 Danh mục tương ứng đúng 100% với file png trong assets/icon-cate
    const CATEGORIES = [
        { key: 'van-chuyen', name: language === 'vi' ? 'Vận chuyển' : 'Delivery', icon: CATE_ICONS['van-chuyen'], index: 0 },
        { key: 've-sinh-don-dep', name: language === 'vi' ? 'Vệ sinh' : 'Cleaning', icon: CATE_ICONS['ve-sinh-don-dep'], index: 1 },
        { key: 'viec-nang', name: language === 'vi' ? 'Việc nặng' : 'Heavy Lifting', icon: CATE_ICONS['viec-nang'], index: 2 },
        { key: 'sua-chua', name: language === 'vi' ? 'Sửa chữa' : 'Repair', icon: CATE_ICONS['sua-chua'], index: 3 },
        { key: 'phuc-vu', name: language === 'vi' ? 'Phục vụ' : 'Service', icon: CATE_ICONS['phuc-vu'], index: 4 },
        { key: 'cham-soc', name: language === 'vi' ? 'Chăm sóc' : 'Care', icon: CATE_ICONS['cham-soc'], index: 5 },
        { key: 'chuyen-mon', name: language === 'vi' ? 'Chuyên môn' : 'Professional', icon: CATE_ICONS['chuyen-mon'], index: 6 },
        { key: 'khac', name: language === 'vi' ? 'Khác' : 'Others', icon: CATE_ICONS['khac'], index: 7 },
    ];

    const activeJob = useJobTrackingStore((state) => state.activeJob);
    const [findingJob, setFindingJob] = useState<any>(null);

    // Tính toán khoản tiền đang tạm giữ cho đơn đang tìm thợ hoặc đang chạy (Escrow Hold)
    const isJobEscrowActive =
        !!activeJob &&
        (activeJob.paymentMethod === 'wallet' || !activeJob.paymentMethod) &&
        ['FINDING_WORKERS', 'ON_THE_WAY', 'IN_PROGRESS', 'finding_workers', 'on_the_way', 'in_progress', 'arrived'].includes(
            activeJob.status
        );
    const heldAmount = isJobEscrowActive
        ? Number(activeJob.totalPrice || 0)
        : findingJob
        ? Number(findingJob.totalWage || 0)
        : 0;

    // Khôi phục trạng thái đơn đang hoạt động & đồng bộ số dư ví mỗi khi màn hình Home được focus
    useFocusEffect(
        useCallback(() => {
            syncWithServer();
            syncBannersWithServer();

            // Đồng bộ trạng thái ẩn/hiện số dư và số dư ví JobFlash (Mặc định ẩn số dư nếu chưa có thiết lập)
            AsyncStorage.getItem('jobflash_wallet_balance_hidden').then((val) => {
                if (val !== null) {
                    setIsBalanceHidden(val === 'true');
                } else {
                    setIsBalanceHidden(true);
                }
            });
            const uid = currentUser?.id || 'guest_user';
            AsyncStorage.getItem(`jobflash_wallet_balance_${uid}`).then((saved) => {
                if (saved) {
                    const num = parseInt(saved, 10);
                    if (!isNaN(num)) setWalletBalance(num);
                }
            });
            JobFlashAPI.wallet
                .getMyWallet()
                .then((res) => {
                    if (res && typeof res.depositBalance === 'number') {
                        setWalletBalance(res.depositBalance);
                        AsyncStorage.setItem(`jobflash_wallet_balance_${uid}`, String(res.depositBalance)).catch(() => {});
                    }
                })
                .catch(() => {});
            JobFlashAPI.jobs
                .getMyActiveJob()
                .then((res) => {
                    const job = res?.requesterJob;
                    if (!job) {
                        setFindingJob(null);
                        if (useJobTrackingStore.getState().activeJob?.status === 'in_progress') {
                            useJobTrackingStore.getState().clearActiveJob();
                        }
                        return;
                    }
                    if (job.status === 'FINDING_WORKERS') {
                        setFindingJob(job);
                    } else if (job.status === 'ONDUTY') {
                        setFindingJob(null);
                        const firstAssignment = job.assignments?.[0];
                        const firstWorker = firstAssignment?.worker;
                        useJobTrackingStore.getState().startJobFromRadar({
                            jobId: job.id,
                            category: job.category,
                            title: job.title,
                            address: job.address,
                            lat: job.latitude,
                            lng: job.longitude,
                            workersCount: job.workersNeeded || 1,
                            totalPrice: Number(job.totalWage || 0),
                            jobNote: job.description || '',
                            acceptedWorker: firstWorker,
                            acceptedWorkers: job.assignments?.map((a: any) => a.worker).filter(Boolean),
                        });
                        if (firstAssignment?.pickupImageUrl) {
                            useJobTrackingStore.getState().setPickupImageUrl(firstAssignment.pickupImageUrl);
                        }
                        if (firstAssignment?.status === 'ARRIVED') {
                            useJobTrackingStore.getState().setStep(2);
                        } else if (firstAssignment?.status === 'IN_PROGRESS') {
                            useJobTrackingStore.getState().setStep(3);
                        }
                    }
                })
                .catch(() => {});
        }, [])
    );

    const ensureCanCreateNewJob = (onAllowed: () => void) => {
        if (activeJob && activeJob.status === 'in_progress') {
            Alert.alert(
                language === 'vi' ? 'Bạn đang có đơn chưa hoàn tất' : 'Active Order in Progress',
                language === 'vi'
                    ? 'Mỗi tài khoản chỉ có thể thực hiện 1 đơn tại một thời điểm. Vui lòng hoàn tất đơn hiện tại trước.'
                    : 'Only 1 active order is allowed at a time. Please complete your current order first.',
                [
                    { text: language === 'vi' ? 'Đóng' : 'Close', style: 'cancel' },
                    {
                        text: language === 'vi' ? 'Xem tiến độ' : 'View Progress',
                        onPress: () => router.push('/(requester)/tracking'),
                    },
                ]
            );
            return;
        }
        if (findingJob) {
            Alert.alert(
                language === 'vi' ? 'Đang có đơn tìm thợ' : 'Active Worker Search',
                language === 'vi'
                    ? 'Bạn đang có một yêu cầu đang tìm thợ. Bạn muốn mở lại Radar hay hủy yêu cầu cũ để đặt đơn mới?'
                    : 'You already have an active search. Resume Radar or cancel it to create a new one?',
                [
                    { text: language === 'vi' ? 'Đóng' : 'Close', style: 'cancel' },
                    {
                        text: language === 'vi' ? 'Hủy đơn cũ' : 'Cancel Old',
                        style: 'destructive',
                        onPress: async () => {
                            await JobFlashAPI.jobs.cancelJob(findingJob.id).catch(() => {});
                            setFindingJob(null);
                        },
                    },
                    {
                        text: language === 'vi' ? 'Mở Radar' : 'Open Radar',
                        onPress: () =>
                            router.push({
                                pathname: '/(requester)/radar',
                                params: {
                                    existingJobId: findingJob.id,
                                    address: findingJob.address,
                                    lat: String(findingJob.latitude),
                                    lng: String(findingJob.longitude),
                                    workersCount: String(findingJob.workersNeeded || 1),
                                    category: findingJob.category,
                                    isScanning: 'true',
                                    totalPrice: String(findingJob.totalWage || 0),
                                    paymentMethod: findingJob.paymentMethod || 'CASH',
                                    jobNote: findingJob.description || '',
                                },
                            }),
                    },
                ]
            );
            return;
        }
        onAllowed();
    };

    const handleSelectCategory = (cat: typeof CATEGORIES[0]) => {
        ensureCanCreateNewJob(() => {
            router.push(`/(requester)/categories/${cat.key}` as any);
        });
    };

    const handleOpenPromoDetail = (promo: PromoItem) => {
        setSelectedPromo(promo);
        setIsCopied(false);
    };

    const handleCopyPromoCode = () => {
        if (!selectedPromo) return;
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
            <LiquidGlassBackdrop />
            <StatusBar style="light" />

            {/* 1. HEADER BACKGROUND: TỰ DÀI RA KHI KÉO XUỐNG, LƯỚT LÊN THÌ TRÔI THEO VÀ MỜ NHẸ Ở BOTTOM */}
            <Animated.View
                style={{
                    position: 'absolute',
                    top: -OVER_PULL_BUFFER,
                    left: 0,
                    right: 0,
                    height: dynamicBgHeight,
                    transform: [{ translateY: dynamicBgTranslateY }],
                    zIndex: 0,
                    overflow: 'hidden',
                }}
            >
                <LinearGradient
                    colors={gradients.electric}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ flex: 1, position: 'relative' }}
                >
                    {/* Họa tiết vòng tròn kính mờ nghệ thuật */}
                    <View
                        pointerEvents="none"
                        style={{
                            position: 'absolute',
                            top: OVER_PULL_BUFFER - 40,
                            right: -40,
                            width: 250,
                            height: 250,
                            borderRadius: 125,
                            borderWidth: 30,
                            borderColor: 'rgba(255, 255, 255, 0.16)',
                        }}
                    />
                    <View
                        pointerEvents="none"
                        style={{
                            position: 'absolute',
                            top: OVER_PULL_BUFFER + insets.top,
                            left: -60,
                            width: 210,
                            height: 210,
                            borderRadius: 105,
                            borderWidth: 22,
                            borderColor: 'rgba(255, 255, 255, 0.12)',
                        }}
                    />

                    {/* LỚP ĐỠ MỜ NHẸ Ở BOTTOM (FADE OUT MỊN VÀO NỀN NỘI DUNG) */}
                    <LinearGradient
                        colors={['rgba(255, 255, 255, 0)', colors.background]}
                        style={{
                            position: 'absolute',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            height: 54,
                        }}
                    />
                </LinearGradient>
            </Animated.View>

            {/* 2. NỘI DUNG CUỘN CHÍNH */}
            <Animated.ScrollView
                contentContainerStyle={{
                    paddingTop: insets.top + 8,
                    paddingBottom: 110,
                }}
                bounces={true}
                overScrollMode="always"
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                    { useNativeDriver: false }
                )}
                style={{ zIndex: 10, flex: 1 }}
            >
                {/* DÒNG CHỮ CHÀO & NÚT THÔNG BÁO */}
                <View
                    style={{
                        paddingHorizontal: 16,
                        paddingBottom: 16,
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                    }}
                >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text
                            style={{
                                fontSize: 22,
                                fontWeight: '800',
                                color: '#ffffff',
                                letterSpacing: -0.4,
                            }}
                            numberOfLines={1}
                        >
                            Chào {currentUser?.fullName && currentUser.fullName !== 'Người dùng mới'
                                ? currentUser.fullName
                                : 'Lê Công Chung'}
                        </Text>
                        <Text style={{ fontSize: 13, color: '#dbeafe', fontWeight: '600', marginTop: 2 }}>
                            {language === 'vi' ? 'Hôm nay bạn cần thuê thợ gì?' : 'Find reliable workers for your gigs'}
                        </Text>
                    </View>

                    {/* Chuông thông báo */}
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => router.push('/(shared)/notifications')}
                        style={{
                            width: 40,
                            height: 40,
                            borderRadius: 20,
                            backgroundColor: 'rgba(255, 255, 255, 0.22)',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderWidth: 1,
                            borderColor: 'rgba(255, 255, 255, 0.35)',
                        }}
                    >
                        <Bell size={18} color="#ffffff" />
                    </TouchableOpacity>
                </View>

                {/* CỤM HEADER VÍ JOBFLASH & AVATAR NGƯỜI DÙNG (Theo ui_the_vi_jobflash_tren_trang_chu.md) */}
                <View
                    style={{
                        paddingHorizontal: 16,
                        flexDirection: 'row',
                        alignItems: 'center',
                    }}
                >
                    {/* 1.1 CỤM TRÁI: AVATAR NGƯỜI DÙNG TINH GỌN */}
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => router.push('/(shared)/profile')}
                        style={{
                            position: 'relative',
                            width: 50,
                            height: 50,
                            borderRadius: 25,
                            backgroundColor: 'rgba(255, 255, 255, 0.25)',
                            borderWidth: 2,
                            borderColor: 'rgba(255, 255, 255, 0.65)',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginRight: 12,
                            flexShrink: 0,
                        }}
                    >
                        {currentUser?.avatarUrl || currentUser?.avatar ? (
                            <Image
                                source={{ uri: currentUser.avatarUrl || currentUser.avatar }}
                                style={{ width: 46, height: 46, borderRadius: 23 }}
                                contentFit="cover"
                            />
                        ) : (
                            <View
                                style={{
                                    width: 46,
                                    height: 46,
                                    borderRadius: 23,
                                    backgroundColor: '#e0e7ff',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <User size={26} color="#4f46e5" />
                            </View>
                        )}

                        {/* Huy hiệu xác thực: Dấu tích xanh nhỏ góc trên bên phải avatar */}
                        <View
                            style={{
                                position: 'absolute',
                                top: -2,
                                right: -2,
                                width: 18,
                                height: 18,
                                borderRadius: 9,
                                backgroundColor: '#10b981',
                                borderWidth: 2,
                                borderColor: '#ffffff',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Check size={10} color="#ffffff" strokeWidth={3.5} />
                        </View>
                    </TouchableOpacity>

                    {/* 1.2 CỤM PHẢI: CARD VÍ KÍNH MỜ (FROSTED GLASS WALLET CARD) */}
                    <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => router.push('/(shared)/payment-methods')}
                        style={{
                            flex: 1,
                            borderRadius: 18,
                            backgroundColor: 'rgba(255, 255, 255, 0.16)',
                            borderWidth: 1,
                            borderColor: 'rgba(255, 255, 255, 0.28)',
                            overflow: 'hidden',
                            shadowColor: '#000000',
                            shadowOffset: { width: 0, height: 4 },
                            shadowOpacity: 0.12,
                            shadowRadius: 10,
                            elevation: 3,
                        }}
                    >
                        {/* 2.1 HÀNG TRÊN CÙNG: Tiêu đề & Bảo mật hiển thị */}
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingHorizontal: 14,
                                paddingTop: 10,
                                paddingBottom: 4,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                <Wallet size={14} color="#ffffff" />
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#ffffff' }}>
                                    Ví JobFlash
                                </Text>
                                <ChevronRight size={13} color="#ffffff" strokeWidth={2.5} />
                            </View>

                            {/* Nút icon Con mắt (Bật/tắt ẩn số dư - vùng chạm 32x32px) */}
                            <TouchableOpacity
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                activeOpacity={0.7}
                                onPress={(e) => {
                                    e.stopPropagation?.();
                                    handleToggleBalanceVisibility();
                                }}
                                style={{
                                    width: 32,
                                    height: 32,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                {isBalanceHidden ? (
                                    <EyeOff size={16} color="rgba(255, 255, 255, 0.85)" />
                                ) : (
                                    <Eye size={16} color="#ffffff" />
                                )}
                            </TouchableOpacity>
                        </View>

                        {/* 2.2 HÀNG GIỮA: Hiển thị Số dư khả dụng */}
                        <View style={{ paddingHorizontal: 14, paddingBottom: 8 }}>
                            <Text
                                style={{
                                    fontSize: 20,
                                    fontWeight: '900',
                                    color: '#ffffff',
                                    letterSpacing: -0.5,
                                }}
                            >
                                {isBalanceHidden
                                    ? '*** *** đ'
                                    : `${walletBalance.toLocaleString('vi-VN')} đ`}
                            </Text>
                        </View>

                        {/* 2.3 HÀNG DƯỚI CÙNG: Dải trạng thái & Thao tác nhanh */}
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingHorizontal: 12,
                                paddingVertical: 7,
                                backgroundColor: 'rgba(0, 0, 0, 0.12)',
                                borderTopWidth: 1,
                                borderColor: 'rgba(255, 255, 255, 0.12)',
                            }}
                        >
                            {/* Bên trái: Trạng thái dòng tiền */}
                            {heldAmount > 0 ? (
                                <Text
                                    style={{
                                        fontSize: 10,
                                        fontWeight: '800',
                                        color: '#fef08a',
                                    }}
                                >
                                    TẠM GIỮ: {heldAmount.toLocaleString('vi-VN')} đ
                                </Text>
                            ) : (
                                <Text
                                    style={{
                                        fontSize: 10,
                                        fontWeight: '800',
                                        color: '#a7f3d0',
                                    }}
                                >
                                    SẴN SÀNG THANH TOÁN
                                </Text>
                            )}

                            {/* Bên phải: Nút thao tác nhanh + Nạp tiền */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => router.push('/(shared)/payment-methods')}
                                style={{
                                    backgroundColor: '#10b981',
                                    paddingHorizontal: 9,
                                    paddingVertical: 3.5,
                                    borderRadius: 8,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 2,
                                }}
                            >
                                <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#ffffff' }}>
                                    + Nạp tiền
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </View>

                {/* LƯỚI 8 DANH MỤC CÔNG VIỆC CHUẨN TỪ ICON-CATE */}
                <View style={{ paddingHorizontal: HORIZONTAL_PADDING, marginTop: 22 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                        <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                            {language === 'vi' ? 'Chọn loại thợ bạn cần' : 'Select Worker Category'}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                            8 nhóm ngành
                        </Text>
                    </View>

                    <View
                        style={{
                            flexDirection: 'row',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            rowGap: 12,
                        }}
                    >
                        {CATEGORIES.map((cat) => (
                            <TouchableOpacity
                                key={cat.key}
                                activeOpacity={0.78}
                                onPress={() => handleSelectCategory(cat)}
                                style={[
                                    {
                                        width: CARD_WIDTH,
                                        paddingVertical: 12,
                                        paddingHorizontal: 4,
                                        borderRadius: 18,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    },
                                    shadows.card,
                                ]}
                            >
                                <Image
                                    source={cat.icon}
                                    style={{ width: 44, height: 44 }}
                                    contentFit="contain"
                                />
                                <Text
                                    numberOfLines={2}
                                    style={{
                                        fontSize: 11.5,
                                        fontWeight: '700',
                                        color: colors.text,
                                        textAlign: 'center',
                                        marginTop: 6,
                                        lineHeight: 15,
                                    }}
                                >
                                    {cat.name}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {/* SECTION 1: CAROUSEL BANNER GIỚI THIỆU DỊCH VỤ (VUỐT NGANG HERO CAROUSEL) */}
                <View style={{ marginTop: 22 }}>
                    {(() => {
                        const displayBanners =
                            carouselBanners && carouselBanners.length > 0
                                ? carouselBanners
                                : INTRODUCE_BANNERS;
                        return (
                            <>
                                <View
                                    style={{
                                        paddingHorizontal: 16,
                                        marginBottom: 10,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                    }}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Sparkles size={16} color={colors.primary} />
                                        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                                            {language === 'vi' ? 'Khám phá dịch vụ JobFlash' : 'Explore JobFlash Services'}
                                        </Text>
                                    </View>
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>
                                        {activeBannerIdx + 1} / {displayBanners.length}
                                    </Text>
                                </View>

                                {/* ScrollView Vuốt Ngang Banner Giới Thiệu */}
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    decelerationRate="fast"
                                    snapToInterval={INTRO_BANNER_WIDTH + INTRO_BANNER_GAP}
                                    snapToAlignment="start"
                                    contentContainerStyle={{ paddingHorizontal: 16, gap: INTRO_BANNER_GAP }}
                                    onMomentumScrollEnd={(e) => {
                                        const offset = e.nativeEvent.contentOffset.x;
                                        const idx = Math.min(
                                            displayBanners.length - 1,
                                            Math.max(0, Math.round(offset / (INTRO_BANNER_WIDTH + INTRO_BANNER_GAP)))
                                        );
                                        setActiveBannerIdx(idx);
                                    }}
                                >
                                    {displayBanners.map((banner) => (
                                        <TouchableOpacity
                                            key={banner.id}
                                            activeOpacity={0.88}
                                            onPress={() => {
                                                if (banner.clickActionType === 'PROMOTION' && banner.clickActionTarget) {
                                                    const targetPromo = promoItems.find(
                                                        (p) => p.code.toUpperCase() === banner.clickActionTarget?.toUpperCase()
                                                    );
                                                    if (targetPromo) {
                                                        setSelectedPromo(targetPromo);
                                                        return;
                                                    }
                                                }
                                                router.push(banner.actionRoute as any);
                                            }}
                                            style={{
                                                width: INTRO_BANNER_WIDTH,
                                                height: INTRO_BANNER_HEIGHT,
                                                borderRadius: 14,
                                                overflow: 'hidden',
                                            }}
                                        >
                                            <Image
                                                source={banner.image}
                                                style={{ width: '100%', height: '100%' }}
                                                contentFit="cover"
                                                transition={200}
                                            />
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>

                                {/* Pagination Dots */}
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                        gap: 6,
                                        marginTop: 10,
                                    }}
                                >
                                    {displayBanners.map((_, idx) => (
                                        <View
                                            key={idx}
                                            style={{
                                                width: activeBannerIdx === idx ? 22 : 6,
                                                height: 5,
                                                borderRadius: 3,
                                                backgroundColor: activeBannerIdx === idx ? colors.primary : colors.border,
                                            }}
                                        />
                                    ))}
                                </View>
                            </>
                        );
                    })()}
                </View>

                {/* SECTION 2: CARD ƯU ĐÃI & KHUYẾN MÃI - BỐ CỤC 2 ROW VÀ XUỐNG DÒNG (GRID 2 CỘT) */}
                <View style={{ marginTop: 22, paddingHorizontal: 16 }}>
                    <View
                        style={{
                            marginBottom: 12,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Gift size={17} color={colors.primary} />
                            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                {language === 'vi' ? 'Ưu đãi & Khuyến mãi hot' : 'Exclusive Promotions'}
                            </Text>
                        </View>
                        <TouchableOpacity
                            onPress={() => setShowAllPromos(!showAllPromos)}
                            activeOpacity={0.7}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
                        >
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                                {showAllPromos
                                    ? (language === 'vi' ? 'Thu gọn' : 'Collapse')
                                    : (language === 'vi' ? 'Xem tất cả (5)' : 'View all (5)')}
                            </Text>
                            <ChevronRight size={14} color={colors.primary} />
                        </TouchableOpacity>
                    </View>

                    {/* Lưới 2 thẻ / hàng và tự động xuống dòng (flexWrap wrap) */}
                    <View
                        style={{
                            flexDirection: 'row',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            rowGap: 12,
                        }}
                    >
                        {displayedPromos.map((promo) => (
                            <TouchableOpacity
                                key={promo.id}
                                activeOpacity={0.88}
                                onPress={() => handleOpenPromoDetail(promo)}
                                style={[
                                    {
                                        width: PROMO_CARD_WIDTH,
                                        borderRadius: 16,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        overflow: 'hidden',
                                    },
                                    shadows.card,
                                ]}
                            >
                                {/* Ảnh Vuông Banner 1:1 */}
                                <View style={{ width: '100%', height: PROMO_CARD_IMG_HEIGHT, position: 'relative' }}>
                                    <Image
                                        source={promo.image}
                                        style={{ width: '100%', height: '100%' }}
                                        contentFit="cover"
                                        transition={200}
                                    />

                                    {/* Huy hiệu Badge Tag góc trên */}
                                    <View
                                        style={{
                                            position: 'absolute',
                                            top: 8,
                                            left: 8,
                                            backgroundColor: promo.badgeColor,
                                            paddingHorizontal: 7,
                                            paddingVertical: 3,
                                            borderRadius: 6,
                                        }}
                                    >
                                        <Text style={{ fontSize: 9.5, fontWeight: '900', color: '#ffffff' }}>
                                            {promo.badge}
                                        </Text>
                                    </View>

                                    {/* Tag số lượt còn lại góc trên phải ảnh */}
                                    {promo.remainingUses !== undefined && (
                                        <View
                                            style={{
                                                position: 'absolute',
                                                top: 8,
                                                right: 8,
                                                backgroundColor: 'rgba(15, 23, 42, 0.78)',
                                                paddingHorizontal: 6,
                                                paddingVertical: 3,
                                                borderRadius: 6,
                                            }}
                                        >
                                            <Text style={{ fontSize: 9, fontWeight: '800', color: '#38bdf8' }}>
                                                Còn {promo.remainingUses.toLocaleString('vi-VN')} lượt
                                            </Text>
                                        </View>
                                    )}
                                </View>

                                {/* Phần Thông Tin Card Dọc */}
                                <View style={{ padding: 10 }}>
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            fontSize: 13,
                                            fontWeight: '800',
                                            color: colors.text,
                                            lineHeight: 17,
                                        }}
                                    >
                                        {promo.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            fontSize: 11,
                                            color: colors.textSecondary,
                                            marginTop: 3,
                                            lineHeight: 14,
                                        }}
                                    >
                                        {promo.description}
                                    </Text>

                                    {/* Hàng thông tin HSD & Số lượt còn lại */}
                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            marginTop: 6,
                                        }}
                                    >
                                        <Text style={{ fontSize: 9.5, color: colors.textSecondary }}>
                                            {promo.expiryText}
                                        </Text>
                                        <View
                                            style={{
                                                backgroundColor: isDark ? colors.surfaceContainer : '#eff6ff',
                                                paddingHorizontal: 6,
                                                paddingVertical: 1.5,
                                                borderRadius: 4,
                                            }}
                                        >
                                            <Text style={{ fontSize: 9.5, fontWeight: '700', color: colors.primary }}>
                                                Còn {(promo.remainingUses ?? 1000).toLocaleString('vi-VN')} lượt
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Hàng Mã Giảm & Nút Dùng Ngay */}
                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            marginTop: 8,
                                            paddingTop: 8,
                                            borderTopWidth: 1,
                                            borderColor: colors.border,
                                        }}
                                    >
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 4,
                                                backgroundColor: isDark ? colors.surfaceContainer : '#eff6ff',
                                                paddingHorizontal: 6,
                                                paddingVertical: 2.5,
                                                borderRadius: 6,
                                            }}
                                        >
                                            <Ticket size={11} color={colors.primary} />
                                            <Text
                                                style={{
                                                    fontSize: 10,
                                                    fontWeight: '800',
                                                    color: colors.primary,
                                                }}
                                            >
                                                {promo.code}
                                            </Text>
                                        </View>

                                        <View
                                            style={{
                                                backgroundColor: colors.primary,
                                                paddingHorizontal: 8,
                                                paddingVertical: 3,
                                                borderRadius: 6,
                                            }}
                                        >
                                            <Text style={{ fontSize: 10, fontWeight: '800', color: '#ffffff' }}>
                                                Dùng
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {/* Nút Xem thêm / Thu gọn khi ở chế độ 2 row */}
                    {promoItems.length > 4 && (!showAllPromos ? (
                        <TouchableOpacity
                            onPress={() => setShowAllPromos(true)}
                            activeOpacity={0.75}
                            style={{
                                alignItems: 'center',
                                justifyContent: 'center',
                                paddingVertical: 9,
                                marginTop: 10,
                                borderRadius: 12,
                                backgroundColor: isDark ? colors.surfaceContainer : '#f5f3ff',
                                borderWidth: 1,
                                borderColor: isDark ? colors.border : '#e9d5ff',
                            }}
                        >
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                                {`Xem thêm ${promoItems.length - 4} ưu đãi khác ▾`}
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            onPress={() => setShowAllPromos(false)}
                            activeOpacity={0.75}
                            style={{
                                alignItems: 'center',
                                justifyContent: 'center',
                                paddingVertical: 9,
                                marginTop: 10,
                                borderRadius: 12,
                                backgroundColor: colors.surfaceContainer,
                                borderWidth: 1,
                                borderColor: colors.border,
                            }}
                        >
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>
                                Thu gọn về 2 hàng ▴
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* SECTION 3: THẺ CAM KẾT BẢO HIỂM CHẤT LƯỢNG FLASHCARE */}
                <View style={{ paddingHorizontal: 16, marginTop: 22 }}>
                    <View
                        style={[
                            {
                                padding: 14,
                                borderRadius: 18,
                                backgroundColor: colors.surfaceContainerLow,
                                borderWidth: 1,
                                borderColor: isDark ? colors.border : '#eaddfb',
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 12,
                            },
                            shadows.card,
                        ]}
                    >
                        <View
                            style={{
                                width: 38,
                                height: 38,
                                borderRadius: 19,
                                backgroundColor: colors.surfaceContainer,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <ShieldCheck size={22} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                Cam kết thợ uy tín & Bảo hiểm việc làm
                            </Text>
                            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2, lineHeight: 15 }}>
                                Thợ đã xác thực căn cước NFC • Hỗ trợ đổi thợ trong 15p nếu không hài lòng
                            </Text>
                        </View>
                    </View>
                </View>
            </Animated.ScrollView>

            {/* THANH ĐIỀU HƯỚNG ĐÁY BLUR KÍNH MỜ */}
            <GlassBottomBar />

            {/* MODAL CHI TIẾT ƯU ĐÃI KHUYẾN MÃI (BOTTOM SHEET POPUP CHUẨN APP GRAB/BE) */}
            <Modal
                visible={selectedPromo !== null}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setSelectedPromo(null)}
                statusBarTranslucent={true}
            >
                <View
                    style={{
                        flex: 1,
                        backgroundColor: 'rgba(0, 0, 0, 0.65)',
                        justifyContent: 'flex-end',
                    }}
                >
                    <TouchableOpacity
                        style={{ flex: 1 }}
                        activeOpacity={1}
                        onPress={() => setSelectedPromo(null)}
                    />

                    <View
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 26,
                            borderTopRightRadius: 26,
                            paddingHorizontal: 20,
                            paddingTop: 16,
                            paddingBottom: (insets.bottom > 0 ? insets.bottom : 16) + 10,
                            borderTopWidth: 1,
                            borderColor: colors.border,
                        }}
                    >
                        {/* Thanh gạt trang trí */}
                        <View
                            style={{
                                width: 44,
                                height: 4,
                                borderRadius: 2,
                                backgroundColor: colors.border,
                                alignSelf: 'center',
                                marginBottom: 16,
                            }}
                        />

                        {selectedPromo && (
                            <View>
                                {/* Nút đóng */}
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <BadgePercent size={18} color={colors.primary} />
                                        <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                            Chi tiết ưu đãi
                                        </Text>
                                    </View>
                                    <TouchableOpacity
                                        onPress={() => setSelectedPromo(null)}
                                        style={{
                                            width: 32,
                                            height: 32,
                                            borderRadius: 16,
                                            backgroundColor: colors.surfaceContainer,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        <X size={16} color={colors.textSecondary} />
                                    </TouchableOpacity>
                                </View>

                                {/* Ảnh Banner Khuyến Mãi Lớn */}
                                <View
                                    style={{
                                        width: '100%',
                                        height: 190,
                                        borderRadius: 16,
                                        overflow: 'hidden',
                                        marginBottom: 14,
                                        backgroundColor: colors.surfaceContainer,
                                        position: 'relative',
                                    }}
                                >
                                    <Image
                                        source={selectedPromo.image}
                                        style={{ width: '100%', height: '100%' }}
                                        contentFit="contain"
                                    />
                                    {selectedPromo.remainingUses !== undefined && (
                                        <View
                                            style={{
                                                position: 'absolute',
                                                top: 10,
                                                right: 10,
                                                backgroundColor: 'rgba(15, 23, 42, 0.85)',
                                                paddingHorizontal: 8,
                                                paddingVertical: 4,
                                                borderRadius: 8,
                                            }}
                                        >
                                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#38bdf8' }}>
                                                Còn {selectedPromo.remainingUses.toLocaleString('vi-VN')} lượt
                                            </Text>
                                        </View>
                                    )}
                                </View>

                                {/* Tiêu đề & Nội dung ưu đãi */}
                                <Text style={{ fontSize: 18, fontWeight: '900', color: colors.text, marginBottom: 4 }}>
                                    {selectedPromo.title}
                                </Text>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19, marginBottom: 14 }}>
                                    {selectedPromo.description}
                                </Text>

                                {/* Hàng thông số Số lượt còn lại & Hạn dùng */}
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 10,
                                        marginBottom: 14,
                                    }}
                                >
                                    <View
                                        style={{
                                            flex: 1,
                                            paddingVertical: 10,
                                            paddingHorizontal: 12,
                                            borderRadius: 12,
                                            backgroundColor: isDark ? colors.surfaceContainer : '#eff6ff',
                                            borderWidth: 1,
                                            borderColor: isDark ? colors.border : '#bfdbfe',
                                        }}
                                    >
                                        <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '600' }}>
                                            Số lượt còn lại
                                        </Text>
                                        <Text style={{ fontSize: 16, fontWeight: '900', color: colors.primary, marginTop: 2 }}>
                                            {(selectedPromo.remainingUses ?? 1000).toLocaleString('vi-VN')}{' '}
                                            <Text style={{ fontSize: 12, fontWeight: '600' }}>lượt</Text>
                                        </Text>
                                        {selectedPromo.maxUses !== undefined && (
                                            <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2 }}>
                                                Đã dùng {selectedPromo.usedCount ?? 0} / {selectedPromo.maxUses}
                                            </Text>
                                        )}
                                    </View>

                                    <View
                                        style={{
                                            flex: 1,
                                            paddingVertical: 10,
                                            paddingHorizontal: 12,
                                            borderRadius: 12,
                                            backgroundColor: isDark ? colors.surfaceContainer : '#f8fafc',
                                            borderWidth: 1,
                                            borderColor: isDark ? colors.border : '#e2e8f0',
                                        }}
                                    >
                                        <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '600' }}>
                                            Thời hạn áp dụng
                                        </Text>
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text, marginTop: 4 }}>
                                            {selectedPromo.expiryText}
                                        </Text>
                                    </View>
                                </View>

                                {/* Ô Mã Khuyến Mãi Có Nút Sao Chép */}
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        paddingHorizontal: 14,
                                        paddingVertical: 12,
                                        borderRadius: 14,
                                        backgroundColor: isDark ? colors.surfaceContainer : '#f5f3ff',
                                        borderWidth: 1.5,
                                        borderColor: isDark ? colors.border : '#ddd6fe',
                                        marginBottom: 16,
                                    }}
                                >
                                    <View>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '600' }}>
                                            Mã voucher ({selectedPromo.expiryText})
                                        </Text>
                                        <Text style={{ fontSize: 16, fontWeight: '900', color: colors.primary, marginTop: 2 }}>
                                            {selectedPromo.code}
                                        </Text>
                                    </View>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={handleCopyPromoCode}
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 6,
                                            backgroundColor: isCopied ? '#10b981' : colors.primary,
                                            paddingHorizontal: 14,
                                            paddingVertical: 8,
                                            borderRadius: 10,
                                        }}
                                    >
                                        {isCopied ? (
                                            <>
                                                <Check size={14} color="#ffffff" strokeWidth={3} />
                                                <Text style={{ fontSize: 12, fontWeight: '800', color: '#ffffff' }}>Đã chép</Text>
                                            </>
                                        ) : (
                                            <>
                                                <Copy size={14} color="#ffffff" />
                                                <Text style={{ fontSize: 12, fontWeight: '800', color: '#ffffff' }}>Sao chép</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                </View>

                                {/* Nút Áp Dụng Đăng Việc Ngay */}
                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    onPress={() => {
                                        setSelectedPromo(null);
                                        ensureCanCreateNewJob(() => router.push('/(requester)/create'));
                                    }}
                                    style={{ borderRadius: 14, overflow: 'hidden' }}
                                >
                                    <LinearGradient
                                        colors={gradients.electric}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                        style={{ paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}
                                    >
                                        <Text style={{ fontSize: 15, fontWeight: '800', color: '#ffffff' }}>
                                            Đăng việc áp dụng ưu đãi ngay
                                        </Text>
                                    </LinearGradient>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    );
}
