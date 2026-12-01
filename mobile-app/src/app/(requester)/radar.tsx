import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    Alert,
    Platform,
    Modal,
    StyleSheet,
    ScrollView,
    TextInput,
    ActivityIndicator,
    Switch,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { WebView } from 'react-native-webview';
import { usePromotionStore } from '../../store/usePromotionStore';
import {
    ArrowLeft,
    Crosshair,
    Clock,
    Zap,
    AlertCircle,
    MapPin,
    ChevronRight,
    Search,
    Sparkles,
    Wrench,
    Package,
    Truck,
    Briefcase,
    HeartHandshake,
    Compass,
    Radar,
    X,
    Check,
    Layers,
    Navigation,
} from 'lucide-react-native';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { GOONG_MAPTILES_KEY, GoongService, GoongPlacePrediction } from '../../services/goongService';
import GlassBottomBar from '../../components/GlassBottomBar';
import { useLocationStore } from '../../store/useLocationStore';
import { useJobTrackingStore } from '../../store/useJobTrackingStore';
import { JobFlashAPI } from '../../services/apiClient';
import { SocketClient } from '../../services/socketClient';

const MAX_SCAN_TIME = 180; // 3 phút tối đa
const MIN_SCAN_TIME = 15;  // 15 giây tối thiểu

// Danh sách các địa điểm phổ biến tại TP.HCM để đổi nhanh
const POPULAR_LOCATIONS = [
    { name: 'Quận 1, TP. Hồ Chí Minh', lat: 10.7769, lng: 106.7009 },
    { name: 'Quận 3, TP. Hồ Chí Minh', lat: 10.7844, lng: 106.6844 },
    { name: 'Quận Bình Thạnh, TP. Hồ Chí Minh', lat: 10.8018, lng: 106.7114 },
    { name: 'Quận Tân Bình, TP. Hồ Chí Minh', lat: 10.7992, lng: 106.6531 },
    { name: 'TP. Thủ Đức, TP. Hồ Chí Minh', lat: 10.8504, lng: 106.7718 },
    { name: 'Quận 7, TP. Hồ Chí Minh', lat: 10.734, lng: 106.7218 },
];

export default function RequesterRadarScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { colors, shadows, isDark } = useAppTheme();
    const { t, language } = useI18n();

    // Nhận thông số từ form dịch vụ trước đó nếu có
    const params = useLocalSearchParams<{
        existingJobId?: string;
        address?: string;
        lat?: string;
        lng?: string;
        workersCount?: string;
        category?: string;
        isScanning?: string;
        paymentMethod?: string;
        totalPrice?: string;
        originalPrice?: string;
        discountAmount?: string;
        voucherCode?: string;
        customerPaid?: string;
        jobNote?: string;
    }>();

    const isInitiallyScanning = Boolean(params.isScanning === 'true' || params.category || params.existingJobId);

    // Quản lý 3 trạng thái của màn hình: 'idle' (Mặc định) | 'scanning' (Đang quét)
    const [screenState, setScreenState] = useState<'idle' | 'scanning'>(
        isInitiallyScanning ? 'scanning' : 'idle'
    );

    const storedLocation = useLocationStore((state) => state);
    const setStoreLocation = useLocationStore((state) => state.setLocation);
    const setAutoLocationEnabled = useLocationStore((state) => state.setAutoLocationEnabled);
    const isAutoLocationEnabled = storedLocation.isAutoLocationEnabled;

    // Vị trí khách hàng (Chỉ tự động điền vị trí hiện tại khi bật định vị isAutoLocationEnabled)
    const [currentLat, setCurrentLat] = useState<number>(
        parseFloat(params.lat || '') || (storedLocation.isAutoLocationEnabled ? storedLocation.lat : 10.7769)
    );
    const [currentLng, setCurrentLng] = useState<number>(
        parseFloat(params.lng || '') || (storedLocation.isAutoLocationEnabled ? storedLocation.lng : 106.7009)
    );
    const [currentAddress, setCurrentAddress] = useState<string>(
        params.address || (storedLocation.isAutoLocationEnabled ? (storedLocation.address || 'Đang lấy vị trí GPS...') : (storedLocation.address || 'Chưa chọn vị trí'))
    );

    // Số thợ cần tuyển & trạng thái đơn hàng thật
    const targetWorkers = parseInt(params.workersCount || '', 10) || 1;
    const [acceptedWorkers, setAcceptedWorkers] = useState<number>(0);
    const [activeJobId, setActiveJobId] = useState<string | null>(params.existingJobId || null);
    const activeJobIdRef = useRef<string | null>(params.existingJobId || null);
    const isAcceptedRef = useRef<boolean>(false);

    useEffect(() => {
        activeJobIdRef.current = activeJobId;
    }, [activeJobId]);

    // Tự động hủy đơn nếu người dùng thoát khỏi màn hình Radar (bấm Back hệ thống) khi chưa có thợ nhận
    useEffect(() => {
        return () => {
            if (activeJobIdRef.current && !isAcceptedRef.current) {
                JobFlashAPI.jobs.cancelJob(activeJobIdRef.current).catch(() => {});
            }
        };
    }, []);

    // Quản lý thời gian quét tìm thợ
    const [remainingSeconds, setRemainingSeconds] = useState<number>(MAX_SCAN_TIME);
    const [showTimeoutModal, setShowTimeoutModal] = useState<boolean>(false);

    // Quản lý modal đổi địa chỉ ở trạng thái Idle
    const [showAddressModal, setShowAddressModal] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [isSearching, setIsSearching] = useState<boolean>(false);
    const [predictions, setPredictions] = useState<GoongPlacePrediction[]>([]);

    const webViewRef = useRef<any>(null);

    // Cập nhật lại trạng thái & vị trí khi params hoặc store thay đổi
    useEffect(() => {
        if (params.lat && params.lng) {
            const newLat = parseFloat(params.lat) || 10.7769;
            const newLng = parseFloat(params.lng) || 106.7009;
            const newAddr = params.address || currentAddress;
            setCurrentLat(newLat);
            setCurrentLng(newLng);
            setCurrentAddress(newAddr);
            setStoreLocation(newAddr, newLat, newLng);
            handleRecenter(newLat, newLng);
        } else if (!isInitiallyScanning && storedLocation.lat && storedLocation.lng) {
            setCurrentLat(storedLocation.lat);
            setCurrentLng(storedLocation.lng);
            if (storedLocation.address) setCurrentAddress(storedLocation.address);
            handleRecenter(storedLocation.lat, storedLocation.lng);
        }

        if (params.isScanning === 'true' || params.category) {
            setScreenState('scanning');
            setRemainingSeconds(MAX_SCAN_TIME);
            setShowTimeoutModal(false);
        }
    }, [params.isScanning, params.category, params.lat, params.lng, params.address]);

    // Thời gian đã quét
    const elapsedSeconds = MAX_SCAN_TIME - remainingSeconds;
    const canCancel = elapsedSeconds >= MIN_SCAN_TIME;
    const cancelCooldown = Math.max(0, MIN_SCAN_TIME - elapsedSeconds);

    // Tự động mở rộng bán kính quét ra xa dần theo thời gian: 5km -> 10km -> 20km -> 35km
    const currentRadius = useMemo(() => {
        if (elapsedSeconds < 30) return 5;
        if (elapsedSeconds < 60) return 10;
        if (elapsedSeconds < 120) return 20;
        return 35;
    }, [elapsedSeconds]);

    // Thanh tiến trình thời gian quét (Top Progress Bar)
    const progressPercent = Math.min(100, Math.max(0, (remainingSeconds / MAX_SCAN_TIME) * 100));

    // Bộ đếm ngược 180s khi ở trạng thái Scanning
    useEffect(() => {
        if (screenState !== 'scanning' || showTimeoutModal) return;

        const timer = setInterval(() => {
            setRemainingSeconds((prev) => {
                if (prev <= 1) {
                    clearInterval(timer);
                    setShowTimeoutModal(true);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [screenState, showTimeoutModal]);

    // Format thời gian mm:ss
    const formatTime = (secs: number) => {
        const m = Math.floor(secs / 60).toString().padStart(2, '0');
        const s = (secs % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    // Định vị lại bản đồ về tâm khách hàng
    const handleRecenter = (lat?: number, lng?: number) => {
        const targetLat = lat ?? currentLat;
        const targetLng = lng ?? currentLng;
        if (webViewRef.current) {
            webViewRef.current.injectJavaScript(`
                if (window.recenter) {
                    window.recenter(${targetLat}, ${targetLng});
                }
                true;
            `);
        }
    };

    // Trạng thái đang định vị GPS tự động
    const [isLocatingGPS, setIsLocatingGPS] = useState<boolean>(false);

    // Tự động định vị GPS vị trí hiện tại của thiết bị (không cần nhập tay)
    const handleAutoLocateCurrent = useCallback(async (isSilent = false) => {
        setIsLocatingGPS(true);
        try {
            const loc = await GoongService.getCurrentLocation();
            if (loc && loc.latitude && loc.longitude) {
                const finalAddr = loc.address || `Vị trí GPS (${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)})`;
                setCurrentLat(loc.latitude);
                setCurrentLng(loc.longitude);
                setCurrentAddress(finalAddr);
                setStoreLocation(finalAddr, loc.latitude, loc.longitude);
                setAutoLocationEnabled(true);
                handleRecenter(loc.latitude, loc.longitude);
                setShowAddressModal(false);
            }
        } catch (err: any) {
            console.warn('[Radar] Lỗi định vị GPS:', err);
            if (!isSilent) {
                Alert.alert(
                    language === 'vi' ? 'Không thể định vị' : 'Location Error',
                    language === 'vi'
                        ? 'Không thể lấy vị trí hiện tại qua GPS. Vui lòng kiểm tra quyền vị trí trên thiết bị.'
                        : 'Unable to get current GPS location. Please check location permissions.'
                );
            }
        } finally {
            setIsLocatingGPS(false);
        }
    }, [language]);

    // Chỉ tự động định vị nếu isAutoLocationEnabled = true (mặc định tắt thì không điền vị trí hiện tại)
    useEffect(() => {
        if (!isInitiallyScanning && (!params.lat || !params.lng) && isAutoLocationEnabled) {
            handleAutoLocateCurrent(true);
        }
    }, [isAutoLocationEnabled]);

    // Bật / tắt vị trí hiện tại ở radar (đáp ứng yêu cầu: khi bật mới tự động điền vị trí hiện tại, mặc định tắt)
    const handleToggleAutoLocation = async (enabled: boolean) => {
        setAutoLocationEnabled(enabled);
        if (enabled) {
            await handleAutoLocateCurrent(false);
        } else {
            // Khi tắt định vị: xóa vị trí hiện tại tự động điền
            setStoreLocation('', 10.7769, 106.7009);
            setCurrentAddress('Chưa chọn vị trí');
        }
    };

    // Chuyển tiếp sang màn hình Tiến độ công việc khi đủ thợ nhận cuốc (Đặc tả TienDoCV.md)
    const handleStartJobAndGoToTracking = useCallback((acceptedPayload?: any) => {
        isAcceptedRef.current = true;
        const finalAddr =
            currentAddress !== 'Chưa chọn vị trí' && currentAddress !== 'Đang lấy vị trí GPS...'
                ? currentAddress
                : params.address || 'Sảnh Diamond, White Palace, 194 Hoàng Văn Thụ, Phú Nhuận';

        const paymentMethodUpper = (params.paymentMethod || 'WALLET').toUpperCase();
        const paymentMethod =
            paymentMethodUpper.includes('WALLET') || paymentMethodUpper.includes('VÍ')
                ? 'wallet'
                : paymentMethodUpper.includes('CARD') || paymentMethodUpper.includes('MOMO') || paymentMethodUpper.includes('VISA')
                ? 'card'
                : 'cash';

        const parsedTotal = parseFloat(params.totalPrice || '');
        const finalPrice = !isNaN(parsedTotal) && parsedTotal > 0 ? parsedTotal : 1050000;

        useJobTrackingStore.getState().startJobFromRadar({
            jobId: acceptedPayload?.job?.id || activeJobId || undefined,
            category: params.category || 'phuc-vu',
            title: acceptedPayload?.job?.title || undefined,
            address: finalAddr,
            lat: currentLat || 10.8031,
            lng: currentLng || 106.6784,
            workersCount: targetWorkers || 1,
            totalPrice: finalPrice,
            paymentMethod,
            jobNote: params.jobNote,
            acceptedWorker: acceptedPayload?.worker,
            acceptedWorkers:
                acceptedPayload?.workers ||
                acceptedPayload?.job?.assignments?.map((a: any) => a.worker).filter(Boolean),
        });

        router.replace({
            pathname: '/(requester)/tracking',
            params: {
                totalPrice: String(finalPrice),
                paymentMethod,
                category: params.category || 'phuc-vu',
            },
        });
    }, [currentAddress, params, currentLat, currentLng, targetWorkers]);

    // Tạo đơn thật lên Backend khi bắt đầu quét & lắng nghe sự kiện Thợ nhận đơn qua Socket.io
    useEffect(() => {
        if (screenState !== 'scanning') return;
        let isMounted = true;

        const syncJobState = (job: any) => {
            if (!isMounted || !job || isAcceptedRef.current) return;
            if (typeof job.workersAccepted === 'number') {
                setAcceptedWorkers(job.workersAccepted);
            }
            if (job.status === 'ONDUTY' || (typeof job.workersAccepted === 'number' && job.workersAccepted >= targetWorkers)) {
                handleStartJobAndGoToTracking({
                    job,
                    worker: job.assignments?.[0]?.worker,
                });
            }
        };

        const initRealJobAndSocket = async () => {
            if (activeJobId) {
                SocketClient.emit('job:join_room', { jobId: activeJobId });
                JobFlashAPI.jobs
                    .getJobById(activeJobId)
                    .then(syncJobState)
                    .catch(() => {});
                return;
            }
            if (!activeJobId) {
                const parsedTotal = parseFloat(params.totalPrice || '');
                const finalPrice = !isNaN(parsedTotal) && parsedTotal > 0 ? parsedTotal : 250000;
                const wagePerWorker = Math.round(finalPrice / Math.max(1, targetWorkers));
                const discountAmount = params.discountAmount ? parseFloat(params.discountAmount) : 0;
                const voucherCode = params.voucherCode || '';
                const customerPaid = params.customerPaid ? parseFloat(params.customerPaid) : Math.max(0, finalPrice - discountAmount);
                const jobAddr =
                    currentAddress !== 'Chưa chọn vị trí' && currentAddress !== 'Đang lấy vị trí GPS...'
                        ? currentAddress
                        : params.address || 'TP. Hồ Chí Minh';

                const CATEGORY_TITLES: Record<string, string> = {
                    'van-chuyen': 'Vận chuyển & Giao hàng',
                    've-sinh-don-dep': 'Vệ sinh dọn dẹp',
                    'viec-nang': 'Bốc xếp & Việc nặng',
                    'sua-chua': 'Sửa chữa điện nước',
                    'phuc-vu': 'Phục vụ & Sự kiện',
                    'cham-soc': 'Chăm sóc người thân / thú cưng',
                    'chuyen-mon': 'Thợ kỹ thuật chuyên môn',
                    'khac': 'Việc làm nhanh',
                };
                const rawNote = params.jobNote || '';
                const shortTitle =
                    rawNote && rawNote.length <= 60 && !rawNote.includes('|')
                        ? rawNote
                        : CATEGORY_TITLES[params.category || 'khac'] || 'Yêu cầu tìm thợ nhanh';

                try {
                    const created = await JobFlashAPI.jobs.createJob({
                        title: shortTitle,
                        category: params.category || 'khac',
                        description: rawNote || undefined,
                        paymentMethod: params.paymentMethod || 'CASH',
                        workersNeeded: targetWorkers,
                        wageType: 'PACKAGE',
                        wagePerWorker,
                        latitude: currentLat || 10.7769,
                        longitude: currentLng || 106.7009,
                        address: jobAddr,
                        originalPrice: finalPrice,
                        discountAmount,
                        voucherCode,
                        customerPaid,
                    });

                    if (isMounted && created?.id) {
                        if (voucherCode) {
                            usePromotionStore.getState().recordVoucherUsed(voucherCode);
                        }
                        setActiveJobId(created.id);
                        SocketClient.emit('job:join_room', { jobId: created.id });
                    }
                } catch (err: any) {
                    const msg = err?.message || (language === 'vi' ? 'Không thể kết nối máy chủ để tìm thợ.' : 'Cannot connect to server.');
                    if (isMounted) {
                        Alert.alert(
                            language === 'vi' ? 'Không thể tạo đơn mới' : 'Cannot Create Order',
                            msg,
                            [{ text: 'OK', onPress: () => router.back() }]
                        );
                    }
                }
            }
        };

        initRealJobAndSocket();

        const offAccepted = SocketClient.on('job:accepted', (payload: any) => {
            if (!isMounted) return;
            setAcceptedWorkers((prev) => {
                const next = typeof payload?.job?.workersAccepted === 'number'
                    ? payload.job.workersAccepted
                    : prev + 1;
                if (next >= targetWorkers) {
                    setTimeout(() => {
                        handleStartJobAndGoToTracking(payload);
                    }, 800);
                }
                return next;
            });
        });

        const offWorkerCancelled = SocketClient.on('job:worker_cancelled', (payload: any) => {
            if (!isMounted) return;
            if (activeJobIdRef.current && payload?.jobId && payload.jobId !== activeJobIdRef.current) return;
            setAcceptedWorkers((prev) =>
                typeof payload?.workersAccepted === 'number'
                    ? payload.workersAccepted
                    : Math.max(0, prev - 1)
            );
            if (payload?.reason) {
                Alert.alert(
                    language === 'vi' ? 'Thợ vừa hủy nhận đơn' : 'Worker Cancelled',
                    language === 'vi'
                        ? `Lý do: "${payload.reason}". Hệ thống đang tiếp tục tìm thợ khác cho bạn.`
                        : `Reason: "${payload.reason}". Continuing search for another worker.`
                );
            }
        });

        const offJobCancelled = SocketClient.on('job:cancelled', (payload: any) => {
            if (!isMounted) return;
            if (activeJobIdRef.current && payload?.jobId && payload.jobId !== activeJobIdRef.current) return;
            const cancelReasonText = payload?.reason || 'Đơn hàng đã bị can thiệp hủy bởi Quản trị viên.';
            Alert.alert(
                language === 'vi' ? 'Đơn hàng đã bị hủy' : 'Gig Cancelled',
                language === 'vi'
                    ? `Thông báo hủy đơn từ Quản trị viên:\n"${cancelReasonText}"`
                    : `Cancellation notice from Administrator:\n"${cancelReasonText}"`,
                [{ text: 'OK', onPress: () => router.replace('/(requester)') }]
            );
        });

        // Polling dự phòng mỗi 3s đề phòng Socket bị lỡ sự kiện job:accepted
        const pollTimer = activeJobId
            ? setInterval(() => {
                  if (isAcceptedRef.current) return;
                  SocketClient.emit('job:join_room', { jobId: activeJobId });
                  JobFlashAPI.jobs
                      .getJobById(activeJobId)
                      .then(syncJobState)
                      .catch(() => {});
              }, 3000)
            : null;

        return () => {
            isMounted = false;
            if (pollTimer) clearInterval(pollTimer);
            offAccepted();
            offWorkerCancelled();
            offJobCancelled();
        };
    }, [screenState, activeJobId]);

    // Khởi tạo lại phiên quét khi bấm "Tìm lại ngay"
    const handleRestartScan = () => {
        setShowTimeoutModal(false);
        setActiveJobId(null);
        setAcceptedWorkers(0);
        setRemainingSeconds(MAX_SCAN_TIME);
        setScreenState('scanning');
        handleRecenter();
    };

    // Hủy đơn & quay lại form đã nhập trước đó (nếu đi từ form tạo việc) hoặc về trạng thái Idle
    const handleBackToIdle = async () => {
        const jobIdToCancel = activeJobId || activeJobIdRef.current;
        activeJobIdRef.current = null;
        setActiveJobId(null);
        setScreenState('idle');
        setAcceptedWorkers(0);
        setShowTimeoutModal(false);

        if (jobIdToCancel) {
            await JobFlashAPI.jobs.cancelJob(jobIdToCancel).catch(() => {});
        }

        if (isInitiallyScanning && router.canGoBack()) {
            router.back();
            return;
        }

        setRemainingSeconds(MAX_SCAN_TIME);
        handleRecenter();
    };

    // Xử lý nút Hủy tìm kiếm
    const handleCancelSearch = () => {
        if (!canCancel) {
            Alert.alert(
                'Chưa thể hủy',
                `Vui lòng chờ ít nhất ${cancelCooldown}s để hệ thống kết nối với các thợ gần nhất.`
            );
            return;
        }

        Alert.alert(
            language === 'vi' ? 'Hủy tìm kiếm thợ' : 'Cancel Worker Search',
            language === 'vi'
                ? 'Bạn có chắc chắn muốn hủy phiên quét tìm thợ này không? (Số tiền tạm giữ nếu có sẽ được bảo lưu/hoàn trả nguyên vẹn).'
                : 'Are you sure you want to cancel scanning for workers?',
            [
                { text: language === 'vi' ? 'Tiếp tục tìm' : 'Keep Searching', style: 'cancel' },
                {
                    text: language === 'vi' ? 'Hủy tìm kiếm' : 'Cancel Search',
                    style: 'destructive',
                    onPress: () => {
                        handleBackToIdle();
                    },
                },
            ]
        );
    };

    // Xử lý nút Header Back
    const handleHeaderBack = () => {
        if (screenState === 'scanning') {
            if (!canCancel) {
                Alert.alert(
                    'Đang phát tín hiệu tìm thợ',
                    `Vui lòng chờ thêm ${cancelCooldown}s trước khi rời khỏi màn hình tìm kiếm.`
                );
                return;
            }
            handleCancelSearch();
            return;
        }

        // Ở trạng thái Idle, back về trang trước hoặc về tab khám phá
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/(requester)');
        }
    };

    // Tìm kiếm địa điểm qua Goong Places API
    const handleSearchAddress = async (query: string) => {
        setSearchQuery(query);
        if (query.trim().length < 2) {
            setPredictions([]);
            return;
        }
        setIsSearching(true);
        try {
            const results = await GoongService.searchPlaces(query);
            setPredictions(results);
        } catch {
            setPredictions([]);
        } finally {
            setIsSearching(false);
        }
    };

    // Chọn một địa chỉ mới từ danh sách tìm kiếm
    const handleSelectPlace = async (prediction: GoongPlacePrediction) => {
        setIsSearching(true);
        try {
            const detail = await GoongService.getPlaceDetail(prediction.placeId);
            if (detail && detail.latitude && detail.longitude) {
                setCurrentLat(detail.latitude);
                setCurrentLng(detail.longitude);
                setCurrentAddress(detail.formattedAddress);
                setStoreLocation(detail.formattedAddress, detail.latitude, detail.longitude);
                setShowAddressModal(false);
                setSearchQuery('');
                setPredictions([]);
                handleRecenter(detail.latitude, detail.longitude);
            } else {
                setCurrentAddress(prediction.description);
                setStoreLocation(prediction.description, currentLat, currentLng);
                setShowAddressModal(false);
            }
        } catch {
            setCurrentAddress(prediction.description);
            setShowAddressModal(false);
        } finally {
            setIsSearching(false);
        }
    };

    // Chọn địa chỉ từ danh sách quận phổ biến
    const handleSelectPopularLocation = (loc: { name: string; lat: number; lng: number }) => {
        setCurrentLat(loc.lat);
        setCurrentLng(loc.lng);
        setCurrentAddress(loc.name);
        setStoreLocation(loc.name, loc.lat, loc.lng);
        setShowAddressModal(false);
        setSearchQuery('');
        setPredictions([]);
        handleRecenter(loc.lat, loc.lng);
    };

    // Chuyển tới form dịch vụ nhanh kèm tọa độ và địa chỉ đã chọn (đồng bộ qua Store & Params nếu đã có địa chỉ hợp lệ)
    const handleNavigateToService = (categoryRoute: string) => {
        const hasValidAddress = currentAddress && currentAddress !== 'Chưa chọn vị trí' && currentAddress !== 'Đang lấy vị trí GPS...';
        if (hasValidAddress) {
            setStoreLocation(currentAddress, currentLat, currentLng);
            router.push({
                pathname: categoryRoute as any,
                params: {
                    address: currentAddress,
                    lat: String(currentLat),
                    lng: String(currentLng),
                },
            });
        } else {
            router.push({
                pathname: categoryRoute as any,
            });
        }
    };

    // HTML bản đồ Goong Maps toàn màn hình
    // Tự động bật/tắt sóng radar và thợ trực tuyến theo screenState
    const goongMapHtml = useMemo(() => {
        const styleUrl = isDark
            ? `https://tiles.goong.io/assets/goong_map_dark.json?api_key=${GOONG_MAPTILES_KEY}`
            : `https://tiles.goong.io/assets/goong_map_web.json?api_key=${GOONG_MAPTILES_KEY}`;

        const isScanningMode = screenState === 'scanning';

        return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
    <link rel="preconnect" href="https://tiles.goong.io" crossorigin />
    <script src="https://cdn.jsdelivr.net/npm/maplibre-gl@2.4.0/dist/maplibre-gl.js"></script>
    <link href="https://cdn.jsdelivr.net/npm/maplibre-gl@2.4.0/dist/maplibre-gl.css" rel="stylesheet" />
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
        body, html { width: 100%; height: 100%; overflow: hidden; background-color: ${isDark ? '#0f172a' : '#f8fafc'}; }
        #map { position: absolute; top: 0; bottom: 0; left: 0; right: 0; width: 100%; height: 100%; }

        /* VÙNG TÂM ĐỊNH VỊ KHÁCH HÀNG */
        .radar-center-container {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 320px;
            height: 320px;
            pointer-events: none;
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 50;
        }

        /* 3 Vòng sóng tròn đồng tâm lan rộng dần ra ngoài (Chỉ bật khi scanning) */
        .pulse-ring {
            position: absolute;
            width: 90px;
            height: 90px;
            border-radius: 50%;
            border: 2px solid rgba(37, 99, 235, 0.45);
            background: radial-gradient(circle, rgba(37, 99, 235, 0.12) 0%, rgba(6, 182, 212, 0.04) 70%, transparent 100%);
            animation: radarPulse 3.6s cubic-bezier(0.2, 0.6, 0.35, 1) infinite;
            pointer-events: none;
            display: ${isScanningMode ? 'block' : 'none'};
        }
        .pulse-ring.ring-2 {
            animation-delay: 1.2s;
        }
        .pulse-ring.ring-3 {
            animation-delay: 2.4s;
        }

        @keyframes radarPulse {
            0% {
                transform: scale(0.2);
                opacity: 0.85;
                border-width: 3px;
            }
            50% {
                opacity: 0.45;
            }
            100% {
                transform: scale(3.4);
                opacity: 0;
                border-width: 1px;
            }
        }

        /* Điểm ghim trung tâm định vị khách hàng */
        .center-pin-core {
            position: absolute;
            width: 20px;
            height: 20px;
            border-radius: 50%;
            background-color: #2563eb;
            border: 4px solid #ffffff;
            box-shadow: 0 0 16px rgba(37, 99, 235, 0.55), 0 2px 8px rgba(0, 0, 0, 0.25);
            z-index: 100;
        }

        .center-halo {
            position: absolute;
            width: 44px;
            height: 44px;
            border-radius: 50%;
            background-color: rgba(37, 99, 235, 0.18);
            border: 1.5px solid rgba(37, 99, 235, 0.35);
            z-index: 90;
        }

        /* Thợ trực tuyến xung quanh điểm tâm (Chỉ bật khi scanning) */
        .worker-dot {
            position: absolute;
            width: 12px;
            height: 12px;
            border-radius: 50%;
            background-color: #10b981;
            border: 2.5px solid #ffffff;
            box-shadow: 0 0 10px rgba(16, 185, 129, 0.7);
            animation: workerPulse 2s ease-in-out infinite;
            display: ${isScanningMode ? 'block' : 'none'};
        }
        .worker-dot.blue {
            background-color: #0284c7;
            box-shadow: 0 0 10px rgba(2, 132, 199, 0.7);
        }

        @keyframes workerPulse {
            0%, 100% { transform: scale(1); opacity: 0.9; }
            50% { transform: scale(1.3); opacity: 1; }
        }
    </style>
</head>
<body>
    <div id="map"></div>

    <div class="radar-center-container" id="radar-container">
        <div class="pulse-ring ring-1"></div>
        <div class="pulse-ring ring-2"></div>
        <div class="pulse-ring ring-3"></div>
        <div class="center-halo"></div>
        <div class="center-pin-core"></div>

        <!-- Thợ trực tuyến rải rác xung quanh bán kính quét -->
        <div class="worker-dot" style="top: 24%; left: 70%; animation-delay: 0.2s;"></div>
        <div class="worker-dot blue" style="bottom: 26%; left: 30%; animation-delay: 0.6s;"></div>
        <div class="worker-dot" style="top: 74%; right: 26%; animation-delay: 1.1s;"></div>
        <div class="worker-dot blue" style="top: 34%; left: 22%; animation-delay: 1.5s;"></div>
    </div>

    <script>
        const styleUrl = '${styleUrl}';
        const map = new maplibregl.Map({
            container: 'map',
            style: styleUrl,
            center: [${currentLng}, ${currentLat}],
            zoom: 15,
            attributionControl: false,
            dragPan: true,
            pitchWithRotate: false,
            touchZoomRotate: true,
        });

        window.map = map;

        window.recenter = function(lat, lng) {
            if (map) {
                map.flyTo({
                    center: [lng, lat],
                    zoom: 15,
                    essential: true,
                    speed: 1.4,
                });
            }
        };
    </script>
</body>
</html>`;
    }, [isDark, screenState, currentLat, currentLng]);

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
            <View style={{ flex: 1, position: 'relative' }}>
                {/* 1. LỚP NỀN BẢN ĐỒ GOONG MAPS TRÀN TOÀN MÀN HÌNH (FULL-BLEED MAP) */}
                <View style={StyleSheet.absoluteFill}>
                    <WebView
                        ref={webViewRef}
                        key={`radar-map-${currentLat.toFixed(4)}-${currentLng.toFixed(4)}-${screenState}`}
                        source={{ html: goongMapHtml }}
                        style={{ flex: 1, backgroundColor: 'transparent' }}
                        originWhitelist={['*']}
                        javaScriptEnabled={true}
                        domStorageEnabled={true}
                        scrollEnabled={false}
                        onLoadEnd={() => {
                            handleRecenter(currentLat, currentLng);
                        }}
                    />
                </View>

                {/* 2. HEADER NỔI PHÍA TRÊN */}
                {screenState === 'idle' ? (
                    /* 2.1. Thanh địa chỉ nổi phía trên (Floating Location Bar - Ở trạng thái Idle) */
                    <View
                        style={{
                            position: 'absolute',
                            top: insets.top > 0 ? 8 : 16,
                            left: 16,
                            right: 16,
                            zIndex: 40,
                        }}
                    >
                        <View
                            style={[
                                {
                                    paddingHorizontal: 14,
                                    paddingVertical: 10,
                                    borderRadius: 18,
                                    backgroundColor: isDark
                                        ? 'rgba(15, 23, 42, 0.94)'
                                        : 'rgba(255, 255, 255, 0.95)',
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                },
                                shadows.floating,
                            ]}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    onPress={() => handleAutoLocateCurrent(false)}
                                    disabled={isLocatingGPS}
                                    style={{
                                        width: 36,
                                        height: 36,
                                        borderRadius: 18,
                                        backgroundColor: isLocatingGPS ? colors.primary + '20' : colors.primaryContainer + '30',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                >
                                    {isLocatingGPS ? (
                                        <ActivityIndicator size="small" color={colors.primary} />
                                    ) : (
                                        <MapPin size={18} color={colors.primary} />
                                    )}
                                </TouchableOpacity>

                                <View style={{ flex: 1 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>
                                            {language === 'vi' ? 'Vị trí hiện tại:' : 'Current location:'}
                                        </Text>
                                        {isLocatingGPS && (
                                            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.primary }}>
                                                {language === 'vi' ? '(Đang định vị...)' : '(Locating...)'}
                                            </Text>
                                        )}
                                    </View>
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            fontSize: 13,
                                            fontWeight: '800',
                                            color: colors.text,
                                            marginTop: 1,
                                        }}
                                    >
                                        {currentAddress}
                                    </Text>
                                </View>

                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <TouchableOpacity
                                        activeOpacity={0.75}
                                        onPress={() => handleAutoLocateCurrent(false)}
                                        disabled={isLocatingGPS}
                                        style={{
                                            width: 32,
                                            height: 32,
                                            borderRadius: 16,
                                            backgroundColor: colors.surfaceContainer,
                                            borderWidth: 1,
                                            borderColor: colors.border,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                    >
                                        {isLocatingGPS ? (
                                            <ActivityIndicator size="small" color={colors.primary} />
                                        ) : (
                                            <Crosshair size={16} color={colors.primary} />
                                        )}
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.75}
                                        onPress={() => setShowAddressModal(true)}
                                        style={{
                                            paddingHorizontal: 12,
                                            paddingVertical: 6,
                                            borderRadius: 12,
                                            backgroundColor: colors.primary + '15',
                                        }}
                                    >
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>
                                            {language === 'vi' ? 'Đổi >' : 'Change >'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {/* Dòng chuyển đổi Bật/Tắt định vị vị trí hiện tại (Switch) */}
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    marginTop: 8,
                                    paddingTop: 8,
                                    borderTopWidth: 1,
                                    borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <View
                                        style={{
                                            width: 8,
                                            height: 8,
                                            borderRadius: 4,
                                            backgroundColor: isAutoLocationEnabled ? '#10b981' : colors.textSecondary,
                                        }}
                                    />
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>
                                        {language === 'vi' ? 'Tự động định vị GPS vị trí hiện tại' : 'Auto GPS Location Detection'}
                                    </Text>
                                </View>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: isAutoLocationEnabled ? colors.primary : colors.textSecondary }}>
                                        {isAutoLocationEnabled ? (language === 'vi' ? 'Bật' : 'ON') : (language === 'vi' ? 'Tắt' : 'OFF')}
                                    </Text>
                                    <Switch
                                        value={isAutoLocationEnabled}
                                        onValueChange={handleToggleAutoLocation}
                                        trackColor={{ false: colors.border, true: colors.primary + '80' }}
                                        thumbColor={isAutoLocationEnabled ? colors.primary : '#f4f3f4'}
                                        style={{ transform: [{ scaleX: 0.75 }, { scaleY: 0.75 }] }}
                                    />
                                </View>
                            </View>
                        </View>
                    </View>
                ) : (
                    /* 2.2. Header nổi phía trên (Ở trạng thái Scanning) */
                    <View
                        style={{
                            position: 'absolute',
                            top: insets.top > 0 ? 8 : 16,
                            left: 16,
                            right: 16,
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            zIndex: 40,
                        }}
                    >
                        <TouchableOpacity
                            onPress={handleHeaderBack}
                            activeOpacity={0.8}
                            style={[
                                {
                                    width: 42,
                                    height: 42,
                                    borderRadius: 21,
                                    backgroundColor: isDark
                                        ? 'rgba(15, 23, 42, 0.92)'
                                        : 'rgba(255, 255, 255, 0.95)',
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                },
                                shadows.floating,
                            ]}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <ArrowLeft size={20} color={colors.text} />
                        </TouchableOpacity>

                        <View
                            style={[
                                {
                                    paddingHorizontal: 14,
                                    paddingVertical: 7,
                                    borderRadius: 9999,
                                    backgroundColor: isDark
                                        ? 'rgba(15, 23, 42, 0.92)'
                                        : 'rgba(255, 255, 255, 0.95)',
                                    borderWidth: 1,
                                    borderColor: colors.primary + '40',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                },
                                shadows.floating,
                            ]}
                        >
                            <View
                                style={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: 4,
                                    backgroundColor: colors.primary,
                                }}
                            />
                            <Text
                                style={{
                                    fontSize: 11,
                                    fontWeight: '800',
                                    color: colors.primary,
                                    letterSpacing: 0.5,
                                }}
                            >
                                {language === 'vi' ? 'Goong Maps • Radar quét thợ' : 'Goong Maps • Radar Scanning'}
                            </Text>
                        </View>
                    </View>
                )}

                {/* 3. NÚT ĐỊNH VỊ LẠI (FLOATING RECENTER BUTTON) */}
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleRecenter()}
                    style={[
                        styles.recenterButton,
                        {
                            bottom: screenState === 'idle'
                                ? (insets.bottom > 0 ? insets.bottom : 10) + 265
                                : 230,
                            backgroundColor: isDark
                                ? 'rgba(15, 23, 42, 0.94)'
                                : 'rgba(255, 255, 255, 0.96)',
                            borderColor: colors.border,
                        },
                        shadows.floating,
                    ]}
                >
                    <Crosshair size={22} color={colors.primary} />
                </TouchableOpacity>

                {/* 4. KHỐI NỔI PHÍA DƯỚI (BOTTOM FLOATING STACK) */}
                {screenState === 'idle' ? (
                    /* 4.1. Card Trạng Thái Trống & Điều Hướng Nhanh (Bottom Floating Card - Idle State) */
                    <View
                        style={[
                            styles.bottomCardContainer,
                            {
                                bottom: (insets.bottom > 0 ? insets.bottom : 10) + 65,
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.cardContent,
                                {
                                    backgroundColor: isDark
                                        ? 'rgba(15, 23, 42, 0.95)'
                                        : 'rgba(255, 255, 255, 0.96)',
                                    borderColor: colors.border,
                                },
                                shadows.floating,
                            ]}
                        >
                            {/* Empty State Header */}
                            <View style={{ alignItems: 'center', marginBottom: 12 }}>
                                <View
                                    style={{
                                        width: 44,
                                        height: 44,
                                        borderRadius: 22,
                                        backgroundColor: colors.primaryContainer + '25',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        marginBottom: 8,
                                    }}
                                >
                                    <Radar size={22} color={colors.primary} />
                                </View>
                                <Text
                                    style={{
                                        fontSize: 15,
                                        fontWeight: '800',
                                        color: colors.text,
                                        textAlign: 'center',
                                    }}
                                >
                                    {language === 'vi'
                                        ? 'Chưa có yêu cầu tìm thợ nào đang chạy'
                                        : 'No active worker requests'}
                                </Text>
                                <Text
                                    style={{
                                        fontSize: 12,
                                        color: colors.textSecondary,
                                        marginTop: 3,
                                        textAlign: 'center',
                                        lineHeight: 16,
                                        paddingHorizontal: 8,
                                    }}
                                >
                                    {language === 'vi'
                                        ? 'Chọn dịch vụ và mô tả công việc để hệ thống quét tìm thợ gần vị trí của bạn.'
                                        : 'Choose a service to start scanning for verified workers near your location.'}
                                </Text>
                            </View>

                            {/* Gợi ý dịch vụ nhanh (Quick Service Chips) */}
                            <View style={{ marginBottom: 14 }}>
                                <Text
                                    style={{
                                        fontSize: 11,
                                        fontWeight: '700',
                                        color: colors.textSecondary,
                                        marginBottom: 8,
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    {language === 'vi' ? 'Gợi ý dịch vụ nhanh:' : 'Quick services:'}
                                </Text>
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={{ gap: 8, paddingBottom: 2 }}
                                >
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => handleNavigateToService('/(requester)/categories/ve-sinh-don-dep')}
                                        style={[styles.serviceChip, { backgroundColor: colors.surfaceContainer, borderColor: colors.border }]}
                                    >
                                        <Sparkles size={14} color="#06b6d4" />
                                        <Text style={[styles.serviceChipText, { color: colors.text }]}>Dọn dẹp</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => handleNavigateToService('/(requester)/categories/sua-chua')}
                                        style={[styles.serviceChip, { backgroundColor: colors.surfaceContainer, borderColor: colors.border }]}
                                    >
                                        <Wrench size={14} color="#f59e0b" />
                                        <Text style={[styles.serviceChipText, { color: colors.text }]}>Sửa chữa</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => handleNavigateToService('/(requester)/categories/viec-nang')}
                                        style={[styles.serviceChip, { backgroundColor: colors.surfaceContainer, borderColor: colors.border }]}
                                    >
                                        <Package size={14} color="#8b5cf6" />
                                        <Text style={[styles.serviceChipText, { color: colors.text }]}>Bốc vác</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => handleNavigateToService('/(requester)/categories/van-chuyen')}
                                        style={[styles.serviceChip, { backgroundColor: colors.surfaceContainer, borderColor: colors.border }]}
                                    >
                                        <Truck size={14} color="#10b981" />
                                        <Text style={[styles.serviceChipText, { color: colors.text }]}>Vận chuyển</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => handleNavigateToService('/(requester)/categories/phuc-vu')}
                                        style={[styles.serviceChip, { backgroundColor: colors.surfaceContainer, borderColor: colors.border }]}
                                    >
                                        <Zap size={14} color="#f97316" />
                                        <Text style={[styles.serviceChipText, { color: colors.text }]}>Phục vụ</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => handleNavigateToService('/(requester)/categories/cham-soc')}
                                        style={[styles.serviceChip, { backgroundColor: colors.surfaceContainer, borderColor: colors.border }]}
                                    >
                                        <HeartHandshake size={14} color="#e11d48" />
                                        <Text style={[styles.serviceChipText, { color: colors.text }]}>Chăm sóc</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => handleNavigateToService('/(requester)/categories/chuyen-mon')}
                                        style={[styles.serviceChip, { backgroundColor: colors.surfaceContainer, borderColor: colors.border }]}
                                    >
                                        <Briefcase size={14} color="#2563eb" />
                                        <Text style={[styles.serviceChipText, { color: colors.text }]}>Chuyên môn</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => handleNavigateToService('/(requester)/categories/khac')}
                                        style={[styles.serviceChip, { backgroundColor: colors.surfaceContainer, borderColor: colors.border }]}
                                    >
                                        <Layers size={14} color="#ec4899" />
                                        <Text style={[styles.serviceChipText, { color: colors.text }]}>Khác</Text>
                                    </TouchableOpacity>
                                </ScrollView>
                            </View>

                            {/* Nút hành động chính (Primary CTA) */}
                            <TouchableOpacity
                                activeOpacity={0.88}
                                onPress={() => router.replace('/(requester)')}
                                style={[
                                    styles.primaryButton,
                                    { backgroundColor: colors.primary },
                                    shadows.card,
                                ]}
                            >
                                <Compass size={18} color="#ffffff" />
                                <Text style={styles.primaryButtonText}>
                                    {language === 'vi' ? 'Đặt dịch vụ ngay' : 'Book a Service Now'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ) : (
                    /* 4.2. Khối Thông Tin Trạng Thái & Cụm Nút Hành Động (Scanning State) */
                    <View
                        style={[
                            styles.bottomCardContainer,
                            {
                                bottom: (insets.bottom > 0 ? insets.bottom : 12) + 12,
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.cardContent,
                                {
                                    backgroundColor: isDark
                                        ? 'rgba(15, 23, 42, 0.95)'
                                        : 'rgba(255, 255, 255, 0.96)',
                                    borderColor: colors.border,
                                    paddingTop: 16,
                                },
                                shadows.floating,
                            ]}
                        >
                            {/* Thanh tiến trình thời gian quét (Top Progress Bar) */}
                            <View style={styles.progressBarBackground}>
                                <View
                                    style={[
                                        styles.progressBarFill,
                                        {
                                            width: `${progressPercent}%`,
                                            backgroundColor: colors.primary,
                                        },
                                    ]}
                                />
                            </View>

                            {/* Tiêu đề chính */}
                            <Text
                                style={{
                                    fontSize: 16,
                                    fontWeight: '800',
                                    color: colors.text,
                                    textAlign: 'center',
                                    marginTop: 4,
                                }}
                            >
                                {language === 'vi'
                                    ? 'Đang quét tìm thợ gần bạn nhất...'
                                    : 'Scanning for nearest workers...'}
                            </Text>

                            {/* Dòng mô tả địa điểm & phạm vi */}
                            <Text
                                numberOfLines={1}
                                style={{
                                    fontSize: 12,
                                    color: colors.textSecondary,
                                    marginTop: 4,
                                    textAlign: 'center',
                                }}
                            >
                                {currentAddress.split(',')[0]} • {language === 'vi' ? `Bán kính quét ${currentRadius}km` : `${currentRadius}km radius`}
                            </Text>

                            {/* Chỉ số tiến độ & Thời gian */}
                            <View
                                style={{
                                    flexDirection: 'row',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    marginVertical: 12,
                                    paddingHorizontal: 8,
                                    paddingVertical: 10,
                                    borderRadius: 14,
                                    backgroundColor: colors.surfaceContainer,
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#10b981' }} />
                                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                                        {language === 'vi'
                                            ? `Đã nhận: ${acceptedWorkers} / ${targetWorkers} thợ`
                                            : `Accepted: ${acceptedWorkers} / ${targetWorkers}`}
                                    </Text>
                                </View>

                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                    <Clock size={14} color={colors.primary} />
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>
                                        {language === 'vi' ? `Còn lại: ${formatTime(remainingSeconds)}` : `Left: ${formatTime(remainingSeconds)}`}
                                    </Text>
                                </View>
                            </View>

                            {/* CỤM NÚT THAO TÁC (CTA STACK) */}
                            <View style={{ gap: 10 }}>
                                {/* Nút Hủy tìm kiếm (Destructive Button) */}
                                <TouchableOpacity
                                    activeOpacity={canCancel ? 0.85 : 1}
                                    onPress={handleCancelSearch}
                                    style={[
                                        styles.cancelButton,
                                        canCancel
                                            ? {
                                                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : colors.surface,
                                                borderColor: colors.error,
                                            }
                                            : {
                                                backgroundColor: colors.surfaceContainer,
                                                borderColor: colors.border,
                                            },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.cancelButtonText,
                                            {
                                                color: canCancel ? colors.error : colors.textSecondary,
                                                fontWeight: canCancel ? '800' : '600',
                                            },
                                        ]}
                                    >
                                        {canCancel
                                            ? (language === 'vi' ? 'HỦY TÌM KIẾM' : 'CANCEL SEARCH')
                                            : (language === 'vi' ? `Có thể hủy sau ${cancelCooldown}s...` : `Cancel in ${cancelCooldown}s...`)}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                )}

                {/* 5. THANH ĐIỀU HƯỚNG ĐÁY (GLASS BOTTOM BAR) */}
                {/* Chỉ hiển thị ở trạng thái Idle để tránh đè giao diện khi đang quét */}
                {screenState === 'idle' && <GlassBottomBar />}

                {/* 6. MODAL ĐỔI ĐỊA ĐIỂM (Ở TRẠNG THÁI IDLE) */}
                <Modal
                    visible={showAddressModal}
                    animationType="slide"
                    transparent={true}
                    onRequestClose={() => setShowAddressModal(false)}
                >
                    <View style={styles.modalBackdrop}>
                        <View
                            style={[
                                styles.addressModalSheet,
                                {
                                    backgroundColor: colors.surface,
                                    paddingBottom: insets.bottom > 0 ? insets.bottom + 12 : 24,
                                },
                            ]}
                        >
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, { color: colors.text }]}>
                                    {language === 'vi' ? 'Chọn vị trí hẹn thợ' : 'Select Location'}
                                </Text>
                                <TouchableOpacity
                                    onPress={() => setShowAddressModal(false)}
                                    style={[styles.closeIconBtn, { backgroundColor: colors.surfaceContainer }]}
                                >
                                    <X size={18} color={colors.text} />
                                </TouchableOpacity>
                            </View>

                            {/* Nút tự động định vị vị trí hiện tại nếu không muốn nhập địa chỉ */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => handleAutoLocateCurrent(false)}
                                disabled={isLocatingGPS}
                                style={[
                                    styles.autoGpsButton,
                                    {
                                        backgroundColor: isDark ? 'rgba(37, 99, 235, 0.16)' : 'rgba(37, 99, 235, 0.08)',
                                        borderColor: colors.primary + '50',
                                    },
                                ]}
                            >
                                <View style={[styles.autoGpsIconBadge, { backgroundColor: colors.primary }]}>
                                    {isLocatingGPS ? (
                                        <ActivityIndicator size="small" color="#ffffff" />
                                    ) : (
                                        <Navigation size={18} color="#ffffff" />
                                    )}
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.autoGpsTitle, { color: colors.primary }]}>
                                        {language === 'vi' ? 'Định vị vị trí hiện tại của tôi (GPS)' : 'Auto-detect Current GPS Location'}
                                    </Text>
                                    <Text style={[styles.autoGpsSubtitle, { color: colors.textSecondary }]}>
                                        {isLocatingGPS
                                            ? (language === 'vi' ? 'Đang xác định tọa độ GPS chính xác...' : 'Acquiring GPS coordinates...')
                                            : (language === 'vi' ? 'Tự động lấy vị trí hiện tại, không cần nhập tay' : 'Use exact GPS location without typing')}
                                    </Text>
                                </View>
                                <ChevronRight size={18} color={colors.primary} />
                            </TouchableOpacity>

                            {/* Dòng phân cách "hoặc tìm kiếm" */}
                            <View style={styles.dividerRow}>
                                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                                <Text style={[styles.dividerText, { color: colors.textSecondary }]}>
                                    {language === 'vi' ? 'hoặc tìm kiếm địa chỉ khác' : 'or search custom address'}
                                </Text>
                                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                            </View>

                            {/* Ô tìm kiếm địa chỉ */}
                            <View
                                style={[
                                    styles.searchBarContainer,
                                    { backgroundColor: colors.surfaceContainer, borderColor: colors.border },
                                ]}
                            >
                                <Search size={18} color={colors.textSecondary} />
                                <TextInput
                                    style={[styles.searchInput, { color: colors.text }]}
                                    placeholder={language === 'vi' ? 'Nhập tên đường, toà nhà, khu vực...' : 'Search address...'}
                                    placeholderTextColor={colors.textSecondary}
                                    value={searchQuery}
                                    onChangeText={handleSearchAddress}
                                    autoCorrect={false}
                                />
                                {isSearching && <ActivityIndicator size="small" color={colors.primary} />}
                            </View>

                            {/* Danh sách kết quả tìm kiếm Goong */}
                            {predictions.length > 0 ? (
                                <ScrollView style={{ maxHeight: 240, marginTop: 10 }}>
                                    {predictions.map((p) => (
                                        <TouchableOpacity
                                            key={p.placeId}
                                            activeOpacity={0.7}
                                            onPress={() => handleSelectPlace(p)}
                                            style={[styles.predictionItem, { borderBottomColor: colors.border }]}
                                        >
                                            <MapPin size={18} color={colors.primary} style={{ marginTop: 2 }} />
                                            <View style={{ flex: 1 }}>
                                                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                                                    {p.mainText}
                                                </Text>
                                                {p.secondaryText ? (
                                                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                                                        {p.secondaryText}
                                                    </Text>
                                                ) : null}
                                            </View>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            ) : (
                                /* Gợi ý các quận phổ biến tại TP.HCM */
                                <View style={{ marginTop: 16 }}>
                                    <Text
                                        style={{
                                            fontSize: 12,
                                            fontWeight: '700',
                                            color: colors.textSecondary,
                                            marginBottom: 10,
                                            textTransform: 'uppercase',
                                        }}
                                    >
                                        {language === 'vi' ? 'Khu vực phổ biến:' : 'Popular areas:'}
                                    </Text>
                                    <View style={{ gap: 8 }}>
                                        {POPULAR_LOCATIONS.map((loc) => {
                                            const isSelected = currentAddress.includes(loc.name.split(',')[0]);
                                            return (
                                                <TouchableOpacity
                                                    key={loc.name}
                                                    activeOpacity={0.75}
                                                    onPress={() => handleSelectPopularLocation(loc)}
                                                    style={[
                                                        styles.popularLocationItem,
                                                        {
                                                            backgroundColor: isSelected
                                                                ? colors.primaryContainer + '20'
                                                                : colors.surfaceContainer,
                                                            borderColor: isSelected ? colors.primary : colors.border,
                                                        },
                                                    ]}
                                                >
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                                        <MapPin
                                                            size={16}
                                                            color={isSelected ? colors.primary : colors.textSecondary}
                                                        />
                                                        <Text
                                                            style={{
                                                                fontSize: 13,
                                                                fontWeight: isSelected ? '800' : '600',
                                                                color: isSelected ? colors.primary : colors.text,
                                                            }}
                                                        >
                                                            {loc.name}
                                                        </Text>
                                                    </View>
                                                    {isSelected && <Check size={16} color={colors.primary} />}
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>
                            )}
                        </View>
                    </View>
                </Modal>

                {/* 7. MODAL THÔNG BÁO HẾT THỜI GIAN (TIMEOUT MODAL / AUTO-CANCEL) */}
                <Modal
                    visible={showTimeoutModal}
                    animationType="fade"
                    transparent={true}
                    onRequestClose={handleBackToIdle}
                >
                    <View style={styles.modalBackdrop}>
                        <View
                            style={[
                                styles.timeoutModalSheet,
                                {
                                    backgroundColor: colors.surface,
                                    paddingBottom: insets.bottom > 0 ? insets.bottom + 16 : 24,
                                },
                                shadows.floating,
                            ]}
                        >
                            {/* Icon cảnh báo */}
                            <View
                                style={{
                                    width: 56,
                                    height: 56,
                                    borderRadius: 28,
                                    backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    alignSelf: 'center',
                                    marginBottom: 14,
                                }}
                            >
                                <AlertCircle size={32} color={colors.error} />
                            </View>

                            {/* Tiêu đề & Nội dung mô tả chuẩn QuetTimThoUpdate.md */}
                            <Text
                                style={{
                                    fontSize: 17,
                                    fontWeight: '800',
                                    color: colors.text,
                                    textAlign: 'center',
                                }}
                            >
                                {language === 'vi'
                                    ? 'Chưa tìm thấy thợ phù hợp trong khu vực'
                                    : 'No suitable workers found nearby'}
                            </Text>

                            <Text
                                style={{
                                    fontSize: 13,
                                    color: colors.textSecondary,
                                    textAlign: 'center',
                                    marginTop: 8,
                                    lineHeight: 18,
                                    paddingHorizontal: 8,
                                }}
                            >
                                {language === 'vi'
                                    ? 'Hệ thống đã hết thời gian tìm kiếm tối đa (3 phút) và tự động hủy yêu cầu. (Nếu đã thanh toán trước, số tiền tạm giữ đã được hoàn lại đầy đủ).'
                                    : 'Maximum search time (3 minutes) reached and request auto-cancelled. Any pre-authorized funds have been released in full.'}
                            </Text>

                            {/* 2 nút hành động */}
                            <View style={{ marginTop: 20, gap: 10 }}>
                                {/* Nút chính: Tìm lại ngay */}
                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    onPress={handleRestartScan}
                                    style={[
                                        styles.primaryButton,
                                        { backgroundColor: colors.primary },
                                        shadows.card,
                                    ]}
                                >
                                    <Radar size={18} color="#ffffff" />
                                    <Text style={styles.primaryButtonText}>
                                        {language === 'vi' ? 'Tìm lại ngay' : 'Search Again Now'}
                                    </Text>
                                </TouchableOpacity>

                                {/* Nút phụ: Quay lại chỉnh sửa đơn */}
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => {
                                        setShowTimeoutModal(false);
                                        if (router.canGoBack()) {
                                            router.back();
                                        } else {
                                            handleBackToIdle();
                                        }
                                    }}
                                    style={[
                                        styles.secondaryOutlineButton,
                                        { borderColor: colors.border },
                                    ]}
                                >
                                    <Text style={[styles.secondaryOutlineButtonText, { color: colors.text }]}>
                                        {language === 'vi' ? 'Quay lại chỉnh sửa đơn' : 'Edit Booking Details'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    recenterButton: {
        position: 'absolute',
        right: 16,
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        zIndex: 40,
    },
    bottomCardContainer: {
        position: 'absolute',
        left: 16,
        right: 16,
        zIndex: 40,
    },
    cardContent: {
        borderRadius: 24,
        borderWidth: 1,
        padding: 16,
        overflow: 'hidden',
    },
    progressBarBackground: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 3,
        backgroundColor: 'rgba(0,0,0,0.06)',
    },
    progressBarFill: {
        height: '100%',
    },
    serviceChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 12,
        borderWidth: 1,
    },
    serviceChipText: {
        fontSize: 12,
        fontWeight: '700',
    },
    primaryButton: {
        width: '100%',
        paddingVertical: 14,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    primaryButtonText: {
        color: '#ffffff',
        fontSize: 14,
        fontWeight: '800',
    },
    cancelButton: {
        width: '100%',
        paddingVertical: 13,
        borderRadius: 16,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelButtonText: {
        fontSize: 14,
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        justifyContent: 'flex-end',
    },
    addressModalSheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 20,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
    },
    modalTitle: {
        fontSize: 16,
        fontWeight: '800',
    },
    closeIconBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    autoGpsButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderRadius: 16,
        borderWidth: 1.5,
        gap: 12,
        marginBottom: 12,
    },
    autoGpsIconBadge: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    autoGpsTitle: {
        fontSize: 14,
        fontWeight: '800',
    },
    autoGpsSubtitle: {
        fontSize: 11,
        marginTop: 2,
    },
    dividerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 12,
    },
    dividerLine: {
        flex: 1,
        height: 1,
    },
    dividerText: {
        fontSize: 11,
        fontWeight: '600',
        textTransform: 'uppercase',
    },
    searchBarContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 14,
        borderWidth: 1,
        gap: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
        paddingVertical: 0,
    },
    predictionItem: {
        flexDirection: 'row',
        gap: 10,
        paddingVertical: 12,
        borderBottomWidth: 1,
    },
    popularLocationItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1,
    },
    timeoutModalSheet: {
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        padding: 22,
    },
    secondaryOutlineButton: {
        width: '100%',
        paddingVertical: 13,
        borderRadius: 16,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    secondaryOutlineButtonText: {
        fontSize: 14,
        fontWeight: '700',
    },
});
