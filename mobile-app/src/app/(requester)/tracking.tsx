import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Alert,
    Linking,
    Modal,
    TextInput,
    Animated,
    StyleSheet,
    ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { WebView } from 'react-native-webview';
import {
    ArrowLeft,
    MessageSquare,
    Phone,
    MapPin,
    Flag,
    Star,
    Navigation,
    CheckCircle2,
    Clock,
    Wrench,
    Info,
    X,
    ChevronUp,
    ChevronDown,
    FileText,
    ShieldCheck,
    AlertTriangle,
    Check,
    RotateCcw,
    Crosshair,
    Zap,
    Briefcase,
    Calendar,
    CreditCard,
    ClipboardList,
} from 'lucide-react-native';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { GOONG_MAPTILES_KEY } from '../../services/goongService';
import GlassBottomBar from '../../components/GlassBottomBar';
import { useJobTrackingStore, TrackingWorker } from '../../store/useJobTrackingStore';
import { SocketClient } from '../../services/socketClient';
import { JobFlashAPI } from '../../services/apiClient';

export default function RequesterTrackingScreen() {
    const router = useRouter();
    const localParams = useLocalSearchParams<{
        totalPrice?: string;
        paymentMethod?: string;
        category?: string;
        address?: string;
    }>();
    const insets = useSafeAreaInsets();
    const { colors, gradients, shadows, isDark } = useAppTheme();
    const { t, language } = useI18n();

    // Store quản lý đơn hàng
    const activeJob = useJobTrackingStore((state) => state.activeJob);
    const completedJobs = useJobTrackingStore((state) => state.completedJobs);
    const setStep = useJobTrackingStore((state) => state.setStep);
    const completeJob = useJobTrackingStore((state) => state.completeJob);
    const cancelJob = useJobTrackingStore((state) => state.cancelJob);
    const resetToDemoActiveJob = useJobTrackingStore((state) => state.resetToDemoActiveJob);

    const updateWorkerStatus = useJobTrackingStore((state) => state.updateWorkerStatus);
    const updateWorkerLocation = useJobTrackingStore((state) => state.updateWorkerLocation);
    const setPickupImageUrl = useJobTrackingStore((state) => state.setPickupImageUrl);
    const setProofImageUrl = useJobTrackingStore((state) => state.setProofImageUrl);

    // Kết nối Socket.io: Theo dõi vị trí GPS thợ Live, trạng thái công việc & nghiệm thu
    useEffect(() => {
        if (!activeJob?.id || activeJob.id.startsWith('#JF-')) return;

        SocketClient.emit('job:join_room', { jobId: activeJob.id });

        const unsubscribers: Array<() => void> = [];

        for (const w of activeJob.workers || []) {
            const offLoc = SocketClient.on(`worker_location_${w.id}`, (data: any) => {
                if (data?.lat && data?.lng) {
                    updateWorkerLocation(w.id, data.lat, data.lng);
                    webViewRef.current?.injectJavaScript(`
                        if (window.updateWorkerMarker) {
                            window.updateWorkerMarker('${w.id}', ${data.lat}, ${data.lng});
                        }
                        true;
                    `);
                }
            });
            unsubscribers.push(offLoc);
        }

        const offStatus = SocketClient.on('job:status_updated', (payload: any) => {
            if (payload?.jobId !== activeJob.id) return;
            const isTransportJob = activeJob.category === 'van-chuyen';
            if (payload.pickupImageUrl) {
                setPickupImageUrl(payload.pickupImageUrl);
            }
            if (payload.status === 'ARRIVED') {
                setStep(2);
                updateWorkerStatus(
                    payload.workerId,
                    'arrived',
                    isTransportJob ? 'Đã đến Điểm A (Lấy hàng)' : 'Đã có mặt tại điểm hẹn'
                );
            } else if (payload.status === 'IN_PROGRESS') {
                setStep(3);
                updateWorkerStatus(
                    payload.workerId,
                    'working',
                    isTransportJob ? 'Đã nhận hàng & đang giao tới Điểm B' : 'Đang thực hiện công việc'
                );
            }
        });
        unsubscribers.push(offStatus);

        const offCompleted = SocketClient.on('job:completed', (payload: any) => {
            if (payload?.jobId !== activeJob.id) return;
            setStep(4);
            if (payload.proofImageUrl) {
                setProofImageUrl(payload.proofImageUrl, payload.workerId);
            }
            if (activeJob.category === 'van-chuyen') {
                completeJob(5, 0);
                Alert.alert(
                    language === 'vi' ? 'Giao hàng thành công!' : 'Delivery Completed!',
                    language === 'vi'
                        ? 'Tài xế đã giao hàng và chụp ảnh bàn giao tại Điểm B. Đơn vận chuyển đã tự động hoàn tất.'
                        : 'The driver has delivered and uploaded proof at Point B. Your order is now complete.',
                    [{ text: 'OK', onPress: () => router.replace('/(shared)/history') }]
                );
                return;
            }
            Alert.alert(
                language === 'vi' ? 'Thợ đã hoàn thành công việc!' : 'Work Completed!',
                language === 'vi'
                    ? 'Thợ đã gửi ảnh nghiệm thu hiện trường. Vui lòng kiểm tra và xác nhận thanh toán.'
                    : 'The worker has submitted the completion photo. Please review and confirm.',
                [{ text: language === 'vi' ? 'Xem & Nghiệm thu' : 'Review', onPress: () => setShowSettlementModal(true) }]
            );
        });
        unsubscribers.push(offCompleted);

        const offWorkerCancelled = SocketClient.on('job:worker_cancelled', (payload: any) => {
            if (payload?.jobId !== activeJob.id) return;
            Alert.alert(
                language === 'vi' ? 'Thợ đã hủy nhận đơn' : 'Worker Cancelled',
                language === 'vi'
                    ? `Lý do từ thợ: "${payload.reason}". Hệ thống sẽ tìm thợ khác gần bạn ngay.`
                    : `Reason: "${payload.reason}". Finding another worker nearby.`,
                [
                    {
                        text: 'OK',
                        onPress: () =>
                            router.replace({
                                pathname: '/(requester)/radar',
                                params: {
                                    existingJobId: activeJob.id,
                                    address: activeJob.address,
                                    lat: String(activeJob.lat),
                                    lng: String(activeJob.lng),
                                    workersCount: String(activeJob.workersCount),
                                    category: activeJob.category,
                                    isScanning: 'true',
                                    totalPrice: String(activeJob.totalPrice),
                                },
                            }),
                    },
                ]
            );
        });
        unsubscribers.push(offWorkerCancelled);

        return () => {
            unsubscribers.forEach((fn) => fn());
        };
    }, [activeJob?.id]);

    // Đồng bộ số tiền chính xác từ Form / Radar nếu được truyền qua params
    useEffect(() => {
        if (localParams.totalPrice) {
            const parsed = parseFloat(localParams.totalPrice);
            if (!isNaN(parsed) && parsed > 0) {
                useJobTrackingStore.setState((state) => {
                    if (state.activeJob && state.activeJob.totalPrice !== parsed) {
                        return { activeJob: { ...state.activeJob, totalPrice: parsed } };
                    }
                    return {};
                });
            }
        }
    }, [localParams.totalPrice]);

    // Quản lý trạng thái mở rộng/thu gọn của Bottom-Sheet (2 mức)
    const [isSheetExpanded, setIsSheetExpanded] = useState<boolean>(false);

    // Modal Xem chi tiết yêu cầu công việc
    const [showDetailsModal, setShowDetailsModal] = useState<boolean>(false);

    // Modal Nghiệm thu & Thanh toán cuối cùng
    const [showSettlementModal, setShowSettlementModal] = useState<boolean>(false);
    const [materialCostInput, setMaterialCostInput] = useState<string>('');

    // Modal Hủy công việc
    const [showCancelModal, setShowCancelModal] = useState<boolean>(false);
    const [cancelReason, setCancelReason] = useState<string>('Thay đổi kế hoạch đột xuất');

    // Modal Lịch sử công việc đã hoàn thành
    const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);

    const webViewRef = useRef<any>(null);

    // Tự động thu phóng vừa đủ các điểm trên bản đồ (Fit Bounds)
    const handleFitBounds = () => {
        if (webViewRef.current) {
            webViewRef.current.injectJavaScript(`
                if (window.fitBoundsToAll) {
                    window.fitBoundsToAll();
                }
                true;
            `);
        }
    };

    // Xử lý gọi điện cho thợ
    const handleCall = (worker: TrackingWorker) => {
        Alert.alert(
            language === 'vi' ? 'Liên hệ nhân sự' : 'Contact Worker',
            `${worker.name} • ${worker.phone}`,
            [
                {
                    text: language === 'vi' ? 'Gọi qua App JobFlash' : 'JobFlash Call',
                    onPress: () =>
                        router.push({
                            pathname: '/(shared)/call',
                            params: {
                                partnerId: worker.id,
                                jobId: activeJob?.id || '',
                                name: worker.name,
                                role: 'Đối Tác Thợ',
                                phone: worker.phone,
                            },
                        }),
                },
                {
                    text: language === 'vi' ? 'Gọi điện thoại trực tiếp' : 'Phone Call',
                    onPress: () => Linking.openURL(`tel:${worker.phone.replace(/\\s+/g, '')}`),
                },
                { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
            ]
        );
    };

    const unreadChat = useJobTrackingStore((state) => state.unreadChatCount);

    // Xử lý mở Chat 1-1 với đúng thợ được chọn
    const openChatWithWorker = (worker?: TrackingWorker) => {
        useJobTrackingStore.getState().clearUnreadChat();
        router.push({
            pathname: '/(shared)/chat',
            params: {
                jobId: activeJob?.id || '',
                partnerId: worker?.id || '',
                partnerName: worker?.name || '',
                partnerPhone: worker?.phone || '',
                partnerAvatar: worker?.avatarUrl || '',
            },
        });
    };

    const handleOpenChat = (worker?: TrackingWorker) => {
        if (worker) {
            openChatWithWorker(worker);
            return;
        }
        const workers = activeJob?.workers || [];
        if (workers.length > 1) {
            Alert.alert(
                language === 'vi' ? 'Chọn người nhắn tin' : 'Choose worker to chat',
                language === 'vi'
                    ? 'Đơn hàng có nhiều thợ, bạn muốn nhắn tin riêng với ai?'
                    : 'Select which worker you want to message:',
                [
                    ...workers.map((w) => ({
                        text: w.name,
                        onPress: () => openChatWithWorker(w),
                    })),
                    { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' as const },
                ]
            );
            return;
        }
        openChatWithWorker(workers[0]);
    };

    // Xác nhận nghiệm thu & Thanh toán cuối cùng
    const handleConfirmSettlement = () => {
        const addedMaterial = parseInt(materialCostInput.replace(/[^0-9]/g, ''), 10) || 0;
        const jobIdForRating = activeJob?.id || '';
        const workersForRating = (activeJob?.workers || []).map((w) => ({
            id: w.id,
            name: w.name,
        }));
        completeJob(5, addedMaterial);
        setShowSettlementModal(false);

        // Chuyển sang màn hình đánh giá từng nhân sự 1-5 sao
        router.push({
            pathname: '/(requester)/rating',
            params: {
                jobId: jobIdForRating,
                workers: JSON.stringify(workersForRating),
            },
        });
    };

    // Xác nhận hủy công việc (Chặn hủy nếu thợ đã đến nơi hoặc đang làm)
    const handleConfirmCancel = async () => {
        if (activeJob && !activeJob.id.startsWith('#JF-')) {
            try {
                await JobFlashAPI.jobs.cancelJob(activeJob.id);
            } catch (err: any) {
                setShowCancelModal(false);
                Alert.alert(
                    language === 'vi' ? 'Không thể hủy đơn' : 'Cannot Cancel',
                    err?.message || (language === 'vi' ? 'Thợ đã đến nơi hoặc đang làm việc, không thể hủy đơn lúc này.' : 'Worker has already arrived.')
                );
                return;
            }
        }
        cancelJob(cancelReason);
        setShowCancelModal(false);
        Alert.alert(
            language === 'vi' ? 'Đã hủy công việc' : 'Job Cancelled',
            language === 'vi'
                ? 'Công việc đã được hủy thành công. Số tiền tạm giữ đã được bảo lưu hoàn trả 100% vào Ví JobFlash của bạn.'
                : 'Job cancelled successfully. Your hold amount has been refunded to JobFlash Wallet.'
        );
    };

    // HTML Bản đồ Goong Maps tương tác Live với 100% Markers
    const goongMapHtml = useMemo(() => {
        if (!activeJob) return '';

        const styleUrl = isDark
            ? `https://tiles.goong.io/assets/goong_map_dark.json?api_key=${GOONG_MAPTILES_KEY}`
            : `https://tiles.goong.io/assets/goong_map_web.json?api_key=${GOONG_MAPTILES_KEY}`;

        const destLat = activeJob.lat || 10.8031;
        const destLng = activeJob.lng || 106.6784;
        const workers = activeJob.workers || [];

        const destTitle = activeJob.address || 'Sảnh Diamond, White Palace';

        return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <script src="https://cdn.jsdelivr.net/npm/maplibre-gl@2.4.0/dist/maplibre-gl.js"></script>
    <link href="https://cdn.jsdelivr.net/npm/maplibre-gl@2.4.0/dist/maplibre-gl.css" rel="stylesheet" />
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
        body, html { width: 100%; height: 100%; overflow: hidden; background-color: ${isDark ? '#0f172a' : '#f8fafc'}; }
        #map { position: absolute; top: 0; bottom: 0; left: 0; right: 0; width: 100%; height: 100%; }

        /* Marker Điểm đến */
        .dest-marker {
            display: flex;
            flex-direction: column;
            align-items: center;
            cursor: pointer;
        }
        .dest-icon {
            width: 40px;
            height: 40px;
            border-radius: 20px;
            background: linear-gradient(135deg, #2563eb, #1d4ed8);
            border: 3px solid #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 14px rgba(37, 99, 235, 0.5);
            color: #ffffff;
            font-size: 18px;
        }
        .dest-label {
            margin-top: 4px;
            padding: 4px 10px;
            background: ${isDark ? '#1e293b' : '#ffffff'};
            color: ${isDark ? '#f8fafc' : '#0f172a'};
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 11px;
            font-weight: 700;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.2);
            border: 1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'};
            white-space: nowrap;
            max-width: 180px;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        /* Marker Thợ đang di chuyển (Xe SVG) */
        .worker-enroute-marker {
            display: flex;
            flex-direction: column;
            align-items: center;
        }
        .worker-vehicle-wrap {
            width: 42px;
            height: 42px;
            border-radius: 21px;
            background: #ffffff;
            border: 3px solid #e11d48;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 14px rgba(225, 29, 72, 0.45);
        }
        .worker-enroute-badge {
            margin-top: 3px;
            padding: 2px 7px;
            background: #e11d48;
            color: #ffffff;
            font-size: 10px;
            font-weight: 800;
            border-radius: 6px;
            box-shadow: 0 2px 6px rgba(0,0,0,0.15);
            white-space: nowrap;
        }

        /* Marker Thợ đã đến / Đang làm việc */
        .worker-arrived-marker {
            display: flex;
            flex-direction: column;
            align-items: center;
        }
        .worker-arrived-avatar {
            width: 38px;
            height: 38px;
            border-radius: 19px;
            background: #16a34a;
            border: 3px solid #ffffff;
            color: #ffffff;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 13px;
            font-weight: 800;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 12px rgba(22, 163, 74, 0.45);
        }
        .worker-working-avatar {
            background: #2563eb;
            box-shadow: 0 4px 12px rgba(37, 99, 235, 0.45);
        }
        .worker-arrived-badge {
            margin-top: 3px;
            padding: 2px 7px;
            background: #16a34a;
            color: #ffffff;
            font-size: 10px;
            font-weight: 800;
            border-radius: 6px;
            box-shadow: 0 2px 6px rgba(0,0,0,0.15);
            white-space: nowrap;
        }
        .worker-working-badge {
            background: #2563eb;
        }
    </style>
</head>
<body>
    <div id="map"></div>
    <script>
        const map = new maplibregl.Map({
            container: 'map',
            style: '${styleUrl}',
            center: [${destLng}, ${destLat}],
            zoom: 15.2,
            attributionControl: false
        });

        // Tọa độ điểm đến
        const destCoord = [${destLng}, ${destLat}];

        // Tạo điểm đến Marker
        const destEl = document.createElement('div');
        destEl.className = 'dest-marker';
        destEl.innerHTML = '<div class="dest-icon">🚩</div><div class="dest-label">${destTitle.replace(/'/g, "\\\\'")}</div>';
        new maplibregl.Marker({ element: destEl })
            .setLngLat(destCoord)
            .addTo(map);

        const allCoords = [destCoord];
        const workerMarkers = {};
        const vehicleSvg = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#e11d48" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>';

        // 100% Nhân sự hiển thị trên bản đồ bằng biểu tượng xe SVG (không vẽ đường thẳng)
        ${workers
            .map((w, idx) => {
                const isEnRoute = w.statusType === 'en_route';
                const isWorking = w.statusType === 'working';
                return `
            const wCoord_${idx} = [${w.lng}, ${w.lat}];
            allCoords.push(wCoord_${idx});

            const wEl_${idx} = document.createElement('div');
            ${
                isEnRoute
                    ? `
                wEl_${idx}.className = 'worker-enroute-marker';
                wEl_${idx}.innerHTML = '<div class="worker-vehicle-wrap">' + vehicleSvg + '</div><div class="worker-enroute-badge">${w.name}</div>';
            `
                    : `
                wEl_${idx}.className = 'worker-arrived-marker';
                wEl_${idx}.innerHTML = '<div class="worker-arrived-avatar ${isWorking ? 'worker-working-avatar' : ''}">${w.initials}</div><div class="worker-arrived-badge ${isWorking ? 'worker-working-badge' : ''}">${w.distanceText || 'Tại điểm'}</div>';
            `
            }
            workerMarkers['${w.id}'] = new maplibregl.Marker({ element: wEl_${idx} })
                .setLngLat(wCoord_${idx})
                .addTo(map);
        `;
            })
            .join('\n')}

        window.updateWorkerMarker = function(workerId, lat, lng) {
            if (workerMarkers[workerId]) {
                workerMarkers[workerId].setLngLat([lng, lat]);
            }
        };

        // Hàm thu phóng tự động bao quát tất cả các điểm
        window.fitBoundsToAll = function() {
            if (allCoords.length === 0) return;
            let minLng = allCoords[0][0], maxLng = allCoords[0][0];
            let minLat = allCoords[0][1], maxLat = allCoords[0][1];

            allCoords.forEach(c => {
                if (c[0] < minLng) minLng = c[0];
                if (c[0] > maxLng) maxLng = c[0];
                if (c[1] < minLat) minLat = c[1];
                if (c[1] > maxLat) maxLat = c[1];
            });

            map.fitBounds([[minLng, minLat], [maxLng, maxLat]], {
                padding: { top: 120, bottom: 260, left: 50, right: 50 },
                maxZoom: 16.5,
                duration: 900
            });
        };

        // Chạy lần đầu sau khi bản đồ tải xong
        map.on('load', () => {
            setTimeout(window.fitBoundsToAll, 400);
        });
    </script>
</body>
</html>`;
    }, [activeJob, isDark]);

    // TÍNH TOÁN BƯỚC VÀ TRẠNG THÁI NGHIỆM THU
    const currentStep = activeJob ? activeJob.currentStep : 1;
    // Điều kiện sẵn sàng nghiệm thu: Bước 3 ("Đang làm") hoặc tất cả nhân sự đã có mặt tại điểm
    const canApprove =
        activeJob &&
        (activeJob.currentStep >= 3 ||
            activeJob.workers.every((w) => w.statusType === 'arrived' || w.statusType === 'working'));

    const enRouteCount = activeJob
        ? activeJob.workers.filter((w) => w.statusType === 'en_route').length
        : 0;
    const arrivedCount = activeJob
        ? activeJob.workers.filter((w) => w.statusType !== 'en_route').length
        : 0;

    // ==========================================
    // 1. GIAO DIỆN KHI CHƯA CÓ VIỆC (IDLE / EMPTY STATE)
    // ==========================================
    if (!activeJob) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
                <View style={{ flex: 1, justifyContent: 'space-between' }}>
                    {/* Header Idle State */}
                    <View
                        style={{
                            paddingHorizontal: 20,
                            paddingVertical: 16,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            borderBottomWidth: 1,
                            borderColor: colors.border,
                            backgroundColor: colors.surface,
                        }}
                    >
                        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                            {language === 'vi' ? 'Tiến độ công việc' : 'Job Progress'}
                        </Text>
                        <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => setShowHistoryModal(true)}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>
                                {language === 'vi' ? 'Lịch sử đơn' : 'History'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* Khối Empty State trung tâm */}
                    <ScrollView
                        contentContainerStyle={{
                            flexGrow: 1,
                            alignItems: 'center',
                            justifyContent: 'center',
                            paddingHorizontal: 28,
                            paddingBottom: 40,
                        }}
                    >
                        <View
                            style={[
                                {
                                    width: 100,
                                    height: 100,
                                    borderRadius: 50,
                                    backgroundColor: colors.primaryContainer + '20',
                                    borderWidth: 1.5,
                                    borderColor: colors.primary + '30',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: 20,
                                },
                                shadows.card,
                            ]}
                        >
                            <ClipboardList size={48} color={colors.primary} />
                        </View>

                        <Text
                            style={{
                                fontSize: 18,
                                fontWeight: '800',
                                color: colors.text,
                                textAlign: 'center',
                                marginBottom: 8,
                            }}
                        >
                            {language === 'vi'
                                ? 'Hiện chưa có công việc nào đang diễn ra'
                                : 'No Active Job In Progress'}
                        </Text>

                        <Text
                            style={{
                                fontSize: 13,
                                color: colors.textSecondary,
                                textAlign: 'center',
                                lineHeight: 20,
                                marginBottom: 28,
                            }}
                        >
                            {language === 'vi'
                                ? 'Các công việc bạn đã đặt và đội ngũ thợ đang thực hiện sẽ hiển thị trực tiếp tại đây để bạn dễ dàng theo dõi.'
                                : 'Your active service orders and live worker progress will appear here for easy monitoring.'}
                        </Text>

                        {/* Cụm nút điều hướng */}
                        <View style={{ width: '100%', gap: 12 }}>
                            {/* Nút chính: Đặt dịch vụ ngay */}
                            <TouchableOpacity
                                activeOpacity={0.88}
                                onPress={() => router.replace('/(requester)')}
                                style={[
                                    {
                                        width: '100%',
                                        borderRadius: 16,
                                        overflow: 'hidden',
                                    },
                                    shadows.electricGlow,
                                ]}
                            >
                                <LinearGradient
                                    colors={gradients.electric}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={{
                                        paddingVertical: 14,
                                        alignItems: 'center',
                                        flexDirection: 'row',
                                        justifyContent: 'center',
                                        gap: 8,
                                    }}
                                >
                                    <Zap size={18} color="#ffffff" fill="#ffffff" />
                                    <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800' }}>
                                        {language === 'vi' ? 'Đặt dịch vụ ngay' : 'Book a Service Now'}
                                    </Text>
                                </LinearGradient>
                            </TouchableOpacity>

                            {/* Nút phụ: Xem lịch sử công việc đã hoàn thành */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setShowHistoryModal(true)}
                                style={{
                                    width: '100%',
                                    paddingVertical: 13,
                                    borderRadius: 16,
                                    backgroundColor: colors.surface,
                                    borderWidth: 1.2,
                                    borderColor: colors.border,
                                    alignItems: 'center',
                                }}
                            >
                                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                                    {language === 'vi'
                                        ? 'Xem lịch sử công việc đã hoàn thành'
                                        : 'View Completed Job History'}
                                </Text>
                            </TouchableOpacity>

                            {/* Nút kiểm thử: Kích hoạt đơn demo (#JF-2048) */}
                            <TouchableOpacity
                                activeOpacity={0.75}
                                onPress={resetToDemoActiveJob}
                                style={{
                                    marginTop: 8,
                                    paddingVertical: 8,
                                    alignItems: 'center',
                                }}
                            >
                                <Text
                                    style={{
                                        fontSize: 12,
                                        fontWeight: '700',
                                        color: colors.primary,
                                        textDecorationLine: 'underline',
                                    }}
                                >
                                    {language === 'vi'
                                        ? '⚡ Kích hoạt đơn đang chạy demo (#JF-2048)'
                                        : '⚡ Activate Demo Active Job (#JF-2048)'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>

                    {/* Modal Lịch sử công việc */}
                    {renderHistoryModal()}

                    <GlassBottomBar />
                </View>
            </SafeAreaView>
        );
    }

    // ==========================================
    // 2. GIAO DIỆN CÓ CÔNG VIỆC ĐANG DIỄN RA (ACTIVE JOB STATE)
    // ==========================================
    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
            <View style={{ flex: 1 }}>
                {/* =======================================================
                    LỚP 2: BẢN ĐỒ THEO DÕI TRỰC TIẾP (GOONG MAPS LIVE)
                ======================================================= */}
                <View style={StyleSheet.absoluteFill}>
                    <WebView
                        ref={webViewRef}
                        source={{ html: goongMapHtml }}
                        style={{ flex: 1 }}
                        javaScriptEnabled
                        domStorageEnabled
                        scrollEnabled={false}
                    />

                    {/* Huy hiệu GOONG MAPS LIVE */}
                    <View
                        style={{
                            position: 'absolute',
                            top: 130,
                            left: 16,
                            flexDirection: 'row',
                            alignItems: 'center',
                            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.92)',
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: colors.border,
                            zIndex: 10,
                        }}
                    >
                        <Navigation size={12} color="#38bdf8" style={{ marginRight: 5 }} />
                        <Text style={{ fontSize: 10, fontWeight: '800', color: colors.primary, letterSpacing: 0.6 }}>
                            GOONG MAPS LIVE
                        </Text>
                    </View>

                    {/* NÚT THU PHÓNG VỪA ĐỦ (FIT BOUNDS BUTTON) */}
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={handleFitBounds}
                        style={[
                            {
                                position: 'absolute',
                                right: 16,
                                bottom: isSheetExpanded ? 460 : 330,
                                width: 44,
                                height: 44,
                                borderRadius: 22,
                                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.96)',
                                borderWidth: 1,
                                borderColor: colors.border,
                                alignItems: 'center',
                                justifyContent: 'center',
                                zIndex: 20,
                            },
                            shadows.floating,
                        ]}
                    >
                        <Crosshair size={22} color={colors.primary} />
                    </TouchableOpacity>
                </View>

                {/* =======================================================
                    LỚP 1: HEADER NỔI & THANH TIẾN TRÌNH 4 BƯỚC (TOP OVERLAY)
                ======================================================= */}
                <View
                    style={{
                        paddingHorizontal: 14,
                        paddingTop: 4,
                        zIndex: 30,
                        gap: 8,
                    }}
                >
                    {/* Thanh Header nổi */}
                    <View
                        style={[
                            {
                                paddingHorizontal: 12,
                                paddingVertical: 10,
                                borderRadius: 20,
                                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.96)',
                                borderWidth: 1,
                                borderColor: colors.border,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                            },
                            shadows.floating,
                        ]}
                    >
                        {/* Nút quay lại */}
                        <TouchableOpacity
                            onPress={() => {
                                if (router.canGoBack()) {
                                    router.back();
                                } else {
                                    router.replace('/(requester)');
                                }
                            }}
                            style={{
                                width: 38,
                                height: 38,
                                borderRadius: 19,
                                backgroundColor: colors.surfaceContainer,
                                borderWidth: 1,
                                borderColor: colors.border,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                            <ArrowLeft size={18} color={colors.text} />
                        </TouchableOpacity>

                        {/* Tiêu đề & Mã đơn */}
                        <View style={{ alignItems: 'center', flex: 1, paddingHorizontal: 8 }}>
                            <Text
                                numberOfLines={1}
                                style={{ fontSize: 14, fontWeight: '800', color: colors.text, textAlign: 'center' }}
                            >
                                {language === 'vi' ? 'Tiến độ thực hiện công việc' : 'Job Execution Progress'}
                            </Text>
                            <Text
                                style={{
                                    fontSize: 11,
                                    fontWeight: '700',
                                    color: '#16a34a',
                                    marginTop: 2,
                                }}
                            >
                                {(activeJob.id.startsWith('#') ? activeJob.id : `#JF-${activeJob.id.slice(0, 6).toUpperCase()}`)} • {language === 'vi' ? 'Đang diễn ra' : 'In Progress'} • {activeJob.workersCount} {language === 'vi' ? 'nhân sự' : 'workers'}
                            </Text>
                        </View>

                        {/* Cụm nút icon góc phải: Xem chi tiết & Chat nhóm */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            {/* Nút Xem chi tiết đơn */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setShowDetailsModal(true)}
                                style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: 19,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                                <FileText size={18} color={colors.primary} />
                            </TouchableOpacity>

                            {/* Nút Chat với thợ */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => handleOpenChat()}
                                style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: 19,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    position: 'relative',
                                }}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                                <MessageSquare size={18} color={colors.primary} />
                                {unreadChat > 0 && (
                                    <View
                                        style={{
                                            position: 'absolute',
                                            top: -2,
                                            right: -2,
                                            minWidth: 16,
                                            height: 16,
                                            borderRadius: 8,
                                            backgroundColor: colors.error,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            paddingHorizontal: 3,
                                            borderWidth: 1.5,
                                            borderColor: '#ffffff',
                                        }}
                                    >
                                        <Text style={{ color: '#ffffff', fontSize: 9, fontWeight: '800' }}>
                                            {unreadChat}
                                        </Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Thanh Tiến Trình Ngang 4 Bước (Horizontal 4-Step Stepper Card) */}
                    <View
                        style={[
                            {
                                paddingVertical: 10,
                                paddingHorizontal: 12,
                                borderRadius: 18,
                                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.96)',
                                borderWidth: 1,
                                borderColor: colors.border,
                            },
                            shadows.floating,
                        ]}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            {/* Bước 1: Đã nhận */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setStep(1)}
                                style={{ alignItems: 'center', flex: 1 }}
                            >
                                <View
                                    style={{
                                        width: 26,
                                        height: 26,
                                        borderRadius: 13,
                                        backgroundColor: currentStep >= 1 ? '#dcfce7' : colors.surfaceContainer,
                                        borderWidth: 1.5,
                                        borderColor: currentStep >= 1 ? '#16a34a' : colors.border,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        marginBottom: 4,
                                    }}
                                >
                                    <Check size={14} color="#16a34a" strokeWidth={3} />
                                </View>
                                <Text
                                    style={{
                                        fontSize: 11,
                                        fontWeight: currentStep === 1 ? '800' : '700',
                                        color: currentStep >= 1 ? '#16a34a' : colors.textSecondary,
                                    }}
                                >
                                    {language === 'vi' ? 'Đã nhận' : 'Accepted'}
                                </Text>
                            </TouchableOpacity>

                            {/* Line nối 1 -> 2 */}
                            <View
                                style={{
                                    height: 2,
                                    flex: 0.6,
                                    backgroundColor: currentStep >= 2 ? '#16a34a' : colors.border,
                                    marginBottom: 16,
                                }}
                            />

                            {/* Bước 2: Di chuyển */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setStep(2)}
                                style={{ alignItems: 'center', flex: 1 }}
                            >
                                <View
                                    style={{
                                        width: 26,
                                        height: 26,
                                        borderRadius: 13,
                                        backgroundColor: currentStep >= 2 ? '#dcfce7' : colors.surfaceContainer,
                                        borderWidth: 1.5,
                                        borderColor: currentStep >= 2 ? '#16a34a' : colors.border,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        marginBottom: 4,
                                    }}
                                >
                                    <Check size={14} color={currentStep >= 2 ? '#16a34a' : colors.textSecondary} strokeWidth={3} />
                                </View>
                                <Text
                                    style={{
                                        fontSize: 11,
                                        fontWeight: currentStep === 2 ? '800' : '700',
                                        color: currentStep >= 2 ? '#16a34a' : colors.textSecondary,
                                    }}
                                >
                                    {activeJob.category === 'van-chuyen'
                                        ? (language === 'vi' ? 'Đến lấy (A)' : 'Pickup (A)')
                                        : (language === 'vi' ? 'Di chuyển' : 'En route')}
                                </Text>
                            </TouchableOpacity>

                            {/* Line nối 2 -> 3 */}
                            <View
                                style={{
                                    height: 2,
                                    flex: 0.6,
                                    backgroundColor: currentStep >= 3 ? colors.primary : colors.border,
                                    marginBottom: 16,
                                }}
                            />

                            {/* Bước 3: Đang làm (Nhấp nháy xanh dương) */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setStep(3)}
                                style={{ alignItems: 'center', flex: 1 }}
                            >
                                <View
                                    style={{
                                        width: 26,
                                        height: 26,
                                        borderRadius: 13,
                                        backgroundColor: currentStep >= 3 ? colors.primaryContainer + '30' : colors.surfaceContainer,
                                        borderWidth: 2,
                                        borderColor: currentStep >= 3 ? colors.primary : colors.border,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        marginBottom: 4,
                                    }}
                                >
                                    <View
                                        style={{
                                            width: 10,
                                            height: 10,
                                            borderRadius: 5,
                                            backgroundColor: currentStep >= 3 ? colors.primary : 'transparent',
                                        }}
                                    />
                                </View>
                                <Text
                                    style={{
                                        fontSize: 11,
                                        fontWeight: currentStep === 3 ? '800' : '700',
                                        color: currentStep >= 3 ? colors.primary : colors.textSecondary,
                                    }}
                                >
                                    {activeJob.category === 'van-chuyen'
                                        ? (language === 'vi' ? 'Đang giao (B)' : 'Delivering (B)')
                                        : (language === 'vi' ? 'Đang làm' : 'Working')}
                                </Text>
                            </TouchableOpacity>

                            {/* Line nối 3 -> 4 */}
                            <View
                                style={{
                                    height: 2,
                                    flex: 0.6,
                                    backgroundColor: currentStep >= 4 ? '#16a34a' : colors.border,
                                    marginBottom: 16,
                                }}
                            />

                            {/* Bước 4: Nghiệm thu */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setStep(4)}
                                style={{ alignItems: 'center', flex: 1 }}
                            >
                                <View
                                    style={{
                                        width: 26,
                                        height: 26,
                                        borderRadius: 13,
                                        backgroundColor: currentStep >= 4 ? '#dcfce7' : colors.surfaceContainer,
                                        borderWidth: 1.5,
                                        borderColor: currentStep >= 4 ? '#16a34a' : colors.border,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        marginBottom: 4,
                                    }}
                                >
                                    <CheckCircle2 size={14} color={currentStep >= 4 ? '#16a34a' : colors.textSecondary} />
                                </View>
                                <Text
                                    style={{
                                        fontSize: 11,
                                        fontWeight: currentStep === 4 ? '800' : '600',
                                        color: currentStep >= 4 ? '#16a34a' : colors.textSecondary,
                                    }}
                                >
                                    {activeJob.category === 'van-chuyen'
                                        ? (language === 'vi' ? 'Đã giao (B)' : 'Delivered (B)')
                                        : (language === 'vi' ? 'Nghiệm thu' : 'Approval')}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                {/* =======================================================
                    LỚP 3: BOTTOM-SHEET QUẢN LÝ NHÂN SỰ & THANH TOÁN (DRAGGABLE)
                ======================================================= */}
                <View
                    style={[
                        {
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: (insets.bottom > 0 ? insets.bottom : 10) + 50,
                            maxHeight: isSheetExpanded ? '68%' : 300,
                            borderTopLeftRadius: 30,
                            borderTopRightRadius: 30,
                            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.98)' : 'rgba(255, 255, 255, 0.98)',
                            borderTopWidth: 1,
                            borderColor: colors.border,
                            zIndex: 25,
                        },
                        shadows.floating,
                    ]}
                >
                    {/* Nút kéo / Chạm mở rộng hoặc thu gọn */}
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setIsSheetExpanded(!isSheetExpanded)}
                        style={{
                            alignItems: 'center',
                            paddingVertical: 8,
                        }}
                    >
                        <View
                            style={{
                                width: 44,
                                height: 5,
                                borderRadius: 3,
                                backgroundColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.18)',
                            }}
                        />
                    </TouchableOpacity>

                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 16 }}
                    >
                        {/* Header Bottom-Sheet: Danh sách nhân sự & Tổng thù lao */}
                        <View
                            style={{
                                flexDirection: 'row',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                marginBottom: 12,
                            }}
                        >
                            <View style={{ flex: 1, marginRight: 10 }}>
                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                    {language === 'vi'
                                        ? `Danh sách nhân sự (${activeJob.workers.length} người)`
                                        : `Workers (${activeJob.workers.length})`}
                                </Text>
                                {/* Badge tóm tắt nhanh trạng thái đội ngũ */}
                                <View
                                    style={{
                                        alignSelf: 'flex-start',
                                        marginTop: 4,
                                        paddingHorizontal: 8,
                                        paddingVertical: 3,
                                        borderRadius: 8,
                                        backgroundColor: colors.surfaceContainer,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                    }}
                                >
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                                        {arrivedCount} {language === 'vi' ? 'tại điểm' : 'at site'} • {enRouteCount} {language === 'vi' ? 'đang đến' : 'en route'}
                                    </Text>
                                </View>
                            </View>

                            {/* Cột phải: Tổng tiền & Badge thanh toán */}
                            <View style={{ alignItems: 'flex-end' }}>
                                <Text style={{ fontSize: 16, fontWeight: '900', color: colors.primary }}>
                                    {activeJob.totalPrice.toLocaleString('vi-VN')} {t('common.currency')}
                                </Text>
                                {/* Badge trạng thái thanh toán đồng bộ */}
                                <View
                                    style={{
                                        marginTop: 3,
                                        paddingHorizontal: 8,
                                        paddingVertical: 3,
                                        borderRadius: 8,
                                        backgroundColor: '#dcfce7',
                                    }}
                                >
                                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#16a34a' }}>
                                        {activeJob.paymentStatusText}
                                    </Text>
                                </View>
                            </View>
                        </View>

                        {/* Ghi chú phát sinh vật tư (Đơn sửa chữa & chuyên môn kỹ thuật) */}
                        {activeJob.isTechnicalOrRepair && (
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                    paddingHorizontal: 10,
                                    paddingVertical: 6,
                                    borderRadius: 8,
                                    backgroundColor: colors.surfaceContainer,
                                    marginBottom: 10,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                }}
                            >
                                <Info size={13} color={colors.textSecondary} />
                                <Text style={{ fontSize: 11, color: colors.textSecondary, flex: 1, fontStyle: 'italic' }}>
                                    {language === 'vi'
                                        ? 'Chưa bao gồm chi phí vật tư mua thêm theo thỏa thuận thực tế (nếu có).'
                                        : 'Excludes additional material costs agreed upon on site (if any).'}
                                </Text>
                            </View>
                        )}

                        {/* Ảnh đối soát 2 chiều (Vận chuyển: Điểm A nhận hàng & Điểm B bàn giao) */}
                        {(activeJob.pickupImageUrl || activeJob.proofImageUrl) && (
                            <View
                                style={{
                                    padding: 12,
                                    borderRadius: 16,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    marginBottom: 12,
                                    gap: 8,
                                }}
                            >
                                <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                                    {activeJob.category === 'van-chuyen'
                                        ? (language === 'vi' ? 'Ảnh đối soát hàng hóa (A → B)' : 'Cargo Verification Photos (A → B)')
                                        : (language === 'vi' ? 'Ảnh nghiệm thu công việc' : 'Completion Proof Photo')}
                                </Text>
                                <View style={{ flexDirection: 'row', gap: 10 }}>
                                    {activeJob.pickupImageUrl && (
                                        <View style={{ flex: 1, gap: 4 }}>
                                            <Image
                                                source={{ uri: activeJob.pickupImageUrl }}
                                                style={{ width: '100%', height: 92, borderRadius: 10, backgroundColor: colors.surface }}
                                                resizeMode="cover"
                                            />
                                            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.primary, textAlign: 'center' }}>
                                                {language === 'vi' ? 'Lúc nhận tại Điểm A' : 'Pickup at Point A'}
                                            </Text>
                                        </View>
                                    )}
                                    {activeJob.workers.some((w) => w.proofImageUrl) ? (
                                        activeJob.workers
                                            .filter((w) => w.proofImageUrl)
                                            .map((w) => (
                                                <View key={`proof_${w.id}`} style={{ flex: 1, minWidth: 110, gap: 4 }}>
                                                    <Image
                                                        source={{ uri: w.proofImageUrl }}
                                                        style={{ width: '100%', height: 92, borderRadius: 10, backgroundColor: colors.surface }}
                                                        resizeMode="cover"
                                                    />
                                                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#16a34a', textAlign: 'center' }}>
                                                        {activeJob.category === 'van-chuyen'
                                                            ? `${w.name} • ${language === 'vi' ? 'Điểm B' : 'Point B'}`
                                                            : `${w.name} • ${language === 'vi' ? 'Hoàn thành' : 'Done'}`}
                                                    </Text>
                                                </View>
                                            ))
                                    ) : activeJob.proofImageUrl ? (
                                        <View style={{ flex: 1, gap: 4 }}>
                                            <Image
                                                source={{ uri: activeJob.proofImageUrl }}
                                                style={{ width: '100%', height: 92, borderRadius: 10, backgroundColor: colors.surface }}
                                                resizeMode="cover"
                                            />
                                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#16a34a', textAlign: 'center' }}>
                                                {activeJob.category === 'van-chuyen'
                                                    ? (language === 'vi' ? 'Bàn giao tại Điểm B' : 'Delivered at Point B')
                                                    : (language === 'vi' ? 'Ảnh hoàn thành' : 'Completion Photo')}
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                            </View>
                        )}

                        {/* Danh sách thẻ nhân sự (Worker Cards) */}
                        <View style={{ gap: 8, marginBottom: 14 }}>
                            {activeJob.workers.map((w) => {
                                const isArrived = w.statusType === 'arrived';
                                const isWorking = w.statusType === 'working';
                                const statusDotColor = isArrived ? '#16a34a' : isWorking ? colors.primary : '#d97706';

                                return (
                                    <View
                                        key={w.id}
                                        style={{
                                            padding: 12,
                                            borderRadius: 16,
                                            backgroundColor: colors.surfaceContainer,
                                            borderWidth: 1,
                                            borderColor: colors.border,
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                        }}
                                    >
                                        {/* Avatar thật của thợ & chấm trạng thái */}
                                        <View style={{ position: 'relative', marginRight: 12 }}>
                                            <View
                                                style={{
                                                    width: 42,
                                                    height: 42,
                                                    borderRadius: 21,
                                                    backgroundColor: isDark ? '#334155' : '#e2e8f0',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    borderWidth: 1.5,
                                                    borderColor: colors.border,
                                                    overflow: 'hidden',
                                                }}
                                            >
                                                {w.avatarUrl ? (
                                                    <Image
                                                        source={{ uri: w.avatarUrl }}
                                                        style={{ width: '100%', height: '100%' }}
                                                        contentFit="cover"
                                                    />
                                                ) : (
                                                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                                        {w.initials}
                                                    </Text>
                                                )}
                                            </View>
                                            <View
                                                style={{
                                                    position: 'absolute',
                                                    bottom: 0,
                                                    right: 0,
                                                    width: 12,
                                                    height: 12,
                                                    borderRadius: 6,
                                                    backgroundColor: statusDotColor,
                                                    borderWidth: 2,
                                                    borderColor: '#ffffff',
                                                }}
                                            />
                                        </View>

                                        {/* Thông tin thợ & Trạng thái */}
                                        <View style={{ flex: 1, marginRight: 8 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                                    {w.name}
                                                </Text>
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <Star size={12} color="#f59e0b" fill="#f59e0b" />
                                                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#f59e0b', marginLeft: 2 }}>
                                                        {w.star}
                                                    </Text>
                                                </View>
                                            </View>

                                            <Text
                                                numberOfLines={1}
                                                style={{
                                                    fontSize: 11,
                                                    fontWeight: '600',
                                                    marginTop: 2,
                                                    color: w.statusColor,
                                                }}
                                            >
                                                {w.statusText}
                                            </Text>
                                        </View>

                                        {/* Cụm 2 nút liên hệ: Gọi & Nhắn tin */}
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={() => handleCall(w)}
                                                style={{
                                                    width: 36,
                                                    height: 36,
                                                    borderRadius: 18,
                                                    backgroundColor: '#dcfce7',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                }}
                                                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                            >
                                                <Phone size={15} color="#16a34a" />
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={() => handleOpenChat(w)}
                                                style={{
                                                    width: 36,
                                                    height: 36,
                                                    borderRadius: 18,
                                                    backgroundColor: colors.surface,
                                                    borderWidth: 1,
                                                    borderColor: colors.border,
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    position: 'relative',
                                                }}
                                                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                            >
                                                <MessageSquare size={15} color={colors.primary} />
                                                {unreadChat > 0 && (
                                                    <View
                                                        style={{
                                                            position: 'absolute',
                                                            top: -3,
                                                            right: -3,
                                                            minWidth: 15,
                                                            height: 15,
                                                            borderRadius: 8,
                                                            backgroundColor: colors.error,
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            paddingHorizontal: 3,
                                                        }}
                                                    >
                                                        <Text style={{ color: '#ffffff', fontSize: 9, fontWeight: '800' }}>
                                                            {unreadChat}
                                                        </Text>
                                                    </View>
                                                )}
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>

                        {/* CỤM NÚT HÀNH ĐỘNG (CTA STACK) */}
                        <View style={{ gap: 10 }}>
                            {activeJob.category === 'van-chuyen' ? (
                                <View
                                    style={{
                                        width: '100%',
                                        paddingVertical: 12,
                                        paddingHorizontal: 14,
                                        borderRadius: 14,
                                        backgroundColor: colors.primary + '12',
                                        borderWidth: 1,
                                        borderColor: colors.primary + '35',
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary, textAlign: 'center', lineHeight: 18 }}>
                                        {language === 'vi'
                                            ? 'Đơn vận chuyển sẽ tự động hoàn tất ngay khi tài xế giao hàng & chụp ảnh tại Điểm B.'
                                            : 'Delivery orders complete automatically once the driver uploads proof at Point B.'}
                                    </Text>
                                </View>
                            ) : (
                                <>
                                    {/* Dòng nhắc khi chưa đủ điều kiện nghiệm thu */}
                                    {!canApprove && (
                                        <Text
                                            style={{
                                                fontSize: 11,
                                                color: colors.textSecondary,
                                                textAlign: 'center',
                                                fontStyle: 'italic',
                                            }}
                                        >
                                            {language === 'vi'
                                                ? 'Vui lòng chờ tất cả nhân sự đến điểm hẹn và hoàn tất công việc để nghiệm thu'
                                                : 'Please wait until all workers arrive and complete the tasks to approve'}
                                        </Text>
                                    )}

                                    {/* Nút Chính: NGHIỆM THU & HOÀN THÀNH */}
                                    <TouchableOpacity
                                        activeOpacity={canApprove ? 0.88 : 1}
                                        onPress={() => {
                                            if (!canApprove) {
                                                Alert.alert(
                                                    language === 'vi' ? 'Chưa thể nghiệm thu' : 'Cannot Approve Yet',
                                                    language === 'vi'
                                                        ? 'Vẫn còn nhân sự đang trên đường di chuyển đến điểm hẹn. Bạn có muốn chuyển nhanh sang bước Đang làm việc để nghiệm thu không?'
                                                        : 'Some workers are still en route. Switch to Working step to approve?',
                                                    [
                                                        { text: language === 'vi' ? 'Chờ thêm' : 'Wait', style: 'cancel' },
                                                        { text: language === 'vi' ? 'Chuyển sang Đang làm' : 'Proceed', onPress: () => setStep(3) },
                                                    ]
                                                );
                                                return;
                                            }
                                            setShowSettlementModal(true);
                                        }}
                                        style={[
                                            {
                                                width: '100%',
                                                borderRadius: 16,
                                                overflow: 'hidden',
                                                opacity: canApprove ? 1 : 0.65,
                                            },
                                            canApprove && shadows.electricGlow,
                                        ]}
                                    >
                                        <LinearGradient
                                            colors={canApprove ? gradients.electric : [colors.surfaceContainer, colors.surfaceContainer]}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 1 }}
                                            style={{ paddingVertical: 14, alignItems: 'center', borderRadius: 16 }}
                                        >
                                            <Text
                                                style={{
                                                    color: canApprove ? colors.onPrimary : colors.textSecondary,
                                                    fontSize: 14,
                                                    fontWeight: '800',
                                                    letterSpacing: 0.5,
                                                }}
                                            >
                                                {language === 'vi' ? 'NGHIỆM THU & HOÀN THÀNH' : 'APPROVE & COMPLETE'}
                                            </Text>
                                        </LinearGradient>
                                    </TouchableOpacity>
                                </>
                            )}

                            {/* Nút Phụ: HỦY CÔNG VIỆC (Bị khóa khi thợ đã đến nơi hoặc đang làm) */}
                            {activeJob.workers.some((w) => w.statusType === 'arrived' || w.statusType === 'working') || activeJob.currentStep >= 3 ? (
                                <View
                                    style={{
                                        width: '100%',
                                        paddingVertical: 10,
                                        paddingHorizontal: 14,
                                        borderRadius: 14,
                                        backgroundColor: colors.surfaceContainer,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, textAlign: 'center' }}>
                                        {language === 'vi'
                                            ? 'Thợ đã đến nơi / đang thực hiện — không thể hủy đơn'
                                            : 'Worker arrived / in progress — cancellation locked'}
                                    </Text>
                                </View>
                            ) : (
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => setShowCancelModal(true)}
                                    style={{
                                        width: '100%',
                                        paddingVertical: 12,
                                        borderRadius: 16,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1.5,
                                        borderColor: colors.error,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Text style={{ color: colors.error, fontSize: 13, fontWeight: '800', letterSpacing: 0.5 }}>
                                        {language === 'vi' ? 'HỦY CÔNG VIỆC' : 'CANCEL JOB'}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </ScrollView>
                </View>

                {/* MODAL 1: CHI TIẾT ĐƠN HÀNG */}
                {renderDetailsModal()}

                {/* MODAL 2: NGHIỆM THU & THANH TOÁN CUỐI CÙNG */}
                {renderSettlementModal()}

                {/* MODAL 3: XÁC NHẬN HỦY CÔNG VIỆC */}
                {renderCancelModal()}

                {/* MODAL 4: LỊCH SỬ CÔNG VIỆC */}
                {renderHistoryModal()}

                {/* Thanh menu cố định ở dưới */}
                <GlassBottomBar />
            </View>
        </SafeAreaView>
    );

    // ==========================================
    // RENDER CÁC MODAL HỖ TRỢ
    // ==========================================

    // 1. Modal Chi Tiết Đơn Hàng (Job Details Modal)
    function renderDetailsModal() {
        if (!activeJob) return null;
        return (
            <Modal
                visible={showDetailsModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowDetailsModal(false)}
            >
                <View
                    style={{
                        flex: 1,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        justifyContent: 'flex-end',
                    }}
                >
                    <View
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 20,
                            maxHeight: '80%',
                        }}
                    >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <View>
                                <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                    {language === 'vi' ? 'Chi tiết yêu cầu công việc' : 'Job Requirements'}
                                </Text>
                                <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '700' }}>
                                    {activeJob.id} • {activeJob.title}
                                </Text>
                            </View>
                            <TouchableOpacity
                                onPress={() => setShowDetailsModal(false)}
                                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} style={{ gap: 14 }}>
                            {/* Địa chỉ chi tiết */}
                            <View style={{ padding: 12, borderRadius: 14, backgroundColor: colors.surfaceContainer }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <MapPin size={15} color={colors.primary} />
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Địa điểm làm việc' : 'Job Location'}
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 12, color: colors.text, lineHeight: 18 }}>
                                    {activeJob.jobDetails.addressDetail}
                                </Text>
                            </View>

                            {/* Thời gian làm việc */}
                            <View style={{ padding: 12, borderRadius: 14, backgroundColor: colors.surfaceContainer }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <Calendar size={15} color={colors.primary} />
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Thời gian' : 'Schedule'}
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 12, color: colors.text }}>
                                    {activeJob.jobDetails.workingTime}
                                </Text>
                            </View>

                            {/* Mô tả công việc */}
                            <View style={{ padding: 12, borderRadius: 14, backgroundColor: colors.surfaceContainer }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <Briefcase size={15} color={colors.primary} />
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Mô tả công việc' : 'Description'}
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 12, color: colors.text, lineHeight: 18 }}>
                                    {activeJob.jobDetails.description}
                                </Text>
                            </View>

                            {/* Ghi chú trang bị / vật tư */}
                            <View style={{ padding: 12, borderRadius: 14, backgroundColor: colors.surfaceContainer }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <Wrench size={15} color={colors.primary} />
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Trang bị & Vật tư' : 'Equipment & Notes'}
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 12, color: colors.text, lineHeight: 18 }}>
                                    {activeJob.jobDetails.materialsNote}
                                </Text>
                            </View>

                            {/* Phương thức thanh toán */}
                            <View style={{ padding: 12, borderRadius: 14, backgroundColor: colors.surfaceContainer, marginBottom: 10 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <CreditCard size={15} color={colors.primary} />
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Phương thức thanh toán' : 'Payment Method'}
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 12, color: colors.text, fontWeight: '700' }}>
                                    {activeJob.paymentStatusText}
                                </Text>
                            </View>
                        </ScrollView>

                        <TouchableOpacity
                            onPress={() => setShowDetailsModal(false)}
                            style={{
                                marginTop: 12,
                                paddingVertical: 13,
                                borderRadius: 14,
                                backgroundColor: colors.primary,
                                alignItems: 'center',
                            }}
                        >
                            <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '800' }}>
                                {language === 'vi' ? 'Đóng & Tiếp tục theo dõi' : 'Close'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        );
    }

    // 2. Modal Nghiệm Thu & Thanh Toán Cuối Cùng
    function renderSettlementModal() {
        if (!activeJob) return null;
        const parsedMaterial = parseInt(materialCostInput.replace(/[^0-9]/g, ''), 10) || 0;
        const finalTotal = activeJob.totalPrice + parsedMaterial;

        return (
            <Modal
                visible={showSettlementModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowSettlementModal(false)}
            >
                <View
                    style={{
                        flex: 1,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        justifyContent: 'flex-end',
                    }}
                >
                    <View
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 22,
                            maxHeight: '85%',
                        }}
                    >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                            <View>
                                <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                    {language === 'vi' ? 'Nghiệm thu & Thanh toán' : 'Approve & Settle'}
                                </Text>
                                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                    {activeJob.id} • {activeJob.workers.length} {language === 'vi' ? 'nhân sự hoàn thành' : 'workers'}
                                </Text>
                            </View>
                            <TouchableOpacity
                                onPress={() => setShowSettlementModal(false)}
                                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            {/* Khối đối soát tiền công */}
                            <View style={{ padding: 14, borderRadius: 16, backgroundColor: colors.surfaceContainer, marginBottom: 12 }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                                        {language === 'vi' ? 'Tiền công cơ bản đã chốt:' : 'Base Service Fee:'}
                                    </Text>
                                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                        {activeJob.totalPrice.toLocaleString('vi-VN')} {t('common.currency')}
                                    </Text>
                                </View>

                                {/* Nhập chi phí vật tư phát sinh nếu là đơn kỹ thuật/sửa chữa */}
                                {activeJob.isTechnicalOrRepair && (
                                    <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: colors.border }}>
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                                            {language === 'vi' ? 'Chi phí vật tư phát sinh (nếu có):' : 'Additional Material Costs:'}
                                        </Text>
                                        <TextInput
                                            value={materialCostInput}
                                            onChangeText={setMaterialCostInput}
                                            placeholder={language === 'vi' ? 'Nhập số tiền vật tư (VNĐ)...' : 'Enter amount...'}
                                            placeholderTextColor={colors.placeholder}
                                            keyboardType="numeric"
                                            style={{
                                                padding: 10,
                                                borderRadius: 10,
                                                backgroundColor: colors.surface,
                                                borderWidth: 1,
                                                borderColor: colors.border,
                                                color: colors.text,
                                                fontSize: 13,
                                                fontWeight: '700',
                                            }}
                                        />
                                    </View>
                                )}

                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: colors.border }}>
                                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Tổng thanh toán cuối cùng:' : 'Final Settlement:'}
                                    </Text>
                                    <Text style={{ fontSize: 16, fontWeight: '900', color: colors.primary }}>
                                        {finalTotal.toLocaleString('vi-VN')} {t('common.currency')}
                                    </Text>
                                </View>
                            </View>

                            {/* Phương thức thanh toán áp dụng */}
                            <View
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    backgroundColor: colors.surfaceContainer,
                                    marginBottom: 16,
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <ShieldCheck size={16} color="#16a34a" />
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Phương thức giải ngân' : 'Disbursement Method'}
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18 }}>
                                    {activeJob.paymentMethod === 'wallet'
                                        ? (language === 'vi'
                                            ? 'Giải ngân số tiền tạm giữ 1.050.000đ từ Ví JobFlash và chuyển trực tiếp tới các thợ.'
                                            : 'Release escrow hold from JobFlash Wallet to workers.')
                                        : activeJob.paymentMethod === 'card'
                                        ? (language === 'vi'
                                            ? 'Tự động thanh toán qua thẻ/ví điện tử liên kết đã xác thực.'
                                            : 'Automatic card payment charged.')
                                        : (language === 'vi'
                                            ? 'Xác nhận khách hàng đã trả tiền mặt đầy đủ trực tiếp cho các thợ.'
                                            : 'Cash payment handed to workers.')}
                                </Text>
                            </View>
                        </ScrollView>

                        {/* Nút xác nhận hoàn tất */}
                        <TouchableOpacity
                            activeOpacity={0.88}
                            onPress={handleConfirmSettlement}
                            style={[
                                {
                                    width: '100%',
                                    borderRadius: 16,
                                    overflow: 'hidden',
                                    marginBottom: 6,
                                },
                                shadows.electricGlow,
                            ]}
                        >
                            <LinearGradient
                                colors={gradients.electric}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={{ paddingVertical: 14, alignItems: 'center' }}
                            >
                                <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800' }}>
                                    {language === 'vi' ? 'XÁC NHẬN HOÀN TẤT & ĐÁNH GIÁ THỢ' : 'CONFIRM & RATE WORKERS'}
                                </Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        );
    }

    // 3. Modal Xác Nhận Hủy Công Việc
    function renderCancelModal() {
        if (!activeJob) return null;
        const reasons = [
            'Thay đổi kế hoạch đột xuất',
            'Đặt nhầm địa điểm hoặc thời gian',
            'Thời gian thợ di chuyển quá lâu',
            'Lý do cá nhân khác',
        ];

        return (
            <Modal
                visible={showCancelModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowCancelModal(false)}
            >
                <View
                    style={{
                        flex: 1,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        justifyContent: 'center',
                        alignItems: 'center',
                        padding: 20,
                    }}
                >
                    <View
                        style={{
                            width: '100%',
                            backgroundColor: colors.surface,
                            borderRadius: 24,
                            padding: 20,
                        }}
                    >
                        <View style={{ alignItems: 'center', marginBottom: 14 }}>
                            <View
                                style={{
                                    width: 48,
                                    height: 48,
                                    borderRadius: 24,
                                    backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: 8,
                                }}
                            >
                                <AlertTriangle size={24} color={colors.error} />
                            </View>
                            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                                {language === 'vi' ? 'Hủy công việc đang diễn ra?' : 'Cancel Active Job?'}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center', marginTop: 4 }}>
                                {language === 'vi'
                                    ? 'Vui lòng chọn lý do để hệ thống ghi nhận và thông báo tới đội ngũ thợ.'
                                    : 'Please choose a cancellation reason.'}
                            </Text>
                        </View>

                        {/* Chọn lý do */}
                        <View style={{ gap: 8, marginBottom: 14 }}>
                            {reasons.map((r, idx) => (
                                <TouchableOpacity
                                    key={idx}
                                    activeOpacity={0.8}
                                    onPress={() => setCancelReason(r)}
                                    style={{
                                        padding: 10,
                                        borderRadius: 12,
                                        backgroundColor: cancelReason === r ? colors.primaryContainer + '25' : colors.surfaceContainer,
                                        borderWidth: 1,
                                        borderColor: cancelReason === r ? colors.primary : colors.border,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 8,
                                    }}
                                >
                                    <View
                                        style={{
                                            width: 14,
                                            height: 14,
                                            borderRadius: 7,
                                            borderWidth: 1.5,
                                            borderColor: cancelReason === r ? colors.primary : colors.textSecondary,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        {cancelReason === r && (
                                            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary }} />
                                        )}
                                    </View>
                                    <Text style={{ fontSize: 12, color: colors.text, fontWeight: cancelReason === r ? '700' : '500' }}>
                                        {r}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        {/* Thông tin đối soát dòng tiền */}
                        <View
                            style={{
                                padding: 12,
                                borderRadius: 12,
                                backgroundColor: '#dcfce7',
                                marginBottom: 16,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <ShieldCheck size={15} color="#16a34a" />
                                <Text style={{ fontSize: 12, fontWeight: '800', color: '#16a34a' }}>
                                    {language === 'vi' ? 'Bảo lưu dòng tiền & Hoàn tiền 100%' : '100% Refund Guarantee'}
                                </Text>
                            </View>
                            <Text style={{ fontSize: 11, color: '#15803d', marginTop: 3, lineHeight: 16 }}>
                                {language === 'vi'
                                    ? `Khoản tiền ${activeJob.totalPrice.toLocaleString('vi-VN')}đ sẽ được hoàn trả lại ngay lập tức vào Ví JobFlash của bạn.`
                                    : `The amount of ${activeJob.totalPrice.toLocaleString('vi-VN')} VND will be refunded immediately to your JobFlash Wallet.`}
                            </Text>
                        </View>

                        {/* Cụm nút */}
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                            <TouchableOpacity
                                onPress={() => setShowCancelModal(false)}
                                style={{
                                    flex: 1,
                                    paddingVertical: 12,
                                    borderRadius: 14,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    alignItems: 'center',
                                }}
                            >
                                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                                    {language === 'vi' ? 'Không, giữ lại' : 'Keep Job'}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={handleConfirmCancel}
                                style={{
                                    flex: 1,
                                    paddingVertical: 12,
                                    borderRadius: 14,
                                    backgroundColor: colors.error,
                                    alignItems: 'center',
                                }}
                            >
                                <Text style={{ fontSize: 13, fontWeight: '800', color: '#ffffff' }}>
                                    {language === 'vi' ? 'Xác nhận hủy' : 'Confirm Cancel'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        );
    }

    // 4. Modal Lịch Sử Đơn Hàng (Job History Modal)
    function renderHistoryModal() {
        return (
            <Modal
                visible={showHistoryModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowHistoryModal(false)}
            >
                <View
                    style={{
                        flex: 1,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        justifyContent: 'flex-end',
                    }}
                >
                    <View
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 20,
                            maxHeight: '80%',
                        }}
                    >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                {language === 'vi' ? 'Lịch sử công việc' : 'Completed Jobs History'}
                            </Text>
                            <TouchableOpacity
                                onPress={() => setShowHistoryModal(false)}
                                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                            {completedJobs.map((item) => (
                                <View
                                    key={item.id}
                                    style={{
                                        padding: 14,
                                        borderRadius: 16,
                                        backgroundColor: colors.surfaceContainer,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                    }}
                                >
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>
                                            {item.id}
                                        </Text>
                                        <View
                                            style={{
                                                paddingHorizontal: 8,
                                                paddingVertical: 2,
                                                borderRadius: 6,
                                                backgroundColor: item.status === 'completed' ? '#dcfce7' : '#fee2e2',
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: 10,
                                                    fontWeight: '800',
                                                    color: item.status === 'completed' ? '#16a34a' : '#ef4444',
                                                }}
                                            >
                                                {item.status === 'completed'
                                                    ? (language === 'vi' ? 'Đã hoàn tất' : 'Completed')
                                                    : (language === 'vi' ? 'Đã hủy' : 'Cancelled')}
                                            </Text>
                                        </View>
                                    </View>

                                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text, marginTop: 4 }}>
                                        {item.title}
                                    </Text>
                                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                                        {item.address}
                                    </Text>

                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: colors.border }}>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                                            {item.completedAt} • {item.workersCount} {language === 'vi' ? 'nhân sự' : 'workers'}
                                        </Text>
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                            {item.totalPrice.toLocaleString('vi-VN')} {t('common.currency')}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </ScrollView>

                        <TouchableOpacity
                            onPress={() => setShowHistoryModal(false)}
                            style={{
                                marginTop: 14,
                                paddingVertical: 12,
                                borderRadius: 14,
                                backgroundColor: colors.surfaceContainer,
                                borderWidth: 1,
                                borderColor: colors.border,
                                alignItems: 'center',
                            }}
                        >
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                                {language === 'vi' ? 'Đóng' : 'Close'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        );
    }
}
