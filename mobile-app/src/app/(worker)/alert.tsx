import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, TouchableOpacity, Alert, ActivityIndicator, ScrollView, Modal, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Zap, Clock, MapPin, FileText, User, Users, Wallet, X } from 'lucide-react-native';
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

const CATEGORY_DEFAULT_SCOPE: Record<string, { vi: string; en: string }> = {
    'van-chuyen': {
        vi: 'Nhận hàng tại Điểm A (chụp ảnh đối soát), vận chuyển an toàn và bàn giao tại Điểm B.',
        en: 'Pick up cargo at Point A (with photo), deliver safely and hand over at Point B.',
    },
    've-sinh-don-dep': {
        vi: 'Dọn dẹp vệ sinh không gian, lau chùi bề mặt và thu gom rác theo yêu cầu của khách.',
        en: 'Clean requested rooms/areas, wipe surfaces, and dispose of waste.',
    },
    'viec-nang': {
        vi: 'Bốc xếp, khuân vác, di dời hàng hóa hoặc đồ đạc đúng vị trí khách hàng yêu cầu.',
        en: 'Lift, load, and move heavy items to the requested locations.',
    },
    'sua-chua': {
        vi: 'Kiểm tra sự cố, sửa chữa / thay thế thiết bị điện nước hoặc đồ dùng gia đình.',
        en: 'Inspect and repair electrical, plumbing, or household equipment.',
    },
    'phuc-vu': {
        vi: 'Hỗ trợ phục vụ, bưng bê, sắp xếp bàn ghế hoặc tiếp đón khách tại sự kiện / quán.',
        en: 'Serve guests, arrange tables/chairs, and support event or venue operations.',
    },
    'cham-soc': {
        vi: 'Hỗ trợ chăm sóc, trông nom và giúp đỡ sinh hoạt theo nhu cầu của gia đình.',
        en: 'Provide care, supervision, and daily assistance as requested.',
    },
    'chuyen-mon': {
        vi: 'Thực hiện công việc kỹ thuật / lắp đặt chuyên môn theo đúng yêu cầu khách hàng.',
        en: 'Perform technical installation or specialized work per client specs.',
    },
    'khac': {
        vi: 'Thực hiện công việc trực tiếp theo trao đổi và hướng dẫn của người thuê tại điểm hẹn.',
        en: 'Complete tasks as instructed by the client on site.',
    },
};

const JOB_ALERT_AUDIO = require('../../../assets/audio/thong_bao_roi_job_kia_30s.mp3');

export default function WorkerAlertScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{
        jobId?: string;
        title?: string;
        category?: string;
        address?: string;
        description?: string;
        paymentMethod?: string;
        workersNeeded?: string;
        requesterName?: string;
        wagePerWorker?: string;
        wageType?: string;
        distanceMeters?: string;
        jobLat?: string;
        jobLng?: string;
    }>();

    const { colors, gradients, shadows } = useAppTheme();
    const { t, language } = useI18n();
    const [secondsLeft, setSecondsLeft] = useState(30);
    const [accepting, setAccepting] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);

    const webAudioRef = useRef<any>(null);
    const nativeSoundRef = useRef<any>(null);

    const stopAlertSound = useCallback(() => {
        try {
            if (webAudioRef.current) {
                webAudioRef.current.pause();
                webAudioRef.current.currentTime = 0;
                webAudioRef.current = null;
            }
        } catch {}
        try {
            if (nativeSoundRef.current) {
                const s = nativeSoundRef.current;
                nativeSoundRef.current = null;
                s.stopAsync?.().then(() => s.unloadAsync?.()).catch(() => {});
            }
        } catch {}
    }, []);

    // Phát âm thanh thông báo nổ cuốc khi vào màn hình, tự tắt khi unmount
    useEffect(() => {
        let mounted = true;
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
            try {
                const src =
                    typeof JOB_ALERT_AUDIO === 'string'
                        ? JOB_ALERT_AUDIO
                        : JOB_ALERT_AUDIO?.uri || JOB_ALERT_AUDIO?.default;
                if (src) {
                    const audio = new window.Audio(src);
                    audio.loop = true;
                    webAudioRef.current = audio;
                    audio.play().catch(() => {});
                }
            } catch {}
        } else {
            (async () => {
                try {
                    const expoAv = require('expo-av');
                    if (expoAv?.Audio && mounted) {
                        const { sound } = await expoAv.Audio.Sound.createAsync(JOB_ALERT_AUDIO, {
                            shouldPlay: true,
                            isLooping: true,
                        });
                        if (mounted) {
                            nativeSoundRef.current = sound;
                        } else {
                            sound.stopAsync().then(() => sound.unloadAsync()).catch(() => {});
                        }
                    }
                } catch {}
            })();
        }

        return () => {
            mounted = false;
            stopAlertSound();
        };
    }, [stopAlertSound]);

    const jobTitle = params.title || 'Bốc xếp bàn ghế tiệc cưới';
    const jobAddress = params.address || 'White Palace Phú Nhuận';
    const wage = Number(params.wagePerWorker) || 350000;
    const fee = Math.round(wage * 0.1);
    const netEarnings = wage - fee;
    const distKm = params.distanceMeters ? (Number(params.distanceMeters) / 1000).toFixed(1) : '1.8';
    const isHourly = params.wageType === 'HOURLY';
    const workersNeeded = Number(params.workersNeeded) || 1;
    const catLabel = CATEGORY_LABELS[params.category || '']?.[language === 'vi' ? 'vi' : 'en'] || params.category || '';
    const detailLines = (params.description || '')
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);

    // Kiểm tra thông tin khuyến mãi do JobFlash tài trợ
    const voucherMatch = (params.description || '').match(/\[Khuyến mãi\]:\s*([^\(]+)\(-(\d+)đ/);
    const hasVoucher = Boolean(voucherMatch);
    const voucherLabel = voucherMatch ? voucherMatch[1].trim() : '';
    const voucherDiscountAmount = voucherMatch ? parseInt(voucherMatch[2], 10) : 0;

    const paymentLabel =
        params.paymentMethod?.toUpperCase().includes('WALLET')
            ? (language === 'vi' ? 'Ví JobFlash' : 'JobFlash Wallet')
            : params.paymentMethod?.toUpperCase().includes('CARD')
            ? (language === 'vi' ? 'Thẻ / Chuyển khoản' : 'Card / Transfer')
            : (language === 'vi' ? 'Tiền mặt' : 'Cash');

    useEffect(() => {
        if (secondsLeft <= 0) {
            stopAlertSound();
            router.replace('/(worker)');
            return;
        }
        const timer = setInterval(() => {
            setSecondsLeft((prev) => prev - 1);
        }, 1000);
        return () => clearInterval(timer);
    }, [secondsLeft, stopAlertSound]);

    // Tự động đóng màn hình nổ đơn ngay nếu khách hàng hủy đơn
    useEffect(() => {
        if (!params.jobId) return;
        const offCancelled = SocketClient.on('job:cancelled', (data: { jobId?: string; reason?: string }) => {
            if (data?.jobId === params.jobId) {
                stopAlertSound();
                const cancelReasonText = data?.reason || 'Yêu cầu tìm thợ này đã bị hủy bởi hệ thống.';
                Alert.alert(
                    language === 'vi' ? 'Đơn đã được hủy' : 'Gig Cancelled',
                    language === 'vi'
                        ? `Thông báo hủy đơn:\n"${cancelReasonText}"`
                        : `Cancellation notice:\n"${cancelReasonText}"`,
                    [{ text: 'OK', onPress: () => router.replace('/(worker)') }]
                );
            }
        });
        return () => offCancelled();
    }, [params.jobId, stopAlertSound]);

    const handleAcceptJob = async () => {
        stopAlertSound();
        if (!params.jobId) {
            router.replace('/(worker)/onduty');
            return;
        }

        setAccepting(true);
        try {
            const res = await JobFlashAPI.jobs.acceptJob(params.jobId);
            const assignmentParams = {
                jobId: params.jobId,
                assignmentId: res?.assignment?.id || '',
                title: res?.job?.title || jobTitle,
                category: params.category || res?.job?.category || 'khac',
                address: res?.job?.address || jobAddress,
                wagePerWorker: String(res?.job?.wagePerWorker || wage),
                requesterName: res?.job?.requester?.fullName || '',
                requesterPhone: res?.job?.requester?.phone || '',
                description: params.description || res?.job?.description || '',
                jobLat: params.jobLat || (res?.job?.latitude ? String(res.job.latitude) : ''),
                jobLng: params.jobLng || (res?.job?.longitude ? String(res.job.longitude) : ''),
                paymentMethod: res?.job?.paymentMethod || params.paymentMethod || 'CASH',
                status: 'ASSIGNED',
            };
            useJobTrackingStore.getState().setActiveWorkerAssignment(assignmentParams);
            router.replace({
                pathname: '/(worker)/onduty',
                params: assignmentParams,
            });
        } catch (err: any) {
            Alert.alert(
                language === 'vi' ? 'Không thể nhận việc' : 'Cannot Accept Gig',
                err?.message || (language === 'vi' ? 'Đơn này vừa có thợ khác nhận hoặc đã bị hủy.' : 'This gig is no longer available.'),
                [{ text: 'OK', onPress: () => router.replace('/(worker)') }]
            );
        } finally {
            setAccepting(false);
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.75)', justifyContent: 'space-between', padding: 20 }}>
            {/* Top Bar with Back Button */}
            <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                    stopAlertSound();
                    if (router.canGoBack()) {
                        router.back();
                    } else {
                        router.replace('/(worker)');
                    }
                }}
                style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255, 255, 255, 0.2)', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
                <ArrowLeft size={20} color="#ffffff" />
            </TouchableOpacity>

            {/* Card thông báo nổi bật */}
            <View
                style={[
                    {
                        padding: 24,
                        borderRadius: 32,
                        backgroundColor: colors.surface,
                        borderWidth: 2,
                        borderColor: colors.secondary,
                        gap: 16,
                    },
                    shadows.floating,
                ]}
            >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.secondary }} />
                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.secondary, letterSpacing: 0.5 }}>
                            {t('worker.newJobAlert')}
                        </Text>
                        {catLabel ? (
                            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: colors.secondary + '18' }}>
                                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.secondary }}>{catLabel}</Text>
                            </View>
                        ) : null}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999, backgroundColor: secondsLeft <= 10 ? '#fef2f2' : colors.surfaceContainer }}>
                        <Clock size={13} color={secondsLeft <= 10 ? '#ef4444' : colors.textSecondary} />
                        <Text style={{ fontSize: 12, fontWeight: '800', color: secondsLeft <= 10 ? '#ef4444' : colors.textSecondary }}>
                            {secondsLeft}s
                        </Text>
                    </View>
                </View>

                <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 19, fontWeight: '800', color: colors.text }}>
                        {jobTitle}
                    </Text>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                        {params.requesterName ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                <User size={13} color={colors.textSecondary} />
                                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>
                                    {params.requesterName}
                                </Text>
                            </View>
                        ) : null}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Users size={13} color={colors.textSecondary} />
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>
                                {language === 'vi' ? `Cần ${workersNeeded} thợ` : `${workersNeeded} worker(s)`}
                            </Text>
                        </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 2 }}>
                        <MapPin size={14} color={colors.secondary} style={{ marginTop: 2 }} />
                        <Text style={{ fontSize: 13, color: colors.secondary, fontWeight: '700', flex: 1, lineHeight: 18 }}>
                            {language === 'vi' ? `Cách bạn ${distKm}km • ${jobAddress}` : `${distKm}km away • ${jobAddress}`}
                        </Text>
                    </View>
                </View>

                {/* Chi tiết công việc cần làm (Luôn hiển thị rõ ràng) */}
                <View
                    style={{
                        flex: 1,
                        marginVertical: 8,
                        padding: 14,
                        borderRadius: 18,
                        backgroundColor: colors.surfaceContainer,
                        borderWidth: 1,
                        borderColor: colors.border,
                    }}
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <FileText size={14} color={colors.primary} />
                            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                {language === 'vi' ? 'Chi tiết việc cần làm' : 'What You Will Do'}
                            </Text>
                        </View>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => setShowDetailModal(true)}
                            style={{
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                                borderRadius: 10,
                                backgroundColor: colors.primary + '15',
                            }}
                        >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary }}>
                                {language === 'vi' ? 'Xem chi tiết' : 'View Details'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                        <View style={{ gap: 6 }}>
                            <Text style={{ fontSize: 12, color: colors.text, lineHeight: 18, fontWeight: '700' }}>
                                • {language === 'vi' ? 'Nhóm việc:' : 'Category:'}{' '}
                                <Text style={{ fontWeight: '600', color: colors.primary }}>{catLabel || jobTitle}</Text>
                            </Text>
                            {detailLines.length > 0 ? (
                                detailLines.map((line, idx) => {
                                    const colonIdx = line.indexOf(':');
                                    if (colonIdx > 0 && colonIdx < 28) {
                                        const label = line.slice(0, colonIdx + 1);
                                        const val = line.slice(colonIdx + 1).trim();
                                        return (
                                            <Text key={idx} style={{ fontSize: 12, color: colors.text, lineHeight: 18, fontWeight: '700' }}>
                                                • {label}{' '}
                                                <Text style={{ fontWeight: '500', color: colors.textSecondary }}>{val}</Text>
                                            </Text>
                                        );
                                    }
                                    return (
                                        <Text key={idx} style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18, fontWeight: '600' }}>
                                            • {line}
                                        </Text>
                                    );
                                })
                            ) : (
                                <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18, fontWeight: '600' }}>
                                    • {(CATEGORY_DEFAULT_SCOPE[params.category || ''] || CATEGORY_DEFAULT_SCOPE.khac)[language === 'vi' ? 'vi' : 'en']}
                                </Text>
                            )}
                        </View>
                    </ScrollView>
                </View>

                {/* Thù lao, Phí 10%, Thực nhận & Thanh toán */}
                <View style={{ padding: 14, borderRadius: 18, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, gap: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View>
                            <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                                {language === 'vi' ? 'Tiền công cuốc việc (Giá gốc)' : 'Agreed Base Wage'}
                            </Text>
                            <Text style={{ fontSize: 21, fontWeight: '800', color: colors.secondary, marginTop: 2 }}>
                                {wage.toLocaleString('vi-VN')} {t('common.currency')}
                            </Text>
                            <Text style={{ fontSize: 11, color: '#16a34a', fontWeight: '700', marginTop: 2 }}>
                                {language === 'vi'
                                    ? `Thực nhận: ${netEarnings.toLocaleString('vi-VN')}đ (Phí 10%: ${fee.toLocaleString('vi-VN')}đ)`
                                    : `Net: ${netEarnings.toLocaleString('vi-VN')}đ (Fee 10%: ${fee.toLocaleString('vi-VN')}đ)`}
                            </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 4 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                <Wallet size={12} color={colors.textSecondary} />
                                <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '700' }}>
                                    {paymentLabel}
                                </Text>
                            </View>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                                {isHourly ? (language === 'vi' ? 'Tính theo giờ' : 'Hourly') : (language === 'vi' ? 'Trọn gói ca' : 'Fixed Gig')}
                            </Text>
                        </View>
                    </View>

                    {hasVoucher && (
                        <View style={{ padding: 8, borderRadius: 10, backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0' }}>
                            <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#047857' }}>
                                🎁 Khách áp dụng {voucherLabel} (-{voucherDiscountAmount.toLocaleString('vi-VN')}đ do JobFlash tài trợ)
                            </Text>
                            <Text style={{ fontSize: 10.5, color: '#059669', marginTop: 2 }}>
                                ✓ Thù lao của thợ được nhận đủ đúng theo giá gốc ban đầu {wage.toLocaleString('vi-VN')}đ (không bị trừ).
                            </Text>
                        </View>
                    )}
                </View>

                {/* Các nút hành động */}
                <View style={{ gap: 8, paddingTop: 4 }}>
                    <TouchableOpacity
                        activeOpacity={0.88}
                        disabled={accepting}
                        onPress={handleAcceptJob}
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
                            style={{ paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                        >
                            {accepting ? (
                                <ActivityIndicator color="#ffffff" />
                            ) : (
                                <>
                                    <Zap size={18} color="#ffffff" fill="#ffffff" />
                                    <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800' }}>
                                        {t('worker.acceptJobBtn')} ({secondsLeft}s)
                                    </Text>
                                </>
                            )}
                        </LinearGradient>
                    </TouchableOpacity>

                    {/* Nút Từ chối (Destructive Button - Section 3) */}
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                            stopAlertSound();
                            router.replace('/(worker)');
                        }}
                        style={{
                            width: '100%',
                            paddingVertical: 14,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: 16,
                            backgroundColor: colors.surface,
                            borderWidth: 1.5,
                            borderColor: colors.error,
                        }}
                    >
                        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.error }}>
                            {t('worker.rejectJobBtn')}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Modal Xem chi tiết đầy đủ toàn bộ yêu cầu công việc */}
                <Modal visible={showDetailModal} transparent animationType="slide" onRequestClose={() => setShowDetailModal(false)}>
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
                        <View
                            style={{
                                backgroundColor: colors.surface,
                                borderTopLeftRadius: 28,
                                borderTopRightRadius: 28,
                                padding: 20,
                                maxHeight: '80%',
                                overflow: 'hidden',
                                borderTopWidth: 1,
                                borderColor: colors.border,
                                gap: 12,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
                                <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text, flex: 1, paddingRight: 8 }}>
                                    {language === 'vi' ? 'Chi tiết đầy đủ công việc' : 'Full Job Details'}
                                </Text>
                                <TouchableOpacity
                                    onPress={() => setShowDetailModal(false)}
                                    style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                                >
                                    <X size={18} color={colors.text} />
                                </TouchableOpacity>
                            </View>

                            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator={false}>
                                <View style={{ gap: 10, paddingBottom: 8 }}>
                                    <View style={{ padding: 12, borderRadius: 14, backgroundColor: colors.surfaceContainer, gap: 4 }}>
                                        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text, flexShrink: 1 }}>{jobTitle}</Text>
                                        <Text style={{ fontSize: 12, color: colors.secondary, fontWeight: '700', flexShrink: 1 }}>
                                            {language === 'vi' ? `Cách bạn ${distKm}km • ${jobAddress}` : `${distKm}km away • ${jobAddress}`}
                                        </Text>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, flexShrink: 1 }}>
                                            {language === 'vi'
                                                ? `Số lượng: ${workersNeeded} thợ • Thanh toán: ${paymentLabel} • Thực nhận: ${netEarnings.toLocaleString('vi-VN')}đ`
                                                : `Workers: ${workersNeeded} • Payment: ${paymentLabel} • Net: ${netEarnings.toLocaleString('vi-VN')}đ`}
                                        </Text>
                                    </View>

                                    <View style={{ padding: 14, borderRadius: 14, backgroundColor: colors.surfaceContainer, gap: 8 }}>
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                            {language === 'vi' ? 'Các hạng mục & yêu cầu của khách' : 'Tasks & Client Requirements'}
                                        </Text>
                                        {detailLines.length > 0 ? (
                                            detailLines.map((line, idx) => {
                                                const colonIdx = line.indexOf(':');
                                                if (colonIdx > 0 && colonIdx < 28) {
                                                    return (
                                                        <Text key={idx} style={{ fontSize: 13, color: colors.text, lineHeight: 20, fontWeight: '700' }}>
                                                            • {line.slice(0, colonIdx + 1)}{' '}
                                                            <Text style={{ fontWeight: '500', color: colors.textSecondary }}>
                                                                {line.slice(colonIdx + 1).trim()}
                                                            </Text>
                                                        </Text>
                                                    );
                                                }
                                                return (
                                                    <Text key={idx} style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
                                                        • {line}
                                                    </Text>
                                                );
                                            })
                                        ) : (
                                            <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
                                                • {(CATEGORY_DEFAULT_SCOPE[params.category || ''] || CATEGORY_DEFAULT_SCOPE.khac)[language === 'vi' ? 'vi' : 'en']}
                                            </Text>
                                        )}
                                    </View>
                                </View>
                            </ScrollView>

                            <TouchableOpacity
                                activeOpacity={0.88}
                                onPress={() => setShowDetailModal(false)}
                                style={{
                                    paddingVertical: 13,
                                    borderRadius: 14,
                                    backgroundColor: colors.primary,
                                    alignItems: 'center',
                                }}
                            >
                                <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '800' }}>
                                    {language === 'vi' ? 'Đóng' : 'Close'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>
            </View>
        </SafeAreaView>
    );
}
