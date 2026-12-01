import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, TouchableOpacity, Alert, Linking, Platform, ActivityIndicator, ScrollView, Modal, TextInput, Image, AppState } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { WebView } from 'react-native-webview';
import {
    ArrowLeft,
    MessageSquare,
    Phone,
    Navigation,
    CheckCircle2,
    ExternalLink,
    Crosshair,
    MapPin,
    User,
    Clock,
    FileText,
    Map as MapIcon,
    Camera,
    Truck,
} from 'lucide-react-native';

const getImagePicker = () => {
    try {
        return require('expo-image-picker');
    } catch {
        return null;
    }
};
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { GoongService, GOONG_MAPTILES_KEY } from '../../services/goongService';
import { JobFlashAPI } from '../../services/apiClient';
import { SocketClient } from '../../services/socketClient';
import { useAuthStore } from '../../store/useAuthStore';
import { useJobTrackingStore } from '../../store/useJobTrackingStore';
import GlassBottomBar from '../../components/GlassBottomBar';

export default function WorkerOnDutyScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{
        jobId?: string;
        assignmentId?: string;
        title?: string;
        category?: string;
        address?: string;
        description?: string;
        wagePerWorker?: string;
        requesterName?: string;
        requesterPhone?: string;
        jobLat?: string;
        jobLng?: string;
        initialStatus?: string;
    }>();

    const storedAssignment = useJobTrackingStore((state) => state.activeWorkerAssignment);
    const currentUser = useAuthStore((state) => state.user);
    const { colors, gradients, shadows, isDark } = useAppTheme();
    const { t, language } = useI18n();

    const activeData = {
        jobId: params.jobId || storedAssignment?.jobId || '',
        assignmentId: params.assignmentId || storedAssignment?.assignmentId || '',
        title: params.title || storedAssignment?.title || 'Công việc đang thực hiện',
        category: params.category || storedAssignment?.category || 'khac',
        address: params.address || storedAssignment?.address || 'White Palace, Hoàng Văn Thụ, Q.Phú Nhuận',
        description: params.description || storedAssignment?.description || '',
        wagePerWorker: params.wagePerWorker || storedAssignment?.wagePerWorker || '350000',
        requesterName: params.requesterName || storedAssignment?.requesterName || 'Nguyễn Văn An',
        requesterPhone: params.requesterPhone || storedAssignment?.requesterPhone || '0912345678',
        jobLat: params.jobLat || storedAssignment?.jobLat || '',
        jobLng: params.jobLng || storedAssignment?.jobLng || '',
        paymentMethod: params.paymentMethod || storedAssignment?.paymentMethod || 'CASH',
        initialStatus: params.initialStatus || storedAssignment?.status || '',
    };

    const [workStep, setWorkStep] = useState<'EN_ROUTE' | 'ARRIVED' | 'IN_PROGRESS'>(
        activeData.initialStatus === 'ARRIVED'
            ? 'ARRIVED'
            : activeData.initialStatus === 'IN_PROGRESS'
            ? 'IN_PROGRESS'
            : 'EN_ROUTE'
    );
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [showMapInProgress, setShowMapInProgress] = useState(false);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [showCancelModal, setShowCancelModal] = useState(false);
    const [selectedCancelReason, setSelectedCancelReason] = useState('Xe gặp sự cố / Hỏng xe giữa đường');
    const [customCancelReason, setCustomCancelReason] = useState('');
    const [cancellingJob, setCancellingJob] = useState(false);
    const [pickupImageUrl, setPickupImageUrl] = useState<string>('');
    const [uploadingPickup, setUploadingPickup] = useState(false);
    const unreadChatCount = useJobTrackingStore((state) => state.unreadChatCount);

    const WORKER_CANCEL_REASONS = [
        'Xe gặp sự cố / Hỏng xe giữa đường',
        'Kẹt xe nghiêm trọng, không thể đến kịp giờ',
        'Khách hàng không nghe máy / Sai địa chỉ',
        'Việc khẩn cấp cá nhân đột xuất',
        'Lý do khác',
    ];

    const destLat = parseFloat(activeData.jobLat) || 10.8031;
    const destLng = parseFloat(activeData.jobLng) || 106.6784;
    const [workerLat, setWorkerLat] = useState<number>(currentUser?.workerProfile?.latitude || destLat - 0.008);
    const [workerLng, setWorkerLng] = useState<number>(currentUser?.workerProfile?.longitude || destLng - 0.008);
    const [distanceKm, setDistanceKm] = useState<number>(1.2);
    const [durationMin, setDurationMin] = useState<number>(5);

    const webViewRef = useRef<WebView>(null);

    const customerName = activeData.requesterName;
    const customerPhone = activeData.requesterPhone;
    const jobAddress = activeData.address;
    const jobCode = activeData.jobId ? `#JF-${activeData.jobId.slice(0, 6).toUpperCase()}` : '#JF-892';
    const detailLines = (activeData.description || '')
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);

    const isTransport = activeData.category === 'van-chuyen';
    const voucherMatch = (activeData.description || '').match(/\[Khuyến mãi\]:\s*([^\(]+)\(-(\d+)đ/);
    const hasVoucher = Boolean(voucherMatch);
    const voucherLabel = voucherMatch ? voucherMatch[1].trim() : '';
    const voucherDiscountAmount = voucherMatch ? parseInt(voucherMatch[2], 10) : 0;
    const dropoffLine = detailLines.find((l) => l.startsWith('Giao tới:'));
    const dropoffAddress = dropoffLine ? dropoffLine.replace('Giao tới:', '').trim() : '';
    const recipientLine = detailLines.find((l) => l.startsWith('Người nhận:'));
    const recipientRaw = recipientLine ? recipientLine.replace('Người nhận:', '').trim() : '';
    const recipientMatch = recipientRaw.match(/^(.*?)\s*\(([^)]+)\)$/);
    const recipientName = recipientMatch ? recipientMatch[1].trim() : recipientRaw;
    const recipientPhone = recipientMatch ? recipientMatch[2].trim() : '';

    // Lắng nghe nếu Khách hàng hủy đơn trước khi thợ đến nơi + tin nhắn mới
    useEffect(() => {
        if (!activeData.jobId) return;
        SocketClient.emit('job:join_room', { jobId: activeData.jobId });
        const offCancelled = SocketClient.on('job:cancelled', (data: { jobId?: string; reason?: string }) => {
            if (data?.jobId && data.jobId !== activeData.jobId) return;
            useJobTrackingStore.getState().setActiveWorkerAssignment(null);
            const cancelReasonText = data?.reason || 'Đơn hàng này đã bị can thiệp hủy bởi Quản trị viên hệ thống.';
            Alert.alert(
                language === 'vi' ? 'Đơn hàng đã bị hủy' : 'Gig Cancelled',
                language === 'vi'
                    ? `Thông báo hủy đơn từ Quản trị viên:\n"${cancelReasonText}"\n\nBạn sẽ được điều hướng về màn hình chính.`
                    : `Cancellation notice from Administrator:\n"${cancelReasonText}"`,
                [{ text: 'OK', onPress: () => router.replace('/(worker)') }]
            );
        });
        return () => {
            offCancelled();
        };
    }, [activeData.jobId, currentUser?.id]);

    // Bộ đếm thời gian làm việc liên tục dựa theo mốc thời gian thực (vẫn chạy chính xác khi thoát app / reload)
    useEffect(() => {
        if (workStep !== 'IN_PROGRESS') return;

        const currentStore = useJobTrackingStore.getState();
        const existingStart = currentStore.activeWorkerAssignment?.startedAt;
        const startTs = existingStart || Date.now();

        if (!existingStart && activeData.jobId) {
            currentStore.setActiveWorkerAssignment({
                ...(currentStore.activeWorkerAssignment || activeData),
                status: 'IN_PROGRESS',
                startedAt: startTs,
            });
        }

        const updateElapsed = () => {
            setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startTs) / 1000)));
        };

        updateElapsed();
        const timer = setInterval(updateElapsed, 1000);
        const appStateSub = AppState.addEventListener('change', (nextState) => {
            if (nextState === 'active') {
                updateElapsed();
            }
        });

        return () => {
            clearInterval(timer);
            appStateSub.remove();
        };
    }, [workStep, activeData.jobId]);

    const formatElapsed = (secs: number) => {
        const hrs = Math.floor(secs / 3600);
        const mins = Math.floor((secs % 3600) / 60).toString().padStart(2, '0');
        const rem = (secs % 60).toString().padStart(2, '0');
        return hrs > 0 ? `${hrs}:${mins}:${rem}` : `${mins}:${rem}`;
    };

    // Cập nhật vị trí thợ mỗi 5 giây lên Map + Socket cho Người thuê
    useEffect(() => {
        let isMounted = true;

        const syncPosition = async () => {
            try {
                const { status } = await Location.getForegroundPermissionsAsync();
                if (status !== 'granted') {
                    const req = await Location.requestForegroundPermissionsAsync();
                    if (req.status !== 'granted') return;
                }

                const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
                if (!isMounted || !loc) return;

                const lat = loc.coords.latitude;
                const lng = loc.coords.longitude;
                setWorkerLat(lat);
                setWorkerLng(lng);

                webViewRef.current?.injectJavaScript(`
                    if (window.updateWorkerMarker) {
                        window.updateWorkerMarker(${lat}, ${lng});
                    }
                    true;
                `);

                if (currentUser?.id) {
                    SocketClient.emit('worker:location_update', [
                        currentUser.id,
                        lat,
                        lng,
                        loc.coords.speed || 0,
                        loc.coords.heading || 0,
                    ]);
                }

                const dir = await GoongService.getDirection(lat, lng, destLat, destLng, 'car');
                if (isMounted && dir) {
                    setDistanceKm(dir.distanceKm);
                    setDurationMin(dir.durationMin);
                }
            } catch (err) {
                console.warn('[OnDuty] Lỗi cập nhật GPS 5s:', err);
            }
        };

        syncPosition();
        const interval = setInterval(syncPosition, 5000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, [currentUser?.id, destLat, destLng]);

    // Bản đồ Vector Goong Maps chỉ hiển thị vị trí Thợ (cập nhật mỗi 5s) & Điểm đến (không vẽ đường thẳng)
    const goongMapHtml = useMemo(() => {
        const styleUrl = isDark
            ? `https://tiles.goong.io/assets/goong_map_dark.json?api_key=${GOONG_MAPTILES_KEY}`
            : `https://tiles.goong.io/assets/goong_map_web.json?api_key=${GOONG_MAPTILES_KEY}`;

        return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link href="https://cdn.jsdelivr.net/npm/maplibre-gl@3.6.2/dist/maplibre-gl.css" rel="stylesheet" />
    <script src="https://cdn.jsdelivr.net/npm/maplibre-gl@3.6.2/dist/maplibre-gl.js"></script>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body, #map { width: 100%; height: 100%; overflow: hidden; background: ${isDark ? '#0f172a' : '#f1f5f9'}; }
        .worker-pin {
            width: 40px; height: 40px; border-radius: 20px;
            background: #ffffff; border: 3px solid #e11d48;
            display: flex; align-items: center; justify-content: center;
            box-shadow: 0 3px 12px rgba(225,29,72,0.55);
        }
        .dest-pin {
            width: 26px; height: 26px; border-radius: 13px;
            background: #2563eb; border: 3px solid #ffffff;
            box-shadow: 0 2px 12px rgba(37,99,235,0.65);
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
            zoom: 14,
            attributionControl: false
        });
        window.map = map;

        const workerEl = document.createElement('div');
        workerEl.className = 'worker-pin';
        workerEl.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#e11d48" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>';
        const workerMarker = new maplibregl.Marker({ element: workerEl }).setLngLat([${workerLng}, ${workerLat}]).addTo(map);

        const destEl = document.createElement('div');
        destEl.className = 'dest-pin';
        new maplibregl.Marker({ element: destEl }).setLngLat([${destLng}, ${destLat}]).addTo(map);

        let curWLat = ${workerLat};
        let curWLng = ${workerLng};

        function fitBoth() {
            const dLat = ${destLat};
            const dLng = ${destLng};
            if (!curWLat || !curWLng) {
                map.flyTo({ center: [dLng, dLat], zoom: 15 });
                return;
            }
            const minLng = Math.min(curWLng, dLng);
            const maxLng = Math.max(curWLng, dLng);
            const minLat = Math.min(curWLat, dLat);
            const maxLat = Math.max(curWLat, dLat);
            if (Math.abs(maxLat - minLat) < 0.0005 && Math.abs(maxLng - minLng) < 0.0005) {
                map.flyTo({ center: [(minLng + maxLng) / 2, (minLat + maxLat) / 2], zoom: 15.5 });
                return;
            }
            map.fitBounds([[minLng, minLat], [maxLng, maxLat]], {
                padding: { top: 65, bottom: 85, left: 50, right: 50 },
                maxZoom: 16
            });
        }

        map.on('load', function() {
            fitBoth();
        });

        window.updateWorkerMarker = function(lat, lng) {
            curWLat = lat;
            curWLng = lng;
            workerMarker.setLngLat([lng, lat]);
        };

        window.fitRouteBounds = function() {
            fitBoth();
        };
    </script>
</body>
</html>`;
    }, [isDark, destLat, destLng]);

    // Mở Google Maps dẫn đường trực tiếp tới điểm làm việc
    const handleOpenGoogleMaps = () => {
        const webUrl = `https://www.google.com/maps/dir/?api=1&origin=${workerLat},${workerLng}&destination=${destLat},${destLng}&travelmode=driving`;
        const nativeUrl = Platform.select({
            android: `google.navigation:q=${destLat},${destLng}`,
            ios: `comgooglemaps://?daddr=${destLat},${destLng}&directionsmode=driving`,
            default: webUrl,
        });

        if (nativeUrl) {
            Linking.canOpenURL(nativeUrl)
                .then((supported) => Linking.openURL(supported ? nativeUrl : webUrl))
                .catch(() => Linking.openURL(webUrl));
        } else {
            Linking.openURL(webUrl);
        }
    };

    const handleCallCustomer = () => {
        Alert.alert(
            t('chat.callOptionTitle'),
            t('chat.callOptionSubtitle'),
            [
                {
                    text: t('chat.appCall'),
                    onPress: () =>
                        router.push({
                            pathname: '/(shared)/call',
                            params: {
                                jobId: activeData.jobId || '',
                                name: customerName,
                                role: 'Khách thuê',
                                phone: customerPhone,
                            },
                        }),
                },
                {
                    text: t('chat.phoneCall'),
                    onPress: () => Linking.openURL(`tel:${customerPhone.replace(/\s+/g, '')}`),
                },
                { text: t('common.cancel'), style: 'cancel' },
            ]
        );
    };

    const handleConfirmWorkerCancel = async () => {
        const finalReason =
            selectedCancelReason === 'Lý do khác' ? customCancelReason.trim() : selectedCancelReason;
        if (finalReason.length < 3) {
            Alert.alert(
                t('common.error'),
                language === 'vi' ? 'Vui lòng nhập cụ thể lý do hủy nhận đơn.' : 'Please enter a valid cancellation reason.'
            );
            return;
        }

        setCancellingJob(true);
        try {
            if (activeData.assignmentId) {
                await JobFlashAPI.jobs.cancelAssignment(activeData.assignmentId, finalReason);
            }
            useJobTrackingStore.getState().setActiveWorkerAssignment(null);
            setShowCancelModal(false);
            router.replace('/(worker)');
        } catch (err: any) {
            Alert.alert(
                t('common.error'),
                err?.message || (language === 'vi' ? 'Không thể hủy nhận đơn lúc này.' : 'Cannot cancel assignment.')
            );
        } finally {
            setCancellingJob(false);
        }
    };

    const processPickupAsset = async (asset: any) => {
        setUploadingPickup(true);
        try {
            const fileData = asset.base64
                ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
                : asset.uri;
            const uploadRes = await JobFlashAPI.upload.uploadImage(fileData, 'jobflash/pickup');
            setPickupImageUrl(uploadRes?.data?.url || fileData);
        } catch {
            if (asset?.uri) setPickupImageUrl(asset.uri);
        } finally {
            setUploadingPickup(false);
        }
    };

    const handlePickPickupPhoto = () => {
        const ImagePicker = getImagePicker();
        if (!ImagePicker) {
            Alert.alert(
                t('common.error'),
                language === 'vi' ? 'Thiết bị chưa hỗ trợ trình chụp ảnh.' : 'Camera module unavailable.'
            );
            return;
        }

        Alert.alert(
            language === 'vi' ? 'Ảnh hàng hóa tại Điểm A' : 'Pickup Photo (Point A)',
            language === 'vi' ? 'Chọn nguồn ảnh để tải lên' : 'Choose photo source',
            [
                {
                    text: language === 'vi' ? 'Chụp bằng Camera' : 'Take Photo',
                    onPress: async () => {
                        try {
                            const { status } = await ImagePicker.requestCameraPermissionsAsync();
                            if (status !== 'granted') {
                                Alert.alert(
                                    t('common.error'),
                                    language === 'vi' ? 'Vui lòng cấp quyền Camera.' : 'Please grant Camera permission.'
                                );
                                return;
                            }
                            const result = await ImagePicker.launchCameraAsync({
                                mediaTypes: ['images'],
                                quality: 0.65,
                                base64: true,
                            });
                            if (!result.canceled && result.assets?.[0]) {
                                await processPickupAsset(result.assets[0]);
                            }
                        } catch (err: any) {
                            Alert.alert(
                                t('common.error'),
                                err?.message || (language === 'vi' ? 'Không thể mở Camera. Bạn có thể chọn ảnh từ Thư viện.' : 'Cannot open Camera. Try Photo Library.')
                            );
                        }
                    },
                },
                {
                    text: language === 'vi' ? 'Chọn từ Thư viện' : 'Photo Library',
                    onPress: async () => {
                        try {
                            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                            if (status !== 'granted') {
                                Alert.alert(
                                    t('common.error'),
                                    language === 'vi' ? 'Vui lòng cấp quyền Thư viện ảnh.' : 'Please grant Photo Library permission.'
                                );
                                return;
                            }
                            const result = await ImagePicker.launchImageLibraryAsync({
                                mediaTypes: ['images'],
                                quality: 0.65,
                                base64: true,
                            });
                            if (!result.canceled && result.assets?.[0]) {
                                await processPickupAsset(result.assets[0]);
                            }
                        } catch (err: any) {
                            Alert.alert(
                                t('common.error'),
                                err?.message || (language === 'vi' ? 'Không thể mở Thư viện ảnh.' : 'Cannot open Photo Library.')
                            );
                        }
                    },
                },
                { text: t('common.cancel'), style: 'cancel' },
            ]
        );
    };

    const handleAdvanceStep = async () => {
        if (workStep === 'EN_ROUTE') {
            setUpdatingStatus(true);
            try {
                if (activeData.assignmentId) {
                    await JobFlashAPI.jobs.updateAssignmentStatus(activeData.assignmentId, 'ARRIVED');
                }
                if (activeData.jobId) {
                    useJobTrackingStore.getState().setActiveWorkerAssignment({
                        ...(storedAssignment || activeData),
                        status: 'ARRIVED',
                    });
                }
                setWorkStep('ARRIVED');
                Alert.alert(
                    t('common.success'),
                    isTransport
                        ? (language === 'vi'
                            ? 'Đã báo đến Điểm A! Hãy kiểm tra và chụp ảnh hàng hóa trước khi đi giao tới Điểm B.'
                            : 'Arrived at Point A! Please inspect and capture a pickup photo before departing.')
                        : (language === 'vi'
                            ? 'Đã thông báo cho khách hàng: Bạn đã có mặt tại địa điểm hẹn!'
                            : 'Client notified: You have arrived at the location!')
                );
            } catch {
                setWorkStep('ARRIVED');
            } finally {
                setUpdatingStatus(false);
            }
            return;
        }

        if (workStep === 'ARRIVED') {
            if (isTransport && !pickupImageUrl) {
                Alert.alert(
                    language === 'vi' ? 'Cần chụp ảnh nhận hàng (Điểm A)' : 'Pickup Photo Required (Point A)',
                    language === 'vi'
                        ? 'Đối với đơn vận chuyển, vui lòng chụp ảnh hàng hóa lúc nhận tại Điểm A để hai bên đối soát trước khi đi giao.'
                        : 'For transport gigs, please capture a pickup photo of the cargo at Point A before starting delivery.'
                );
                return;
            }
            setUpdatingStatus(true);
            try {
                if (activeData.assignmentId) {
                    await JobFlashAPI.jobs.updateAssignmentStatus(
                        activeData.assignmentId,
                        'IN_PROGRESS',
                        isTransport ? pickupImageUrl : undefined
                    );
                }
                if (activeData.jobId) {
                    useJobTrackingStore.getState().setActiveWorkerAssignment({
                        ...(storedAssignment || activeData),
                        status: 'IN_PROGRESS',
                        startedAt: storedAssignment?.startedAt || Date.now(),
                    });
                }
                setWorkStep('IN_PROGRESS');
                setShowMapInProgress(false);
            } catch {
                if (activeData.jobId) {
                    useJobTrackingStore.getState().setActiveWorkerAssignment({
                        ...(storedAssignment || activeData),
                        status: 'IN_PROGRESS',
                        startedAt: storedAssignment?.startedAt || Date.now(),
                    });
                }
                setWorkStep('IN_PROGRESS');
                setShowMapInProgress(false);
            } finally {
                setUpdatingStatus(false);
            }
            return;
        }

        router.push({
            pathname: '/(worker)/proof',
            params: {
                jobId: activeData.jobId,
                assignmentId: activeData.assignmentId,
                title: activeData.title,
                category: activeData.category,
                wagePerWorker: activeData.wagePerWorker,
                paymentMethod: activeData.paymentMethod,
                description: activeData.description,
            },
        });
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <View style={{ flex: 1, justifyContent: 'space-between' }}>
                {/* Top Bar */}
                <View
                    style={{
                        padding: 16,
                        borderBottomWidth: 1,
                        borderColor: colors.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: colors.surface,
                        zIndex: 10,
                    }}
                >
                    <TouchableOpacity
                        onPress={() => {
                            if (router.canGoBack()) {
                                router.back();
                            } else {
                                router.replace('/(worker)');
                            }
                        }}
                        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <ArrowLeft size={20} color={colors.text} />
                    </TouchableOpacity>
                    <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8 }}>
                        <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                            {workStep === 'IN_PROGRESS'
                                ? (language === 'vi' ? 'Đang làm việc' : 'Working')
                                : t('worker.onDutyTitle')}
                        </Text>
                        <Text numberOfLines={1} style={{ fontSize: 11, color: colors.secondary, fontWeight: '700' }}>
                            {jobCode}
                        </Text>
                    </View>
                    <TouchableOpacity
                        onPress={() => {
                            useJobTrackingStore.getState().clearUnreadChat();
                            router.push({
                                pathname: '/(shared)/chat',
                                params: {
                                    jobId: activeData.jobId || '',
                                    partnerName: customerName,
                                    partnerPhone: customerPhone,
                                },
                            });
                        }}
                        style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center', position: 'relative' }}
                    >
                        <MessageSquare size={18} color={colors.primary} />
                        {unreadChatCount > 0 && (
                            <View
                                style={{
                                    position: 'absolute',
                                    top: -2,
                                    right: -2,
                                    minWidth: 16,
                                    height: 16,
                                    borderRadius: 8,
                                    backgroundColor: '#ef4444',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    paddingHorizontal: 3,
                                }}
                            >
                                <Text style={{ color: '#ffffff', fontSize: 9, fontWeight: '800' }}>
                                    {unreadChatCount}
                                </Text>
                            </View>
                        )}
                    </TouchableOpacity>
                </View>

                {/* KHU VỰC GIỮA: BẢN ĐỒ (KHI DI CHUYỂN/ĐẾN NƠI) HOẶC QUY TRÌNH CÁC BƯỚC LÀM VIỆC (KHI BẮT ĐẦU LÀM) */}
                {workStep === 'IN_PROGRESS' && !showMapInProgress ? (
                    <ScrollView
                        style={{ flex: 1 }}
                        contentContainerStyle={{ padding: 16, gap: 14 }}
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Đồng hồ đếm giờ làm + nút xem bản đồ */}
                        <View
                            style={[
                                {
                                    padding: 14,
                                    borderRadius: 20,
                                    backgroundColor: colors.surface,
                                    borderWidth: 1.5,
                                    borderColor: colors.secondary,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                },
                                shadows.card,
                            ]}
                        >
                            <View style={{ flex: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.secondary + '15', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <Clock size={20} color={colors.secondary} />
                                </View>
                                <View style={{ flex: 1, flexShrink: 1 }}>
                                    <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '600' }}>
                                        {language === 'vi' ? 'Thời gian' : 'Duration'}
                                    </Text>
                                    <Text style={{ fontSize: 20, fontWeight: '900', color: colors.secondary }}>
                                        {formatElapsed(elapsedSeconds)}
                                    </Text>
                                </View>
                            </View>

                            <View style={{ flexDirection: 'row', gap: 6, flexShrink: 0 }}>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => setShowMapInProgress(true)}
                                    style={{
                                        paddingHorizontal: 10,
                                        paddingVertical: 8,
                                        borderRadius: 12,
                                        backgroundColor: colors.surfaceContainer,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 4,
                                    }}
                                >
                                    <MapIcon size={14} color={colors.text} />
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text }}>
                                        Maps
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={handleOpenGoogleMaps}
                                    style={{
                                        paddingHorizontal: 10,
                                        paddingVertical: 8,
                                        borderRadius: 12,
                                        backgroundColor: '#2563eb',
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 4,
                                    }}
                                >
                                    <ExternalLink size={13} color="#ffffff" />
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#ffffff' }}>
                                        {language === 'vi' ? 'Chỉ đường' : 'Route'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Thông tin giao hàng tại Điểm B (chỉ hiện với đơn Vận chuyển) */}
                        {isTransport && (
                            <View
                                style={[
                                    {
                                        padding: 16,
                                        borderRadius: 20,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1.5,
                                        borderColor: colors.primary + '50',
                                        gap: 10,
                                    },
                                    shadows.card,
                                ]}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                    <View style={{ flex: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                        <Truck size={18} color={colors.primary} />
                                        <Text style={{ flex: 1, fontSize: 14, fontWeight: '800', color: colors.text }}>
                                            {language === 'vi' ? 'Giao hàng (Điểm B)' : 'Delivery (Point B)'}
                                        </Text>
                                    </View>
                                    {!!dropoffAddress && (
                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={() =>
                                                Linking.openURL(
                                                    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dropoffAddress)}`
                                                )
                                            }
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 4,
                                                backgroundColor: '#2563eb',
                                                paddingHorizontal: 10,
                                                paddingVertical: 6,
                                                borderRadius: 10,
                                                flexShrink: 0,
                                            }}
                                        >
                                            <ExternalLink size={12} color="#ffffff" />
                                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#ffffff' }}>
                                                {language === 'vi' ? 'Chỉ đường' : 'Maps'}
                                            </Text>
                                        </TouchableOpacity>
                                    )}
                                </View>

                                {!!dropoffAddress && (
                                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                                        <MapPin size={15} color="#ef4444" style={{ marginTop: 2 }} />
                                        <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: colors.text, lineHeight: 19 }}>
                                            {dropoffAddress}
                                        </Text>
                                    </View>
                                )}

                                {(!!recipientName || !!recipientPhone) && (
                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            paddingTop: 8,
                                            borderTopWidth: 1,
                                            borderColor: colors.border,
                                        }}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '600' }}>
                                                {language === 'vi' ? 'Người nhận tại Điểm B' : 'Recipient at Point B'}
                                            </Text>
                                            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                                {recipientName || (language === 'vi' ? 'Người nhận' : 'Recipient')}
                                                {recipientPhone ? ` • ${recipientPhone}` : ''}
                                            </Text>
                                        </View>
                                        {!!recipientPhone && (
                                            <TouchableOpacity
                                                activeOpacity={0.85}
                                                onPress={() => Linking.openURL(`tel:${recipientPhone}`)}
                                                style={{
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    gap: 5,
                                                    backgroundColor: '#16a34a',
                                                    paddingHorizontal: 12,
                                                    paddingVertical: 8,
                                                    borderRadius: 12,
                                                }}
                                            >
                                                <Phone size={13} color="#ffffff" />
                                                <Text style={{ fontSize: 12, fontWeight: '800', color: '#ffffff' }}>
                                                    {language === 'vi' ? 'Gọi' : 'Call'}
                                                </Text>
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                )}

                                {!!pickupImageUrl && (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 6 }}>
                                        <Image
                                            source={{ uri: pickupImageUrl }}
                                            style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: colors.surfaceContainer }}
                                        />
                                        <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#16a34a' }}>
                                            {language === 'vi'
                                                ? '✓ Đã chụp ảnh đối soát hàng hóa tại Điểm A'
                                                : '✓ Point A pickup photo verified'}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        )}

                        {/* Chi tiết Hóa đơn & Thù lao ca làm */}
                        <View
                            style={{
                                padding: 14,
                                borderRadius: 18,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.border,
                                gap: 6,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                    {language === 'vi' ? 'Hóa đơn & Tiền công thợ' : 'Job Wage & Invoice'}
                                </Text>
                                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.secondary }}>
                                    {Number(activeData.wagePerWorker || 350000).toLocaleString('vi-VN')} đ
                                </Text>
                            </View>

                            {hasVoucher && (
                                <View style={{ padding: 8, borderRadius: 10, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: 'rgba(16, 185, 129, 0.45)' }}>
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.success }}>
                                        🎁 Khách áp dụng {voucherLabel} (-{voucherDiscountAmount.toLocaleString('vi-VN')}đ)
                                    </Text>
                                    <Text style={{ fontSize: 10.5, color: colors.textSecondary, marginTop: 2 }}>
                                        ✓ JobFlash tài trợ 100% khuyến mãi. Thợ nhận đủ đúng số tiền ban đầu {Number(activeData.wagePerWorker || 350000).toLocaleString('vi-VN')} đ (không bị trừ theo giảm giá của khách).
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* Chi tiết yêu cầu / Điểm giao / Người nhận */}
                        {detailLines.length > 0 && (
                            <View
                                style={{
                                    padding: 14,
                                    borderRadius: 18,
                                    backgroundColor: colors.surface,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    gap: 6,
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <FileText size={14} color={colors.primary} />
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Ghi chú & Chi tiết đơn hàng' : 'Order Notes & Details'}
                                    </Text>
                                </View>
                                {detailLines.map((line, i) => (
                                    <Text key={i} style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18 }}>
                                        • {line}
                                    </Text>
                                ))}
                            </View>
                        )}
                    </ScrollView>
                ) : (
                    /* Bản đồ Vector Goong Maps (hiển thị vị trí Thợ 5s/lần & Điểm đến) + Nút mở Google Maps */
                    <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, position: 'relative', overflow: 'hidden' }}>
                        <WebView
                            ref={webViewRef}
                            originWhitelist={['*']}
                            source={{ html: goongMapHtml }}
                            style={{ flex: 1, backgroundColor: 'transparent' }}
                            javaScriptEnabled
                            domStorageEnabled
                        />

                        {/* Huy hiệu Goong Maps Live */}
                        <View
                            style={{
                                position: 'absolute',
                                top: 12,
                                left: 12,
                                flexDirection: 'row',
                                alignItems: 'center',
                                backgroundColor: 'rgba(15, 23, 42, 0.88)',
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 10,
                                borderWidth: 1,
                                borderColor: 'rgba(255,255,255,0.15)',
                            }}
                        >
                            <Navigation size={12} color={colors.secondary} style={{ marginRight: 5 }} />
                            <Text style={{ fontSize: 10, fontWeight: '800', color: '#ffffff', letterSpacing: 0.5 }}>
                                GOONG MAPS LIVE
                            </Text>
                        </View>

                        {/* Nút Mở Google Maps & Định vị lại / Quay lại checklist */}
                        <View style={{ position: 'absolute', top: 12, right: 12, flexDirection: 'row', gap: 8 }}>
                            {workStep === 'IN_PROGRESS' && (
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => setShowMapInProgress(false)}
                                    style={[
                                        {
                                            paddingHorizontal: 10,
                                            paddingVertical: 8,
                                            borderRadius: 10,
                                            backgroundColor: colors.surface,
                                            borderWidth: 1,
                                            borderColor: colors.border,
                                        },
                                        shadows.card,
                                    ]}
                                >
                                    <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Chi tiết' : 'Details'}
                                    </Text>
                                </TouchableOpacity>
                            )}

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => webViewRef.current?.injectJavaScript(`if(window.fitRouteBounds) window.fitRouteBounds(); true;`)}
                                style={[
                                    {
                                        width: 34,
                                        height: 34,
                                        borderRadius: 10,
                                        backgroundColor: colors.surface,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                    },
                                    shadows.card,
                                ]}
                            >
                                <Crosshair size={16} color={colors.text} />
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={handleOpenGoogleMaps}
                                style={[
                                    {
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 6,
                                        backgroundColor: '#2563eb',
                                        paddingHorizontal: 12,
                                        paddingVertical: 8,
                                        borderRadius: 10,
                                    },
                                    shadows.card,
                                ]}
                            >
                                <ExternalLink size={13} color="#ffffff" />
                                <Text style={{ fontSize: 12, fontWeight: '800', color: '#ffffff' }}>
                                    {language === 'vi' ? 'Chỉ đường' : 'Maps'}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Thẻ thông tin khoảng cách & trạng thái (hoặc Chụp ảnh hàng hóa tại Điểm A cho Vận chuyển) */}
                        {isTransport && workStep === 'ARRIVED' ? (
                            <View
                                style={[
                                    {
                                        position: 'absolute',
                                        bottom: 12,
                                        left: 12,
                                        right: 12,
                                        backgroundColor: colors.surface,
                                        borderRadius: 18,
                                        padding: 14,
                                        borderWidth: 1.5,
                                        borderColor: pickupImageUrl ? '#16a34a' : colors.primary,
                                        gap: 10,
                                    },
                                    shadows.floating,
                                ]}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <View style={{ flex: 1, paddingRight: 8 }}>
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                            {language === 'vi' ? 'Đối soát hàng hóa tại Điểm A *' : 'Verify Cargo at Point A *'}
                                        </Text>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                                            {language === 'vi'
                                                ? 'Chụp ảnh hàng hóa lúc nhận để gửi khách hàng kiểm tra trước khi đi giao.'
                                                : 'Take a pickup photo of the cargo to share with the client before departing.'}
                                        </Text>
                                    </View>
                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        disabled={uploadingPickup}
                                        onPress={handlePickPickupPhoto}
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 6,
                                            backgroundColor: pickupImageUrl ? '#16a34a' : colors.primary,
                                            paddingHorizontal: 12,
                                            paddingVertical: 10,
                                            borderRadius: 12,
                                        }}
                                    >
                                        {uploadingPickup ? (
                                            <ActivityIndicator size="small" color="#ffffff" />
                                        ) : (
                                            <Camera size={15} color="#ffffff" />
                                        )}
                                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#ffffff' }}>
                                            {pickupImageUrl
                                                ? (language === 'vi' ? 'Chụp lại' : 'Retake')
                                                : (language === 'vi' ? 'Chụp ảnh' : 'Take Photo')}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                                {!!pickupImageUrl && (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                        <Image
                                            source={{ uri: pickupImageUrl }}
                                            style={{ width: 56, height: 56, borderRadius: 10, backgroundColor: colors.surfaceContainer }}
                                        />
                                        <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#16a34a' }}>
                                            {language === 'vi'
                                                ? 'Đã sẵn sàng! Nhấn "Bắt đầu giao (B)" bên dưới.'
                                                : 'Photo ready! Tap "Start Delivery (B)" below.'}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        ) : (
                            <View
                                style={[
                                    {
                                        position: 'absolute',
                                        bottom: 12,
                                        left: 12,
                                        right: 12,
                                        backgroundColor: colors.surface,
                                        borderRadius: 16,
                                        paddingHorizontal: 14,
                                        paddingVertical: 10,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                    },
                                    shadows.card,
                                ]}
                            >
                                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                    {workStep === 'EN_ROUTE'
                                        ? (language === 'vi' ? `Cách điểm hẹn ${distanceKm} km (~${durationMin} phút)` : `${distanceKm} km (~${durationMin} mins)`)
                                        : workStep === 'ARRIVED'
                                        ? (language === 'vi' ? 'Đã có mặt tại điểm hẹn' : 'Arrived at location')
                                        : (language === 'vi' ? 'Đang thực hiện công việc' : 'Work in progress')}
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                                    <CheckCircle2 size={13} color="#10b981" />
                                    <Text style={{ fontSize: 11, color: '#10b981', fontWeight: '700' }}>
                                        {workStep === 'EN_ROUTE'
                                            ? (language === 'vi' ? 'Cập nhật vị trí trực tiếp mỗi 5 giây' : 'Updating live location every 5s')
                                            : workStep === 'ARRIVED'
                                            ? (language === 'vi' ? 'Sẵn sàng bắt đầu làm việc' : 'Ready to start work')
                                            : (language === 'vi' ? 'Đang tính giờ & thực hiện ca làm' : 'Currently working')}
                                    </Text>
                                </View>
                            </View>
                        )}
                    </View>
                )}

                {/* Bottom Sheet hiển thị ĐẦY ĐỦ tên, số điện thoại & địa chỉ khách hàng */}
                <View
                    style={[
                        {
                            padding: 20,
                            borderTopLeftRadius: 32,
                            borderTopRightRadius: 32,
                            backgroundColor: colors.surface,
                            borderTopWidth: 1,
                            borderColor: colors.border,
                            gap: 12,
                            zIndex: 10,
                        },
                        shadows.floating,
                    ]}
                >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                        <View style={{ flex: 1, gap: 6 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <User size={15} color={colors.secondary} />
                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, flex: 1 }}>
                                    {customerName}
                                </Text>
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Phone size={14} color="#16a34a" />
                                <Text style={{ fontSize: 13, fontWeight: '700', color: '#16a34a', flex: 1 }}>
                                    {customerPhone}
                                </Text>
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
                                <MapPin size={14} color={colors.textSecondary} style={{ marginTop: 2 }} />
                                <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1, lineHeight: 17 }}>
                                    {jobAddress}
                                </Text>
                            </View>
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={handleCallCustomer}
                            style={{
                                paddingHorizontal: 14,
                                paddingVertical: 10,
                                borderRadius: 14,
                                backgroundColor: '#dcfce7',
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                            }}
                        >
                            <Phone size={15} color="#16a34a" />
                            <Text style={{ fontSize: 13, fontWeight: '700', color: '#16a34a' }}>
                                {t('worker.callCustomerBtn')}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* Nút Hành động chính: BÁO ĐÃ ĐẾN NƠI -> BẮT ĐẦU LÀM -> HOÀN THÀNH & CHỤP ẢNH */}
                    <View style={{ gap: 8, marginBottom: 70 }}>
                        <TouchableOpacity
                            activeOpacity={0.88}
                            disabled={updatingStatus}
                            onPress={handleAdvanceStep}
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
                                colors={gradients.worker}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={{ paddingVertical: 14, alignItems: 'center', borderRadius: 16 }}
                            >
                                {updatingStatus ? (
                                    <ActivityIndicator color="#ffffff" />
                                ) : (
                                    <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800' }}>
                                        {workStep === 'EN_ROUTE'
                                            ? (isTransport
                                                ? (language === 'vi' ? 'ĐÃ ĐẾN ĐIỂM A' : 'ARRIVED AT A')
                                                : (language === 'vi' ? 'BÁO ĐÃ ĐẾN NƠI' : 'REPORT ARRIVAL'))
                                            : workStep === 'ARRIVED'
                                            ? (isTransport
                                                ? (language === 'vi' ? 'BẮT ĐẦU GIAO (B)' : 'START DELIVERY (B)')
                                                : (language === 'vi' ? 'BẮT ĐẦU LÀM VIỆC' : 'START WORKING'))
                                            : (language === 'vi' ? 'HOÀN THÀNH & CHỤP ẢNH' : 'FINISH & TAKE PHOTO')}
                                    </Text>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>

                        {/* Nút Hủy nhận đơn (chỉ cho phép khi đang di chuyển, bắt buộc chọn lý do) */}
                        {workStep === 'EN_ROUTE' && (
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => setShowCancelModal(true)}
                                style={{
                                    width: '100%',
                                    paddingVertical: 11,
                                    borderRadius: 14,
                                    backgroundColor: colors.surface,
                                    borderWidth: 1.5,
                                    borderColor: colors.error,
                                    alignItems: 'center',
                                }}
                            >
                                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.error }}>
                                    {language === 'vi' ? 'Hủy nhận đơn (Cần nêu lý do)' : 'Cancel Gig (Reason Required)'}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                {/* Modal Chọn Lý Do Hủy Nhận Đơn (Bắt buộc đối với Thợ) */}
                <Modal visible={showCancelModal} transparent animationType="slide">
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
                        <View
                            style={{
                                backgroundColor: colors.surface,
                                borderTopLeftRadius: 28,
                                borderTopRightRadius: 28,
                                padding: 22,
                                borderTopWidth: 1,
                                borderColor: colors.border,
                                gap: 12,
                            }}
                        >
                            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                {language === 'vi' ? 'Lý do bạn hủy nhận đơn?' : 'Why are you cancelling this gig?'}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                {language === 'vi'
                                    ? 'Vui lòng chọn lý do cụ thể để hệ thống thông báo tới khách hàng và điều phối thợ khác:'
                                    : 'Please select a reason so we can notify the client and reassign:'}
                            </Text>

                            <View style={{ gap: 8 }}>
                                {WORKER_CANCEL_REASONS.map((reason) => {
                                    const selected = selectedCancelReason === reason;
                                    return (
                                        <TouchableOpacity
                                            key={reason}
                                            activeOpacity={0.8}
                                            onPress={() => setSelectedCancelReason(reason)}
                                            style={{
                                                paddingHorizontal: 14,
                                                paddingVertical: 11,
                                                borderRadius: 12,
                                                backgroundColor: selected ? colors.error + '12' : colors.surfaceContainer,
                                                borderWidth: 1.5,
                                                borderColor: selected ? colors.error : colors.border,
                                            }}
                                        >
                                            <Text style={{ fontSize: 13, fontWeight: '700', color: selected ? colors.error : colors.text }}>
                                                {reason}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            {selectedCancelReason === 'Lý do khác' && (
                                <TextInput
                                    value={customCancelReason}
                                    onChangeText={setCustomCancelReason}
                                    placeholder={language === 'vi' ? 'Nhập lý do hủy đơn của bạn...' : 'Enter your reason...'}
                                    placeholderTextColor={colors.placeholder}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 12,
                                        borderRadius: 12,
                                        backgroundColor: colors.surfaceContainer,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        color: colors.text,
                                        fontSize: 13,
                                    }}
                                />
                            )}

                            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => setShowCancelModal(false)}
                                    style={{
                                        flex: 1,
                                        paddingVertical: 13,
                                        borderRadius: 14,
                                        backgroundColor: colors.surfaceContainer,
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                                        {t('common.back')}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    disabled={cancellingJob}
                                    onPress={handleConfirmWorkerCancel}
                                    style={{
                                        flex: 1,
                                        paddingVertical: 13,
                                        borderRadius: 14,
                                        backgroundColor: colors.error,
                                        alignItems: 'center',
                                    }}
                                >
                                    {cancellingJob ? (
                                        <ActivityIndicator color="#ffffff" size="small" />
                                    ) : (
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: '#ffffff' }}>
                                            {language === 'vi' ? 'Xác nhận hủy đơn' : 'Confirm Cancel'}
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>

                {/* Thanh menu cố định ở dưới */}
                <GlassBottomBar />
            </View>
        </SafeAreaView>
    );
}
