import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, AppState, Modal, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { Radar, Wallet, LogOut, Edit3, CheckSquare, Square, X } from 'lucide-react-native';
import GlassBottomBar from '../../components/GlassBottomBar';
import { useAuthStore } from '../../store/useAuthStore';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { JobFlashAPI } from '../../services/apiClient';
import { SocketClient } from '../../services/socketClient';
import { useJobTrackingStore } from '../../store/useJobTrackingStore';

const CATEGORY_LABELS: Record<string, { vi: string; en: string }> = {
    'van-chuyen': { vi: 'Vận chuyển', en: 'Delivery' },
    've-sinh-don-dep': { vi: 'Vệ sinh', en: 'Cleaning' },
    'viec-nang': { vi: 'Việc nặng', en: 'Heavy Lifting' },
    'sua-chua': { vi: 'Sửa chữa', en: 'Repairs' },
    'phuc-vu': { vi: 'Phục vụ', en: 'Service' },
    'cham-soc': { vi: 'Chăm sóc', en: 'Caregiving' },
    'chuyen-mon': { vi: 'Chuyên môn', en: 'Technical' },
    'khac': { vi: 'Việc khác', en: 'Others' },
};

export default function WorkerHomeScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{ justCompleted?: string }>();
    const currentUser = useAuthStore((state) => state.user);
    const logout = useAuthStore((state) => state.logout);
    const { colors, gradients, shadows } = useAppTheme();
    const { t, language } = useI18n();
    const [workerOnline, setWorkerOnline] = useState<boolean>(
        currentUser?.workerProfile?.isOnline ?? true
    );
    const [showPostJobModal, setShowPostJobModal] = useState(false);

    useEffect(() => {
        if (params.justCompleted === '1') {
            setShowPostJobModal(true);
            router.setParams({ justCompleted: undefined } as any);
        }
    }, [params.justCompleted]);

    const applyWorkerOnlineChoice = (next: boolean) => {
        setWorkerOnline(next);
        const token = useAuthStore.getState().token;
        if (currentUser && token) {
            useAuthStore.getState().setAuth(token, {
                ...currentUser,
                workerProfile: {
                    ...currentUser.workerProfile,
                    isOnline: next,
                },
            });
        }
        syncWorkerOnlineStatus(next);
        setShowPostJobModal(false);
    };
    const workerOnlineRef = useRef(workerOnline);
    const [todayEarnings, setTodayEarnings] = useState(0);
    const [todayJobsCount, setTodayJobsCount] = useState(0);
    const [todayCommission, setTodayCommission] = useState(0);
    const [showCategoriesModal, setShowCategoriesModal] = useState(false);
    const [selectedCategories, setSelectedCategories] = useState<string[]>(
        Array.isArray(currentUser?.workerProfile?.preferredCategories)
            ? currentUser.workerProfile.preferredCategories
            : []
    );
    const [savingCategories, setSavingCategories] = useState(false);

    const handleOpenCategoriesModal = () => {
        setSelectedCategories(
            Array.isArray(currentUser?.workerProfile?.preferredCategories)
                ? currentUser.workerProfile.preferredCategories
                : []
        );
        setShowCategoriesModal(true);
    };

    const toggleCategory = (catId: string) => {
        setSelectedCategories((prev) =>
            prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
        );
    };

    const handleSaveCategories = async () => {
        if (selectedCategories.length === 0) {
            Alert.alert(
                t('common.error'),
                language === 'vi' ? 'Vui lòng chọn ít nhất 1 ngành nghề nhận việc.' : 'Please select at least 1 category.'
            );
            return;
        }
        setSavingCategories(true);
        try {
            await JobFlashAPI.users.updateWorkerProfile({ preferredCategories: selectedCategories });
            const token = useAuthStore.getState().token;
            if (currentUser && token) {
                useAuthStore.getState().setAuth(token, {
                    ...currentUser,
                    workerProfile: {
                        ...currentUser.workerProfile,
                        preferredCategories: selectedCategories,
                    },
                });
            }
            setShowCategoriesModal(false);
        } catch (err: any) {
            Alert.alert(
                t('common.error'),
                err?.message || (language === 'vi' ? 'Không thể cập nhật ngành nghề.' : 'Failed to update categories.')
            );
        } finally {
            setSavingCategories(false);
        }
    };

    useEffect(() => {
        workerOnlineRef.current = workerOnline;
    }, [workerOnline]);

    // Ràng buộc bảo mật & An toàn: Thợ phải có đủ CCCD 2 mặt, ngành nghề ưu tiên và giấy tờ xe (nếu chọn Vận chuyển)
    useEffect(() => {
        const wp = currentUser?.workerProfile;
        const hasWorkerCCCD = Platform.OS === 'web' || Boolean(wp?.idCardFrontUrl && wp?.idCardBackUrl);
        const hasCategories = Array.isArray(wp?.preferredCategories) && wp.preferredCategories.length > 0;
        const needsTransport = wp?.preferredCategories?.includes('van-chuyen');
        const hasTransportDocs =
            Platform.OS === 'web' ||
            !needsTransport ||
            Boolean(
                wp?.driverLicenseType &&
                    wp?.driverLicenseNumber &&
                    wp?.driverLicenseFrontUrl &&
                    wp?.driverLicenseBackUrl &&
                    wp?.vehiclePlateNumber &&
                    wp?.vehicleRegFrontUrl &&
                    wp?.vehicleRegBackUrl
            );
        const needsSpecialist = wp?.preferredCategories?.includes('chuyen-mon');
        const hasSpecialistDocs =
            Platform.OS === 'web' ||
            !needsSpecialist ||
            Boolean(Array.isArray(wp?.skills) && wp.skills.length > 0 && wp?.specialistBio && wp?.specialistCertUrl);

        if (!hasWorkerCCCD || !hasCategories || !hasTransportDocs || !hasSpecialistDocs) {
            Alert.alert(
                language === 'vi' ? 'Hoàn thiện hồ sơ Thợ' : 'Complete Worker Profile',
                language === 'vi'
                    ? 'Để bảo đảm quyền lợi và nhận việc phù hợp, Đối tác thợ cần hoàn tất CCCD 2 mặt, chọn ngành nghề ưu tiên và giấy tờ xe (nếu chạy Vận chuyển).'
                    : 'Worker partners must complete ID card, preferred categories, and vehicle documents (if delivery) before accepting gigs.',
                [
                    {
                        text: language === 'vi' ? 'Để sau' : 'Later',
                        style: 'cancel',
                    },
                    {
                        text: language === 'vi' ? 'Cập nhật ngay' : 'Update Now',
                        onPress: () => router.push('/(auth)/profile-setup'),
                    },
                ]
            );
        }
    }, [currentUser]);

    // Đăng ký Expo Push Token an toàn để nhận nổ cuốc kể cả khi thu nhỏ app
    useEffect(() => {
        if (!currentUser?.id) return;
        (async () => {
            try {
                const Notifications = require('expo-notifications');
                const { status } = await Notifications.requestPermissionsAsync();
                if (status !== 'granted') return;
                const tokenRes = await Notifications.getExpoPushTokenAsync();
                if (tokenRes?.data) {
                    await JobFlashAPI.users.savePushToken(tokenRes.data);
                }
            } catch {
                // Bỏ qua nếu môi trường chưa cài expo-notifications hoặc chạy trên simulator
            }
        })();
    }, [currentUser?.id]);

    // Đồng bộ vị trí GPS & trạng thái Online lên Socket để sẵn sàng nhận nổ cuốc
    const syncWorkerOnlineStatus = useCallback(async (online: boolean) => {
        if (!currentUser?.id) return;
        let lat = currentUser?.workerProfile?.latitude;
        let lng = currentUser?.workerProfile?.longitude;

        try {
            if (Platform.OS === 'web') {
                if (typeof navigator !== 'undefined' && navigator.geolocation) {
                    await new Promise<void>((resolve) => {
                        navigator.geolocation.getCurrentPosition(
                            (pos) => {
                                lat = pos.coords.latitude;
                                lng = pos.coords.longitude;
                                resolve();
                            },
                            () => resolve(),
                            { timeout: 3000 }
                        );
                    });
                }
                if (lat == null || lng == null) {
                    lat = 10.7769;
                    lng = 106.7009;
                }
            } else {
                const { status } = await Location.getForegroundPermissionsAsync();
                if (status === 'granted') {
                    const loc = await Location.getLastKnownPositionAsync();
                    if (loc) {
                        lat = loc.coords.latitude;
                        lng = loc.coords.longitude;
                    }
                }
            }
        } catch {
            // fallback dùng tọa độ trong hồ sơ
        }

        await JobFlashAPI.users.toggleWorkerOnline(online, lat, lng).catch(() => {});

        if (online) {
            SocketClient.emit('worker:register_online', {
                workerId: currentUser.id,
                lat,
                lng,
            });
        } else {
            SocketClient.emit('worker:go_offline', currentUser.id);
        }
    }, [currentUser?.id]);

    useEffect(() => {
        syncWorkerOnlineStatus(workerOnline);
        const offConnect = SocketClient.on('connect', () => {
            if (workerOnlineRef.current) {
                syncWorkerOnlineStatus(true);
            }
        });
        return () => offConnect();
    }, [workerOnline, syncWorkerOnlineStatus]);

    // Tắt app / đưa app ra nền (Mobile) -> tự động chuyển Tạm nghỉ; trên Web giữ Online khi chuyển tab test
    useEffect(() => {
        if (Platform.OS === 'web') return;
        const sub = AppState.addEventListener('change', (nextState) => {
            if (nextState === 'background' || nextState === 'inactive') {
                syncWorkerOnlineStatus(false);
            } else if (nextState === 'active' && workerOnlineRef.current) {
                syncWorkerOnlineStatus(true);
            }
        });
        return () => sub.remove();
    }, [syncWorkerOnlineStatus]);

    // Lấy thu nhập hôm nay thật từ Backend mỗi khi màn hình được focus
    useFocusEffect(
        useCallback(() => {
            if (!currentUser?.id) return;
            JobFlashAPI.wallet
                .getMyWallet()
                .then((data) => {
                    if (!data) return;
                    setTodayEarnings(Number(data.todayEarnings || 0));
                    setTodayJobsCount(Number(data.todayJobsCount || 0));
                    setTodayCommission(Number(data.todayCommission || 0));
                })
                .catch(() => {});
        }, [currentUser?.id])
    );

    // Khôi phục ca làm việc đang dở dang từ Database nếu thợ reload / mở lại app
    useEffect(() => {
        if (!currentUser?.id) return;
        JobFlashAPI.jobs
            .getMyActiveJob()
            .then((res) => {
                const a = res?.workerAssignment;
                if (a && a.job) {
                    const assignmentParams = {
                        jobId: a.job.id,
                        assignmentId: a.id,
                        title: a.job.title,
                        category: a.job.category || 'khac',
                        address: a.job.address,
                        description: a.job.description || '',
                        wagePerWorker: String(a.job.wagePerWorker || 0),
                        requesterName: a.job.requester?.fullName || '',
                        requesterPhone: a.job.requester?.phone || '',
                        jobLat: a.job.latitude ? String(a.job.latitude) : '',
                        jobLng: a.job.longitude ? String(a.job.longitude) : '',
                        initialStatus: a.status,
                        startedAt: a.startedAt ? new Date(a.startedAt).getTime() : undefined,
                    };
                    useJobTrackingStore.getState().setActiveWorkerAssignment(assignmentParams);
                    router.replace({
                        pathname: '/(worker)/onduty',
                        params: assignmentParams,
                    });
                } else {
                    useJobTrackingStore.getState().setActiveWorkerAssignment(null);
                }
            })
            .catch(() => {});
    }, [currentUser?.id]);

    const shownJobIdsRef = useRef<Set<string>>(new Set());

    // Lắng nghe sự kiện nổ đơn Realtime qua Socket.io + Polling dự phòng trên Web
    useEffect(() => {
        if (!workerOnline || !currentUser?.id) return;

        const openJobAlert = (job: any) => {
            if (!job?.id) return;
            if (useJobTrackingStore.getState().activeWorkerAssignment) return;
            if (shownJobIdsRef.current.has(job.id)) return;
            shownJobIdsRef.current.add(job.id);
            router.push({
                pathname: '/(worker)/alert',
                params: {
                    jobId: job.id,
                    title: job.title,
                    category: job.category,
                    address: job.address,
                    description: job.description || '',
                    paymentMethod: job.paymentMethod || 'CASH',
                    workersNeeded: String(job.workersNeeded || 1),
                    requesterName: job.requester?.fullName || '',
                    wagePerWorker: String(job.wagePerWorker || 0),
                    wageType: job.wageType || 'PACKAGE',
                    distanceMeters: job.distanceMeters ? String(job.distanceMeters) : '',
                    jobLat: job.latitude ? String(job.latitude) : '',
                    jobLng: job.longitude ? String(job.longitude) : '',
                },
            });
        };

        const offNewJob = SocketClient.on('worker:new_job', openJobAlert);

        // Trên Web: polling dự phòng mỗi 3s (bán kính rộng 5000km để demo PC + Điện thoại khác vị trí GPS)
        const webPollTimer =
            Platform.OS === 'web'
                ? setInterval(() => {
                      if (useJobTrackingStore.getState().activeWorkerAssignment) return;
                      JobFlashAPI.jobs
                          .getAvailableJobs(undefined, undefined, 5000)
                          .then((list) => {
                              if (Array.isArray(list) && list.length > 0) {
                                  openJobAlert(list[0]);
                              }
                          })
                          .catch(() => {});
                  }, 3000)
                : null;

        return () => {
            offNewJob();
            if (webPollTimer) clearInterval(webPollTimer);
        };
    }, [workerOnline, currentUser?.id]);

    const handleLogout = () => {
        Alert.alert(
            language === 'vi' ? 'Đăng xuất tài khoản' : 'Log Out',
            language === 'vi' ? 'Bạn có muốn đăng xuất khỏi ứng dụng không?' : 'Do you want to log out?',
            [
                { text: t('common.cancel'), style: 'cancel' },
                {
                    text: language === 'vi' ? 'Đăng xuất' : 'Log Out',
                    style: 'destructive',
                    onPress: async () => {
                        await syncWorkerOnlineStatus(false);
                        logout();
                        router.replace('/(auth)/role-select');
                    },
                },
            ]
        );
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <View style={{ flex: 1, position: 'relative' }}>
                <ScrollView contentContainerStyle={{ paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
                    {/* Header Coral-Rose Gradient */}
                    <LinearGradient
                        colors={gradients.worker}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={[
                            {
                                paddingHorizontal: 24,
                                paddingTop: 20,
                                paddingBottom: 28,
                                borderBottomLeftRadius: 36,
                                borderBottomRightRadius: 36,
                            },
                            shadows.card,
                        ]}
                    >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text style={{ color: '#ffe4e6', fontSize: 13, fontWeight: '600' }}>
                                    {language === 'vi' ? 'Đối tác thợ:' : 'Partner:'}
                                </Text>
                                <Text style={{ color: '#ffffff', fontSize: 20, fontWeight: '800' }} numberOfLines={1}>
                                    {currentUser?.fullName && currentUser.fullName !== 'Người dùng mới'
                                        ? currentUser.fullName
                                        : (language === 'vi' ? 'Đối tác thợ' : 'Worker Partner')}
                                </Text>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                {/* Nút bật/tắt nhận việc */}
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => {
                                        const next = !workerOnline;
                                        setWorkerOnline(next);
                                        const token = useAuthStore.getState().token;
                                        if (currentUser && token) {
                                            useAuthStore.getState().setAuth(token, {
                                                ...currentUser,
                                                workerProfile: {
                                                    ...currentUser.workerProfile,
                                                    isOnline: next,
                                                },
                                            });
                                        }
                                    }}
                                    style={{
                                        paddingHorizontal: 12,
                                        paddingVertical: 7,
                                        borderRadius: 9999,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 6,
                                        backgroundColor: workerOnline ? '#10b981' : 'rgba(255,255,255,0.2)',
                                        borderWidth: 1,
                                        borderColor: workerOnline ? '#059669' : 'rgba(255,255,255,0.3)',
                                    }}
                                >
                                    <View
                                        style={{
                                            width: 8,
                                            height: 8,
                                            borderRadius: 4,
                                            backgroundColor: '#ffffff',
                                        }}
                                    />
                                    <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>
                                        {workerOnline ? (language === 'vi' ? 'SẴN SÀNG' : 'ONLINE') : (language === 'vi' ? 'TẠM NGHỈ' : 'OFFLINE')}
                                    </Text>
                                </TouchableOpacity>

                                {/* Nút Đăng xuất */}
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={handleLogout}
                                    style={{
                                        width: 36,
                                        height: 36,
                                        borderRadius: 18,
                                        backgroundColor: 'rgba(255,255,255,0.2)',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        borderWidth: 1,
                                        borderColor: 'rgba(255,255,255,0.3)',
                                    }}
                                >
                                    <LogOut size={16} color="#ffffff" />
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Thẻ thu nhập hôm nay */}
                        <View
                            style={[
                                {
                                    marginTop: 20,
                                    padding: 18,
                                    borderRadius: 22,
                                    backgroundColor: colors.surface,
                                    flexDirection: 'row',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                },
                                shadows.card,
                            ]}
                        >
                            <View style={{ flex: 1, paddingRight: 10 }}>
                                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                    {t('worker.todayEarnings')}
                                </Text>
                                <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text, marginTop: 2 }}>
                                    {todayEarnings.toLocaleString('vi-VN')} {t('common.currency')}
                                </Text>
                                <Text style={{ fontSize: 11, color: '#16a34a', fontWeight: '700', marginTop: 4 }}>
                                    {language === 'vi'
                                        ? `${todayJobsCount} ca hoàn thành • Phí 10%: ${todayCommission.toLocaleString('vi-VN')}đ`
                                        : `${todayJobsCount} finished • 10% Fee: ${todayCommission.toLocaleString('vi-VN')}đ`}
                                </Text>
                            </View>

                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => router.push('/(worker)/wallet')}
                                style={{
                                    paddingHorizontal: 14,
                                    paddingVertical: 10,
                                    borderRadius: 14,
                                    backgroundColor: colors.surfaceContainer,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                }}
                            >
                                <Wallet size={16} color={colors.secondary} />
                                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.secondary }}>
                                    {language === 'vi' ? 'Ví tiền' : 'Wallet'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </LinearGradient>

                    {/* Khối trạng thái Nhận việc gần nhất */}
                    <View style={{ paddingHorizontal: 16, marginTop: 20, gap: 14 }}>
                        <View
                            style={[
                                {
                                    padding: 20,
                                    borderRadius: 22,
                                    backgroundColor: colors.surface,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 16,
                                },
                                shadows.card,
                            ]}
                        >
                            <View
                                style={{
                                    width: 48,
                                    height: 48,
                                    borderRadius: 16,
                                    backgroundColor: colors.surfaceContainer,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Radar size={24} color={colors.secondary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, flex: 1 }}>
                                        {workerOnline
                                            ? (language === 'vi' ? 'Đang sẵn sàng kết nối việc' : 'Listening for Near Gigs')
                                            : (language === 'vi' ? 'Đang tạm nghỉ nhận việc' : 'Currently Offline')}
                                    </Text>
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={handleOpenCategoriesModal}
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 4,
                                            paddingHorizontal: 9,
                                            paddingVertical: 5,
                                            borderRadius: 10,
                                            backgroundColor: colors.secondary + '15',
                                        }}
                                    >
                                        <Edit3 size={12} color={colors.secondary} />
                                        <Text style={{ fontSize: 11, fontWeight: '800', color: colors.secondary }}>
                                            {language === 'vi' ? 'Chỉnh sửa' : 'Edit'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 3, lineHeight: 18 }}>
                                    {workerOnline
                                        ? (language === 'vi' ? 'Ưu tiên thông báo ngay khi có việc phù hợp trong bán kính 15km quanh bạn.' : 'Prioritizing matching gigs within 15km.')
                                        : (language === 'vi' ? 'Bật trạng thái Sẵn sàng ở góc trên để nhận thông báo việc mới.' : 'Turn on Online mode above to receive gigs.')}
                                </Text>
                                {Array.isArray(currentUser?.workerProfile?.preferredCategories) &&
                                    currentUser.workerProfile.preferredCategories.length > 0 && (
                                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                                            {currentUser.workerProfile.preferredCategories.map((catId: string) => (
                                                <View
                                                    key={catId}
                                                    style={{
                                                        paddingHorizontal: 8,
                                                        paddingVertical: 3,
                                                        borderRadius: 8,
                                                        backgroundColor: colors.secondary + '15',
                                                    }}
                                                >
                                                    <Text style={{ fontSize: 10, fontWeight: '700', color: colors.secondary }}>
                                                        {CATEGORY_LABELS[catId]?.[language === 'vi' ? 'vi' : 'en'] || catId}
                                                    </Text>
                                                </View>
                                            ))}
                                        </View>
                                    )}
                            </View>
                        </View>

                        {/* Trạng thái chờ nổ cuốc Realtime */}
                        <View
                            style={{
                                padding: 20,
                                borderRadius: 22,
                                backgroundColor: colors.surfaceContainer,
                                borderWidth: 1.5,
                                borderColor: colors.border,
                                alignItems: 'center',
                                gap: 10,
                            }}
                        >
                            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                {workerOnline
                                    ? (language === 'vi' ? 'Đang chờ cuốc việc mới...' : 'Waiting for incoming gig alerts...')
                                    : (language === 'vi' ? 'Bạn đang ở chế độ Tạm nghỉ' : 'You are currently offline')}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center', lineHeight: 18 }}>
                                {language === 'vi'
                                    ? 'Ngay khi có khách hàng đăng việc phù hợp gần bạn, màn hình nổ cuốc 30s sẽ tự động bật lên.'
                                    : 'A 30s gig alert will pop up automatically when a matching job is posted nearby.'}
                            </Text>
                        </View>
                    </View>
                </ScrollView>

                {/* Floating Bottom Navigation */}
                <GlassBottomBar />

                {/* Modal chỉnh sửa ngành nghề nhận việc */}
                <Modal visible={showCategoriesModal} transparent animationType="slide" onRequestClose={() => setShowCategoriesModal(false)}>
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
                        <View
                            style={{
                                backgroundColor: colors.surface,
                                borderTopLeftRadius: 28,
                                borderTopRightRadius: 28,
                                padding: 20,
                                maxHeight: '80%',
                                overflow: 'hidden',
                                gap: 12,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text, flex: 1 }}>
                                    {language === 'vi' ? 'Chỉnh sửa ngành nghề nhận việc' : 'Edit Preferred Categories'}
                                </Text>
                                <TouchableOpacity
                                    onPress={() => setShowCategoriesModal(false)}
                                    style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                                >
                                    <X size={18} color={colors.text} />
                                </TouchableOpacity>
                            </View>

                            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator={false}>
                                <View style={{ gap: 8, paddingBottom: 8 }}>
                                    {Object.entries(CATEGORY_LABELS).map(([catId, label]) => {
                                        const checked = selectedCategories.includes(catId);
                                        return (
                                            <TouchableOpacity
                                                key={catId}
                                                activeOpacity={0.8}
                                                onPress={() => toggleCategory(catId)}
                                                style={{
                                                    paddingHorizontal: 14,
                                                    paddingVertical: 12,
                                                    borderRadius: 14,
                                                    backgroundColor: checked ? colors.secondary + '15' : colors.surfaceContainer,
                                                    borderWidth: 1.5,
                                                    borderColor: checked ? colors.secondary : colors.border,
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    gap: 10,
                                                }}
                                            >
                                                {checked ? (
                                                    <CheckSquare size={18} color={colors.secondary} />
                                                ) : (
                                                    <Square size={18} color={colors.textSecondary} />
                                                )}
                                                <Text style={{ fontSize: 14, fontWeight: '700', color: checked ? colors.secondary : colors.text }}>
                                                    {language === 'vi' ? label.vi : label.en}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </ScrollView>

                            <TouchableOpacity
                                activeOpacity={0.88}
                                disabled={savingCategories}
                                onPress={handleSaveCategories}
                                style={{
                                    paddingVertical: 14,
                                    borderRadius: 14,
                                    backgroundColor: colors.secondary,
                                    alignItems: 'center',
                                }}
                            >
                                {savingCategories ? (
                                    <ActivityIndicator color="#ffffff" />
                                ) : (
                                    <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '800' }}>
                                        {language === 'vi' ? 'Lưu ngành nghề' : 'Save Categories'}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                {/* Modal hỏi Thợ muốn Làm tiếp hay Tạm nghỉ sau khi hoàn thành đơn */}
                <Modal
                    visible={showPostJobModal}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setShowPostJobModal(false)}
                >
                    <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
                        <View
                            style={{
                                width: '100%',
                                maxWidth: 400,
                                backgroundColor: colors.surface,
                                borderRadius: 24,
                                padding: 22,
                                borderWidth: 1,
                                borderColor: colors.border,
                            }}
                        >
                            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#dcfce7', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 12 }}>
                                <Radar size={26} color="#16a34a" />
                            </View>
                            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: 6 }}>
                                {language === 'vi' ? 'Hoàn thành đơn hàng!' : 'Job Completed!'}
                            </Text>
                            <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 19, marginBottom: 20 }}>
                                {language === 'vi'
                                    ? 'Bạn muốn tiếp tục bật nhận đơn mới ngay hay chuyển sang trạng thái tạm nghỉ?'
                                    : 'Would you like to stay online for new gigs or take a break?'}
                            </Text>

                            <View style={{ gap: 10 }}>
                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    onPress={() => applyWorkerOnlineChoice(true)}
                                    style={{
                                        paddingVertical: 14,
                                        borderRadius: 14,
                                        backgroundColor: '#10b981',
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '800' }}>
                                        {language === 'vi' ? 'Làm tiếp (Bật nhận đơn)' : 'Continue Working (Go Online)'}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => applyWorkerOnlineChoice(false)}
                                    style={{
                                        paddingVertical: 13,
                                        borderRadius: 14,
                                        backgroundColor: colors.surfaceContainer,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ color: colors.textSecondary, fontSize: 14, fontWeight: '700' }}>
                                        {language === 'vi' ? 'Tạm nghỉ' : 'Take a Break (Offline)'}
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
