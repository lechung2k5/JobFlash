import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets, initialWindowMetrics } from 'react-native-safe-area-context';
import { useRouter, usePathname } from 'expo-router';
import { Compass, FileText, Radar, User, Wallet } from 'lucide-react-native';
import { useAuthStore } from '../store/useAuthStore';
import { useJobTrackingStore } from '../store/useJobTrackingStore';
import { useAppTheme } from '../constants/theme';
import { useI18n } from '../i18n';
import { SocketClient } from '../services/socketClient';

export default function GlassBottomBar() {
    const router = useRouter();
    const pathname = usePathname();
    const insets = useSafeAreaInsets();
    const userRole = useAuthStore((state) => state.userRole);
    const currentUserId = useAuthStore((state) => state.user?.id);
    const activeJob = useJobTrackingStore((state) => state.activeJob);
    const activeWorkerAssignment = useJobTrackingStore((state) => state.activeWorkerAssignment);
    const unreadChatCount = useJobTrackingStore((state) => state.unreadChatCount);
    const lastMsgIdRef = useRef<string | null>(null);
    const { colors, shadows, isDark } = useAppTheme();
    const { language } = useI18n();

    useEffect(() => {
        if (!currentUserId) return;
        SocketClient.emit('user:join', { userId: currentUserId });
        const activeId = userRole === 'worker' ? activeWorkerAssignment?.jobId : activeJob?.id;
        if (activeId) {
            SocketClient.emit('job:join_room', { jobId: activeId });
        }

        const offMsg = SocketClient.on('chat:new_message', (msg: any) => {
            if (!msg?.id || msg.id === lastMsgIdRef.current) return;
            if (activeId && msg.jobId && msg.jobId !== activeId) return;
            lastMsgIdRef.current = msg.id;
            if (msg.senderId && msg.senderId !== currentUserId && !pathname.includes('chat')) {
                useJobTrackingStore.getState().incrementUnreadChat();
            }
        });
        return () => offMsg();
    }, [currentUserId, userRole, activeJob?.id, activeWorkerAssignment?.jobId, pathname]);

    const isRequester = userRole === 'requester';
    // Lấy safe area thật của thiết bị để phần paddingBottom tự thích ứng với Android 3 nút / iOS Home Indicator / Full-screen
    const deviceBottomInset =
        Platform.OS === 'web'
            ? 0
            : Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);
    const hasActiveOrder = Boolean(isRequester && activeJob && activeJob.status === 'in_progress');
    const hasActiveWorkerJob = Boolean(!isRequester && activeWorkerAssignment);

    // Xác định tab nào đang hoạt động dựa trên đường dẫn hiện tại
    const isHomeActive =
        pathname === '/(requester)' ||
        pathname === '/(worker)' ||
        pathname === '/(requester)/' ||
        pathname === '/(worker)/';

    const isActivityActive =
        pathname.includes('tracking') ||
        pathname.includes('wallet');

    const isPulseActive =
        pathname.includes('radar') ||
        pathname.includes('alert') ||
        pathname.includes('create') ||
        pathname.includes('onduty');

    const isProfileActive =
        pathname.includes('profile') && !pathname.includes('setup');

    const tabs = [
        {
            key: 'home',
            label: language === 'vi' ? 'Khám phá' : 'Explore',
            icon: Compass,
            route: isRequester ? '/(requester)' : '/(worker)',
            active: isHomeActive,
        },
        {
            key: 'activity',
            label: isRequester
                ? (language === 'vi' ? 'Tiến độ' : 'Tracking')
                : (language === 'vi' ? 'Ví tiền' : 'Wallet'),
            icon: isRequester ? FileText : Wallet,
            route: isRequester ? '/(requester)/tracking' : '/(worker)/wallet',
            active: isActivityActive,
            badgeCount: isRequester
                ? unreadChatCount > 0
                    ? unreadChatCount
                    : hasActiveOrder
                    ? 1
                    : 0
                : 0,
        },
        {
            key: 'pulse',
            label: isRequester
                ? (language === 'vi' ? 'Tìm thợ' : 'Find Workers')
                : (language === 'vi' ? 'Nhận việc' : 'Gigs'),
            icon: Radar,
            route: isRequester
                ? '/(requester)/radar'
                : hasActiveWorkerJob
                ? '/(worker)/onduty'
                : '/(worker)',
            active: isPulseActive,
            badgeCount: !isRequester
                ? unreadChatCount > 0
                    ? unreadChatCount
                    : hasActiveWorkerJob
                    ? 1
                    : 0
                : 0,
        },
        {
            key: 'profile',
            label: language === 'vi' ? 'Tài khoản' : 'Account',
            icon: User,
            route: '/(shared)/profile',
            active: isProfileActive,
        },
    ];

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    borderTopColor: isDark ? '#1e293b' : '#e2e8f0',
                    paddingBottom: deviceBottomInset > 0 ? deviceBottomInset : 8,
                    ...(Platform.OS === 'web' ? ({ position: 'fixed' } as any) : {}),
                },
                shadows.floating,
            ]}
        >
            {tabs.map((tab) => {
                const IconComponent = tab.icon;
                const isActive = tab.active;
                const activeColor = isDark ? '#38bdf8' : '#2563eb';
                const inactiveColor = isDark ? '#94a3b8' : '#64748b';

                return (
                    <TouchableOpacity
                        key={tab.key}
                        activeOpacity={0.75}
                        onPress={() => {
                            if (!isActive) {
                                router.replace(tab.route as any);
                            }
                        }}
                        style={styles.tabButton}
                    >
                        {/* Biểu tượng Icon + Badge thông báo nếu có đơn đang chạy */}
                        <View style={{ position: 'relative' }}>
                            <IconComponent
                                size={20}
                                color={isActive ? activeColor : inactiveColor}
                                strokeWidth={isActive ? 2.5 : 1.8}
                            />
                            {(tab as any).badgeCount > 0 && (
                                <View
                                    style={{
                                        position: 'absolute',
                                        top: -5,
                                        right: -9,
                                        minWidth: 16,
                                        height: 16,
                                        borderRadius: 8,
                                        backgroundColor: '#ef4444',
                                        borderWidth: 1.5,
                                        borderColor: isDark ? '#0f172a' : '#ffffff',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        paddingHorizontal: 3,
                                    }}
                                >
                                    <Text style={{ fontSize: 9, fontWeight: '900', color: '#ffffff' }}>
                                        {(tab as any).badgeCount}
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* Văn bản nhãn Text */}
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.tabLabel,
                                {
                                    color: isActive ? activeColor : inactiveColor,
                                    fontWeight: isActive ? '800' : '600',
                                },
                            ]}
                        >
                            {tab.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        borderTopWidth: 1,
        borderTopLeftRadius: 14,
        borderTopRightRadius: 14,
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        paddingTop: 8,
        paddingHorizontal: 6,
        zIndex: 99999,
        elevation: 25,
    },
    tabButton: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 4,
        paddingHorizontal: 2,
    },
    tabLabel: {
        fontSize: 10.5,
        marginTop: 3,
        letterSpacing: 0.1,
        textAlign: 'center',
    },
});
