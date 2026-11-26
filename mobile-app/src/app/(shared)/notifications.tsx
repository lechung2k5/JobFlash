import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2, ShieldCheck, Briefcase, BellOff } from 'lucide-react-native';
import { useAuthStore } from '../../store/useAuthStore';
import { useJobTrackingStore } from '../../store/useJobTrackingStore';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import GlassBottomBar from '../../components/GlassBottomBar';

export default function NotificationsScreen() {
    const router = useRouter();
    const userRole = useAuthStore((state) => state.userRole);
    const currentUser = useAuthStore((state) => state.user);
    const activeJob = useJobTrackingStore((state) => state.activeJob);
    const activeWorkerAssignment = useJobTrackingStore((state) => state.activeWorkerAssignment);
    const completedJobs = useJobTrackingStore((state) => state.completedJobs);
    const { colors, shadows } = useAppTheme();
    const { language } = useI18n();
    const [cleared, setCleared] = useState(false);

    const handleBack = () => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace(userRole === 'worker' ? '/(worker)' : '/(requester)');
        }
    };

    const notifications = useMemo(() => {
        if (cleared) return [];
        const items: Array<{
            icon: any;
            iconColor: string;
            bgColor: string;
            title: string;
            desc: string;
            time: string;
        }> = [];

        if (userRole === 'worker' && activeWorkerAssignment) {
            items.push({
                icon: Briefcase,
                iconColor: colors.primary,
                bgColor: colors.primary + '15',
                title: language === 'vi' ? 'Đang có cuốc việc thực hiện' : 'Active Assignment',
                desc: `${activeWorkerAssignment.title} • ${activeWorkerAssignment.address}`,
                time: language === 'vi' ? 'Hiện tại' : 'Now',
            });
        }

        if (userRole === 'requester' && activeJob) {
            items.push({
                icon: Briefcase,
                iconColor: colors.primary,
                bgColor: colors.primary + '15',
                title: language === 'vi' ? 'Đơn hàng đang hoạt động' : 'Active Order',
                desc: `${activeJob.title} • ${activeJob.address}`,
                time: activeJob.createdAt || (language === 'vi' ? 'Hiện tại' : 'Now'),
            });
        }

        completedJobs.slice(0, 5).forEach((job) => {
            items.push({
                icon: CheckCircle2,
                iconColor: job.status === 'cancelled' ? '#ef4444' : '#16a34a',
                bgColor: job.status === 'cancelled' ? '#fee2e2' : '#dcfce7',
                title:
                    job.status === 'cancelled'
                        ? (language === 'vi' ? 'Đơn đã hủy' : 'Order Cancelled')
                        : (language === 'vi' ? 'Hoàn thành công việc' : 'Job Completed'),
                desc: `${job.title} • ${job.totalPrice.toLocaleString('vi-VN')}đ`,
                time: job.completedAt,
            });
        });

        if (currentUser?.workerProfile?.verificationStatus === 'VERIFIED') {
            items.push({
                icon: ShieldCheck,
                iconColor: '#16a34a',
                bgColor: '#dcfce7',
                title: language === 'vi' ? 'Xác thực hồ sơ thành công' : 'Identity Verified',
                desc: language === 'vi'
                    ? 'Tài khoản của bạn đã được xác minh CCCD trên JobFlash.'
                    : 'Your identity has been verified on JobFlash.',
                time: language === 'vi' ? 'Đã xác minh' : 'Verified',
            });
        }

        return items;
    }, [cleared, userRole, activeWorkerAssignment, activeJob, completedJobs, currentUser, colors.primary, language]);

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <View style={{ flex: 1 }}>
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
                    }}
                >
                    <TouchableOpacity
                        onPress={handleBack}
                        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <ArrowLeft size={20} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                        {language === 'vi' ? 'Thông báo' : 'Notifications'}
                    </Text>
                    <TouchableOpacity onPress={() => setCleared(true)}>
                        <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '700' }}>
                            {language === 'vi' ? 'Xóa hết' : 'Clear'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Notifications List */}
                <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 10, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
                    {notifications.length === 0 ? (
                        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60, gap: 10 }}>
                            <BellOff size={40} color={colors.textSecondary} />
                            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                                {language === 'vi' ? 'Chưa có thông báo mới' : 'No new notifications'}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center' }}>
                                {language === 'vi'
                                    ? 'Các cập nhật về đơn hàng và tài khoản sẽ hiển thị tại đây.'
                                    : 'Order and account updates will appear here.'}
                            </Text>
                        </View>
                    ) : (
                        notifications.map((n, idx) => {
                            const IconComponent = n.icon;
                            return (
                                <View
                                    key={idx}
                                    style={[
                                        {
                                            padding: 14,
                                            borderRadius: 18,
                                            backgroundColor: colors.surface,
                                            borderWidth: 1,
                                            borderColor: colors.border,
                                            flexDirection: 'row',
                                            gap: 12,
                                            alignItems: 'center',
                                        },
                                        shadows.card,
                                    ]}
                                >
                                    <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: n.bgColor, alignItems: 'center', justifyContent: 'center' }}>
                                        <IconComponent size={20} color={n.iconColor} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{n.title}</Text>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{n.desc}</Text>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>{n.time}</Text>
                                    </View>
                                </View>
                            );
                        })
                    )}
                </ScrollView>

                <GlassBottomBar />
            </View>
        </SafeAreaView>
    );
}
