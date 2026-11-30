import '../global.css';
import React, { useEffect, useRef } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { Stack, useRouter, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useAppTheme } from '../constants/theme';
import { I18nProvider } from '../i18n';
import { useAuthStore } from '../store/useAuthStore';
import { useJobTrackingStore } from '../store/useJobTrackingStore';
import { JobFlashAPI } from '../services/apiClient';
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
    const pathname = usePathname();
    const currentUser = useAuthStore((state) => state.user);
    const userRole = useAuthStore((state) => state.userRole);
    const currentUserId = currentUser?.id;
    const shownJobIdsRef = useRef<Set<string>>(new Set());
    const pathnameRef = useRef(pathname);
    pathnameRef.current = pathname;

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
                        avatar: payload.fromAvatar || '',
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

        const appStateSub =
            Platform.OS !== 'web'
                ? AppState.addEventListener('change', (nextState) => {
                      if (nextState === 'active') {
                          SocketClient.emit('user:join', { userId: currentUserId });
                      } else if (nextState === 'background') {
                          SocketClient.emit('user:offline', { userId: currentUserId });
                      }
                  })
                : null;

        return () => {
            appStateSub?.remove();
            offConnect();
            offCall();
            offForceLogout();
        };
    }, [currentUserId, router]);

    // Lắng nghe nổ cuốc toàn cục cho Thợ (dù đang ở Ví tiền, Tài khoản, Lịch sử... vẫn bật Alert nổ đơn)
    const isWorkerOnline =
        userRole === 'worker' &&
        Boolean(currentUserId) &&
        currentUser?.workerProfile?.isOnline !== false;

    useEffect(() => {
        if (!isWorkerOnline || !currentUserId) return;

        const registerOnline = () => {
            SocketClient.emit('worker:register_online', {
                workerId: currentUserId,
                lat: currentUser?.workerProfile?.latitude,
                lng: currentUser?.workerProfile?.longitude,
            });
        };
        registerOnline();
        const offReconn = SocketClient.on('connect', registerOnline);

        const openJobAlert = (job: any) => {
            if (!job?.id) return;
            if (useJobTrackingStore.getState().activeWorkerAssignment) return;
            const curPath = pathnameRef.current || '';
            if (
                curPath.includes('alert') ||
                curPath.includes('onduty') ||
                curPath.includes('proof') ||
                curPath.includes('call')
            ) {
                return;
            }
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
            offReconn();
            offNewJob();
            if (webPollTimer) clearInterval(webPollTimer);
        };
    }, [isWorkerOnline, currentUserId, router]);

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
