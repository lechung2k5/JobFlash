import '../global.css';
import React, { useEffect } from 'react';
import { Alert, Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useAppTheme } from '../constants/theme';
import { I18nProvider } from '../i18n';
import { useAuthStore } from '../store/useAuthStore';
import { SocketClient } from '../services/socketClient';

// Polyfill Alert.alert cho trình duyệt Web (react-native-web mặc định bỏ qua Alert.alert)
if (Platform.OS === 'web' && typeof window !== 'undefined') {
    Alert.alert = (title?: string, message?: string, buttons?: Array<{ text?: string; style?: string; onPress?: () => void }>) => {
        const fullText = [title, message].filter(Boolean).join('\n\n');
        if (!buttons || buttons.length === 0) {
            window.alert(fullText);
            return;
        }
        const nonCancel = buttons.filter((b) => b.style !== 'cancel');
        const cancelBtn = buttons.find((b) => b.style === 'cancel');

        if (nonCancel.length === 0) {
            window.alert(fullText);
            cancelBtn?.onPress?.();
            return;
        }
        if (nonCancel.length === 1 && !cancelBtn && buttons.length === 1) {
            window.alert(fullText);
            nonCancel[0]?.onPress?.();
            return;
        }
        if (nonCancel.length === 1) {
            if (window.confirm(fullText)) {
                nonCancel[0]?.onPress?.();
            } else {
                cancelBtn?.onPress?.();
            }
            return;
        }
        const optionsText = nonCancel.map((b, idx) => `${idx + 1}. ${b.text || 'Chọn'}`).join('\n');
        const picked = window.prompt(`${fullText}\n\nNhập số để chọn:\n${optionsText}`, '1');
        if (picked === null) {
            cancelBtn?.onPress?.();
            return;
        }
        const idx = parseInt(picked.trim(), 10) - 1;
        if (!isNaN(idx) && nonCancel[idx]) {
            nonCancel[idx].onPress?.();
        }
    };
}

function AppNavigator() {
    const { isDark } = useAppTheme();
    const router = useRouter();
    const currentUserId = useAuthStore((state) => state.user?.id);

    useEffect(() => {
        if (!currentUserId) return;
        SocketClient.emit('user:join', { userId: currentUserId });

        const offConnect = SocketClient.on('connect', () => {
            SocketClient.emit('user:join', { userId: currentUserId });
        });

        const offCall = SocketClient.on(`call_signal_${currentUserId}`, (payload: any) => {
            if (!payload?.signal || payload.fromUserId === currentUserId) return;
            if (payload.signal.type === 'offer') {
                router.push({
                    pathname: '/(shared)/call',
                    params: {
                        mode: 'incoming',
                        partnerId: payload.fromUserId,
                        jobId: payload.jobId || '',
                        name: payload.fromName || 'Người dùng JobFlash',
                        role: payload.fromRole || 'Đối tác',
                        phone: payload.fromPhone || '',
                    },
                });
            }
        });

        const offForceLogout = SocketClient.on('user:force_logout', (payload: any) => {
            SocketClient.disconnect();
            useAuthStore.getState().logout();
            router.replace({
                pathname: '/(auth)/login',
                params: {
                    locked: '1',
                    phone: payload?.phone || '',
                    role: payload?.role || '',
                    reason: payload?.reason || 'Tài khoản của bạn đã bị khóa bởi Quản trị viên.',
                    lockedUntil: payload?.lockedUntil || '',
                    isPermanent: payload?.isPermanent ? '1' : '0',
                    walletBalance: String(payload?.walletBalance || 0),
                },
            });
        });

        return () => {
            offConnect();
            offCall();
            offForceLogout();
        };
    }, [currentUserId, router]);

    return (
        <>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <Stack initialRouteName="index" screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(requester)" />
                <Stack.Screen name="(worker)" />
                <Stack.Screen name="(shared)" />
            </Stack>
        </>
    );
}

export default function RootLayout() {
    return (
        <ThemeProvider>
            <I18nProvider>
                <AppNavigator />
            </I18nProvider>
        </ThemeProvider>
    );
}
