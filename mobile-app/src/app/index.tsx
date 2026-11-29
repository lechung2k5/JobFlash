import React, { useEffect, useRef } from 'react';
import {
    View,
    Text,
    Image,
    Animated,
    StyleSheet,
    TouchableOpacity,
    Easing,
    LogBox,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/useAuthStore';
import { JobFlashAPI } from '../services/apiClient';

LogBox.ignoreLogs(['ImageBackground is deprecated']);

const appLogo = require('../../assets/logo/logo_icon_new.png');

export default function SplashScreen() {
    const router = useRouter();
    const { setRole, setAuth, logout } = useAuthStore();

    const progressAnim = useRef(new Animated.Value(0)).current;
    const logoScale = useRef(new Animated.Value(0.86)).current;
    const logoOpacity = useRef(new Animated.Value(0)).current;
    const ringScale = useRef(new Animated.Value(0.92)).current;
    const ringOpacity = useRef(new Animated.Value(0.55)).current;

    // Chuyển động trôi mượt cho các khối sáng xanh dương
    const floatAnim1 = useRef(new Animated.Value(0)).current;
    const floatAnim2 = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(logoOpacity, {
                toValue: 1,
                duration: 500,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.spring(logoScale, {
                toValue: 1,
                friction: 7,
                tension: 55,
                useNativeDriver: true,
            }),
        ]).start();

        Animated.loop(
            Animated.parallel([
                Animated.timing(ringScale, {
                    toValue: 1.5,
                    duration: 1800,
                    easing: Easing.out(Easing.quad),
                    useNativeDriver: true,
                }),
                Animated.timing(ringOpacity, {
                    toValue: 0,
                    duration: 1800,
                    easing: Easing.out(Easing.quad),
                    useNativeDriver: true,
                }),
            ])
        ).start();

        Animated.loop(
            Animated.sequence([
                Animated.timing(floatAnim1, {
                    toValue: 1,
                    duration: 2400,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(floatAnim1, {
                    toValue: 0,
                    duration: 2400,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
            ])
        ).start();

        Animated.loop(
            Animated.sequence([
                Animated.timing(floatAnim2, {
                    toValue: 1,
                    duration: 2800,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(floatAnim2, {
                    toValue: 0,
                    duration: 2800,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
            ])
        ).start();

        Animated.timing(progressAnim, {
            toValue: 1,
            duration: 2200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: false,
        }).start(() => {
            handleAppRouting();
        });
    }, []);

    const handleAppRouting = async () => {
        try {
            await (useAuthStore as any).persist?.rehydrate?.();
        } catch {}

        const { token: latestToken, userRole: latestRole } = useAuthStore.getState();

        if (!latestToken) {
            if (!latestRole) {
                router.replace('/(auth)/role-select');
            } else {
                router.replace('/(auth)/login');
            }
            return;
        }

        try {
            const freshUser = await JobFlashAPI.users.getMe();
            if (freshUser && freshUser.id) {
                setAuth(latestToken, freshUser);

                const isBasicProfileComplete =
                    freshUser.fullName &&
                    freshUser.fullName !== 'Người dùng mới' &&
                    freshUser.address;

                const targetRole =
                    latestRole ||
                    (freshUser.activeRole === 'worker' || freshUser.role === 'WORKER' ? 'worker' : 'requester');
                setRole(targetRole);

                if (!isBasicProfileComplete) {
                    router.replace('/(auth)/profile-setup');
                    return;
                }

                router.replace(targetRole === 'worker' ? '/(worker)' : '/(requester)');
                return;
            }
        } catch (e: any) {
            console.warn('[Splash] Token không hợp lệ hoặc server không phản hồi:', e?.message);
        }

        logout();
        router.replace('/(auth)/role-select');
    };

    const progressWidth = progressAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 128],
    });

    const topBlobTranslateY = floatAnim1.interpolate({
        inputRange: [0, 1],
        outputRange: [-14, 16],
    });
    const topBlobTranslateX = floatAnim1.interpolate({
        inputRange: [0, 1],
        outputRange: [-10, 14],
    });
    const bottomWaveTranslateY = floatAnim2.interpolate({
        inputRange: [0, 1],
        outputRange: [12, -12],
    });
    const bottomWaveScale = floatAnim2.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.06],
    });

    return (
        <View style={styles.container}>
            <StatusBar style="light" />

            {/* Nền gradient đồng bộ 100% với màu nền Logo JobFlash (Cyan -> Electric Blue -> Violet -> Magenta) */}
            <LinearGradient
                colors={['#00D8FF', '#1677FF', '#5B2EFF', '#C026D3']}
                locations={[0, 0.35, 0.72, 1]}
                start={{ x: 0.05, y: 0 }}
                end={{ x: 0.95, y: 1 }}
                style={StyleSheet.absoluteFill}
            />

            {/* Các dải sáng cong chuyển động mượt giống đường lượn trên logo */}
            <Animated.View
                pointerEvents="none"
                style={[
                    styles.waveTop,
                    {
                        transform: [
                            { rotate: '-18deg' },
                            { translateY: topBlobTranslateY },
                            { translateX: topBlobTranslateX },
                        ],
                    },
                ]}
            />
            <Animated.View
                pointerEvents="none"
                style={[
                    styles.waveBottom,
                    {
                        transform: [
                            { rotate: '-16deg' },
                            { translateY: bottomWaveTranslateY },
                            { scale: bottomWaveScale },
                        ],
                    },
                ]}
            />

            <TouchableOpacity
                activeOpacity={1}
                onPress={handleAppRouting}
                style={styles.touchOverlay}
            >
                <View style={styles.centerBlock}>
                    <View style={styles.logoWrapper}>
                        <Animated.View
                            style={[
                                styles.pulseRing,
                                {
                                    opacity: ringOpacity,
                                    transform: [{ scale: ringScale }],
                                },
                            ]}
                        />
                        <Animated.View
                            style={[
                                styles.logoCard,
                                {
                                    opacity: logoOpacity,
                                    transform: [{ scale: logoScale }],
                                },
                            ]}
                        >
                            <Image source={appLogo} style={styles.logoImage} resizeMode="cover" />
                        </Animated.View>
                    </View>

                    <Animated.View style={{ opacity: logoOpacity, alignItems: 'center' }}>
                        <Text style={styles.brandTitle}>JobFlash</Text>
                        <Text style={styles.brandTagline}>Dịch vụ hỏa tốc • Kết nối tức thì</Text>
                    </Animated.View>
                </View>

                <View style={styles.bottomLoader}>
                    <View style={styles.progressTrack}>
                        <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
                    </View>
                    <Text style={styles.loadingCaption}>Đang khởi tạo...</Text>
                </View>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#1677FF',
    },
    waveTop: {
        position: 'absolute',
        width: 560,
        height: 360,
        top: -170,
        left: -120,
        borderRadius: 220,
        backgroundColor: 'rgba(255, 255, 255, 0.14)',
    },
    waveBottom: {
        position: 'absolute',
        width: 580,
        height: 380,
        bottom: -190,
        right: -130,
        borderRadius: 240,
        backgroundColor: 'rgba(255, 255, 255, 0.12)',
    },
    touchOverlay: {
        flex: 1,
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 54,
    },
    centerBlock: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    logoWrapper: {
        width: 132,
        height: 132,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 18,
    },
    pulseRing: {
        position: 'absolute',
        width: 102,
        height: 102,
        borderRadius: 32,
        borderWidth: 2,
        borderColor: 'rgba(255, 255, 255, 0.65)',
        backgroundColor: 'rgba(255, 255, 255, 0.14)',
    },
    logoCard: {
        width: 96,
        height: 96,
        borderRadius: 28,
        overflow: 'hidden',
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        borderWidth: 1.5,
        borderColor: 'rgba(255, 255, 255, 0.5)',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#0B1F52',
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.28,
        shadowRadius: 24,
        elevation: 10,
    },
    logoImage: {
        width: '100%',
        height: '100%',
    },
    brandTitle: {
        fontSize: 36,
        fontWeight: '900',
        color: '#FFFFFF',
        letterSpacing: -0.6,
    },
    brandTagline: {
        fontSize: 13.5,
        fontWeight: '600',
        color: 'rgba(255, 255, 255, 0.88)',
        marginTop: 6,
        letterSpacing: 0.2,
    },
    bottomLoader: {
        alignItems: 'center',
        gap: 8,
    },
    progressTrack: {
        width: 128,
        height: 4,
        borderRadius: 2,
        backgroundColor: 'rgba(255, 255, 255, 0.28)',
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        backgroundColor: '#FFFFFF',
        borderRadius: 2,
    },
    loadingCaption: {
        fontSize: 12,
        fontWeight: '600',
        color: 'rgba(255, 255, 255, 0.9)',
    },
});
