import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, Animated, Linking, Alert, Platform, Vibration, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
    ArrowLeft,
    Phone,
    PhoneOff,
    Mic,
    MicOff,
    Volume2,
    VolumeX,
    PhoneForwarded,
    ShieldCheck,
    Wifi
} from 'lucide-react-native';
import { useAuthStore } from '../../store/useAuthStore';
import { JobFlashAPI } from '../../services/apiClient';
import { SocketClient } from '../../services/socketClient';
import { WebRTCVoiceSession } from '../../services/webrtcService';

export default function InAppCallScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{
        mode?: string;
        partnerId?: string;
        jobId?: string;
        name?: string;
        role?: string;
        phone?: string;
        avatar?: string;
    }>();
    const currentUser = useAuthStore((state) => state.user);
    const userRole = useAuthStore((state) => state.userRole);

    const isIncoming = params.mode === 'incoming';
    const partnerId = params.partnerId || '';
    const jobId = params.jobId || '';
    const partnerName = params.name || 'Đối tác JobFlash';
    const rawRole = (params.role || '').toLowerCase();
    const partnerRole =
        rawRole.includes('thuê') || rawRole.includes('requester') || rawRole.includes('customer') || rawRole.includes('client')
            ? 'Khách thuê'
            : rawRole.includes('thợ') || rawRole.includes('worker')
                ? 'Thợ JobFlash'
                : userRole === 'worker'
                    ? 'Khách thuê'
                    : 'Thợ JobFlash';
    const partnerPhone = params.phone || '';
    const [partnerAvatar, setPartnerAvatar] = useState(params.avatar || '');
    const [avatarError, setAvatarError] = useState(false);

    useEffect(() => {
        if (partnerAvatar || !jobId || jobId.startsWith('#JF-')) return;
        JobFlashAPI.jobs
            .getJobById(jobId)
            .then((job) => {
                if (!job) return;
                const isCallerWorker = userRole === 'worker';
                const fetchedAvatar = isCallerWorker
                    ? job.requester?.avatarUrl
                    : job.assignments?.[0]?.worker?.avatarUrl;
                if (fetchedAvatar) setPartnerAvatar(fetchedAvatar);
            })
            .catch(() => {});
    }, [jobId, partnerAvatar, userRole]);

    const partnerInitials =
        partnerName
            .split(' ')
            .filter(Boolean)
            .slice(-2)
            .map((w) => w[0]?.toUpperCase() || '')
            .join('') || 'JF';

    const [callStatus, setCallStatus] = useState<'incoming' | 'calling' | 'connecting' | 'connected'>(
        isIncoming ? 'incoming' : 'calling'
    );
    const [audioReady, setAudioReady] = useState(false);
    const [webrtcSupported] = useState(() => WebRTCVoiceSession.isSupported());
    const [callDuration, setCallDuration] = useState(0);
    const [isMuted, setIsMuted] = useState(false);
    const [isSpeaker, setIsSpeaker] = useState(true);

    const webrtcRef = useRef<WebRTCVoiceSession | null>(null);
    const sdpRetryTimerRef = useRef<any>(null);
    const waveAnim1 = useRef(new Animated.Value(1)).current;
    const waveAnim2 = useRef(new Animated.Value(1)).current;

    const sendCallSignal = (signal: Record<string, any>) => {
        if (!currentUser?.id || (!partnerId && !jobId)) return;
        SocketClient.emit('call:signal', {
            toUserId: partnerId || undefined,
            jobId: jobId || undefined,
            fromUserId: currentUser.id,
            fromName: currentUser.fullName || 'Người dùng JobFlash',
            fromRole: userRole === 'worker' ? 'Thợ JobFlash' : 'Khách thuê',
            fromPhone: currentUser.phone || '',
            fromAvatar: currentUser.avatarUrl || '',
            signal,
        });
    };

    const closeCallScreen = () => {
        webrtcRef.current?.cleanup();
        webrtcRef.current = null;
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/(shared)/chat');
        }
    };

    const initWebRTCSession = async (): Promise<WebRTCVoiceSession | null> => {
        if (webrtcRef.current) return webrtcRef.current;
        const session = new WebRTCVoiceSession();
        const ok = await session.start({
            onIceCandidate: (candidate) => {
                sendCallSignal({ type: 'ice-candidate', candidate });
            },
            onAudioConnected: () => {
                setAudioReady(true);
                setCallStatus('connected');
            },
            onError: (msg) => {
                Alert.alert('Lỗi Micro', msg);
            },
        });
        if (!ok) return null;
        webrtcRef.current = session;
        return session;
    };

    // Hiệu ứng sóng âm thanh lan tỏa + Gửi/Nhận tín hiệu WebRTC đúng người nhận
    useEffect(() => {
        const useNative = Platform.OS !== 'web';
        Animated.loop(
            Animated.stagger(600, [
                Animated.sequence([
                    Animated.timing(waveAnim1, { toValue: 1.4, duration: 1500, useNativeDriver: useNative }),
                    Animated.timing(waveAnim1, { toValue: 1, duration: 1500, useNativeDriver: useNative }),
                ]),
                Animated.sequence([
                    Animated.timing(waveAnim2, { toValue: 1.3, duration: 1500, useNativeDriver: useNative }),
                    Animated.timing(waveAnim2, { toValue: 1, duration: 1500, useNativeDriver: useNative }),
                ]),
            ])
        ).start();

        if (!isIncoming) {
            sendCallSignal({ type: 'offer' });
        }

        if (!currentUser?.id) return;
        SocketClient.emit('user:join', { userId: currentUser.id });
        const offReconnect = SocketClient.on('connect', () => {
            SocketClient.emit('user:join', { userId: currentUser.id });
        });

        const clearSdpRetry = () => {
            if (sdpRetryTimerRef.current) {
                clearInterval(sdpRetryTimerRef.current);
                sdpRetryTimerRef.current = null;
            }
        };

        const offSignal = SocketClient.on(`call_signal_${currentUser.id}`, async (payload: any) => {
            if (!payload?.signal || payload.fromUserId === currentUser.id) return;
            if (partnerId && payload.fromUserId !== partnerId) return;

            const sig = payload.signal;
            if (sig.type === 'accept') {
                setCallStatus('connecting');
                const session = await initWebRTCSession();
                if (session) {
                    const sdpOffer = await session.createOffer();
                    if (sdpOffer) {
                        sendCallSignal({ type: 'sdp-offer', sdp: sdpOffer });
                        clearSdpRetry();
                        let retries = 0;
                        sdpRetryTimerRef.current = setInterval(() => {
                            retries += 1;
                            if (retries > 3 || !webrtcRef.current) {
                                clearSdpRetry();
                                return;
                            }
                            sendCallSignal({ type: 'sdp-offer', sdp: sdpOffer });
                        }, 2500);
                    }
                } else {
                    setCallStatus('connected');
                }
            } else if (sig.type === 'sdp-offer' && sig.sdp) {
                const session = await initWebRTCSession();
                if (session) {
                    const sdpAnswer = await session.handleOfferAndCreateAnswer(sig.sdp);
                    if (sdpAnswer) {
                        sendCallSignal({ type: 'sdp-answer', sdp: sdpAnswer });
                    }
                    setCallStatus('connected');
                }
            } else if (sig.type === 'sdp-answer' && sig.sdp) {
                clearSdpRetry();
                await webrtcRef.current?.handleAnswer(sig.sdp);
                setCallStatus('connected');
            } else if (sig.type === 'ice-candidate' && sig.candidate) {
                await webrtcRef.current?.addIceCandidate(sig.candidate);
            } else if (sig.type === 'reject') {
                clearSdpRetry();
                Alert.alert('Cuộc gọi bị từ chối', `${partnerName} hiện đang bận.`);
                closeCallScreen();
            } else if (sig.type === 'hangup') {
                clearSdpRetry();
                closeCallScreen();
            }
        });

        return () => {
            clearSdpRetry();
            offReconnect();
            offSignal();
            webrtcRef.current?.cleanup();
            webrtcRef.current = null;
        };
    }, [currentUser?.id, partnerId, jobId, isIncoming]);

    // Tự động hủy cuộc gọi nếu sau 60 giây (1 phút) không có người bắt máy
    useEffect(() => {
        if (callStatus !== 'calling' && callStatus !== 'incoming') return;
        const timeoutId = setTimeout(() => {
            if (!isIncoming) {
                sendCallSignal({ type: 'hangup' });
                Alert.alert('Không có phản hồi', `${partnerName} không bắt máy.`);
            }
            closeCallScreen();
        }, 60000);
        return () => clearTimeout(timeoutId);
    }, [callStatus, isIncoming]);

    // Tiếng chuông / rung khi đổ chuông (incoming & calling)
    useEffect(() => {
        if (callStatus !== 'incoming' && callStatus !== 'calling') {
            Vibration.cancel();
            return;
        }

        // Rung trên điện thoại khi có cuộc gọi đến
        if (callStatus === 'incoming' && Platform.OS !== 'web') {
            Vibration.vibrate([0, 700, 500, 700, 800], true);
        }

        // Phát tiếng chuông bằng Web Audio API trên trình duyệt Web
        let audioCtx: AudioContext | null = null;
        let ringInterval: any = null;

        if (Platform.OS === 'web' && typeof window !== 'undefined') {
            const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
            if (AudioCtx) {
                const playTone = (freq1: number, freq2: number, durationSec: number) => {
                    try {
                        if (!audioCtx) audioCtx = new AudioCtx();
                        if (audioCtx.state === 'suspended') {
                            audioCtx.resume().catch(() => { });
                        }
                        const now = audioCtx.currentTime;
                        const gain = audioCtx.createGain();
                        gain.gain.setValueAtTime(0.08, now);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
                        gain.connect(audioCtx.destination);

                        const osc1 = audioCtx.createOscillator();
                        osc1.type = 'sine';
                        osc1.frequency.setValueAtTime(freq1, now);
                        osc1.connect(gain);
                        osc1.start(now);
                        osc1.stop(now + durationSec);

                        const osc2 = audioCtx.createOscillator();
                        osc2.type = 'sine';
                        osc2.frequency.setValueAtTime(freq2, now);
                        osc2.connect(gain);
                        osc2.start(now);
                        osc2.stop(now + durationSec);
                    } catch {
                        // trình duyệt chưa cho autoplay audio trước khi tương tác
                    }
                };

                const triggerRing = () => {
                    if (callStatus === 'incoming') {
                        // Nhịp chuông đến: 2 hồi liên tiếp
                        playTone(440, 480, 0.35);
                        setTimeout(() => playTone(440, 480, 0.35), 420);
                    } else {
                        // Nhịp chờ kết nối (tút...): 1 hồi nhẹ
                        playTone(425, 425, 0.6);
                    }
                };

                triggerRing();
                ringInterval = setInterval(triggerRing, callStatus === 'incoming' ? 2200 : 2600);
            }
        }

        return () => {
            Vibration.cancel();
            if (ringInterval) clearInterval(ringInterval);
            if (audioCtx) {
                audioCtx.close().catch(() => { });
            }
        };
    }, [callStatus]);

    // Bộ đếm thời lượng cuộc gọi
    useEffect(() => {
        let timer: any;
        if (callStatus === 'connected') {
            timer = setInterval(() => {
                setCallDuration((prev) => prev + 1);
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [callStatus]);

    const formatDuration = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    const handleAcceptCall = async () => {
        setCallStatus('connecting');
        await initWebRTCSession();
        sendCallSignal({ type: 'accept' });
        if (!webrtcSupported) {
            setCallStatus('connected');
        }
    };

    const handleRejectCall = () => {
        sendCallSignal({ type: 'reject' });
        closeCallScreen();
    };

    const handleEndCall = () => {
        sendCallSignal({ type: callStatus === 'incoming' ? 'reject' : 'hangup' });
        closeCallScreen();
    };

    const handleToggleMute = () => {
        const nextMuted = !isMuted;
        setIsMuted(nextMuted);
        webrtcRef.current?.setMuted(nextMuted);
    };

    const handleToggleSpeaker = () => {
        const nextSpeaker = !isSpeaker;
        setIsSpeaker(nextSpeaker);
        webrtcRef.current?.setSpeakerEnabled(nextSpeaker);
    };

    const handleSwitchToCellular = () => {
        if (!partnerPhone) {
            Alert.alert('Thông báo', 'Chưa có số điện thoại của đối tác.');
            return;
        }
        sendCallSignal({ type: 'hangup' });
        Linking.openURL(`tel:${partnerPhone.replace(/\s+/g, '')}`);
        closeCallScreen();
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#0f172a' }}>
            {/* Top Bar Back Button */}
            <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
                <TouchableOpacity
                    onPress={handleEndCall}
                    style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255, 255, 255, 0.15)', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <ArrowLeft size={20} color="#ffffff" />
                </TouchableOpacity>
            </View>
            <View style={{ flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingVertical: 24, paddingHorizontal: 24 }}>
                {/* Header Info */}
                <View style={{ alignItems: 'center', gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 9999, backgroundColor: audioReady ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.08)' }}>
                        <ShieldCheck size={13} color={audioReady ? '#34d399' : '#94a3b8'} />
                        <Text style={{ color: '#e2e8f0', fontSize: 11, fontWeight: '600' }}>
                            Cuộc gọi miễn phí
                        </Text>
                    </View>

                    <Text style={{ fontSize: 28, fontWeight: '800', color: '#ffffff', marginTop: 12, textAlign: 'center' }}>
                        {partnerName}
                    </Text>
                    <Text style={{ fontSize: 14, color: '#94a3b8', fontWeight: '600' }}>
                        {partnerRole}
                    </Text>
                    <Text style={{ fontSize: 15, color: callStatus === 'connected' ? '#34d399' : '#f59e0b', fontWeight: '700', marginTop: 4 }}>
                        {callStatus === 'connected'
                            ? formatDuration(callDuration)
                            : callStatus === 'incoming'
                                ? 'Đang gọi cho bạn...'
                                : callStatus === 'connecting'
                                    ? 'Đang kết nối...'
                                    : 'Đang đổ chuông...'}
                    </Text>
                </View>

                {/* Avatar & Wave Animation */}
                <View style={{ position: 'relative', width: 220, height: 220, justifyContent: 'center', alignItems: 'center' }}>
                    <Animated.View
                        style={{
                            position: 'absolute',
                            width: 200,
                            height: 200,
                            borderRadius: 100,
                            backgroundColor: 'rgba(37, 99, 235, 0.15)',
                            transform: [{ scale: waveAnim1 }],
                        }}
                    />
                    <Animated.View
                        style={{
                            position: 'absolute',
                            width: 160,
                            height: 160,
                            borderRadius: 80,
                            backgroundColor: 'rgba(59, 130, 246, 0.2)',
                            transform: [{ scale: waveAnim2 }],
                        }}
                    />

                    <LinearGradient
                        colors={['#1d4ed8', '#2563eb']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{ width: 110, height: 110, borderRadius: 55, padding: 3, justifyContent: 'center', alignItems: 'center' }}
                    >
                        <View style={{ width: '100%', height: '100%', borderRadius: 55, backgroundColor: '#1e293b', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
                            {partnerAvatar && !avatarError ? (
                                <Image
                                    source={{ uri: partnerAvatar }}
                                    style={{ width: '100%', height: '100%' }}
                                    resizeMode="cover"
                                    onError={() => setAvatarError(true)}
                                />
                            ) : (
                                <Text style={{ fontSize: 34, fontWeight: '800', color: '#ffffff' }}>
                                    {partnerInitials}
                                </Text>
                            )}
                        </View>
                    </LinearGradient>
                </View>

                {/* Call Control Buttons */}
                <View style={{ width: '100%', gap: 24, alignItems: 'center' }}>
                    {/* Tùy chọn chuyển sang gọi SIM di động (chỉ hiển thị trên Mobile khi có SĐT) */}
                    {Platform.OS !== 'web' && !!partnerPhone && (
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={handleSwitchToCellular}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 8,
                                paddingHorizontal: 16,
                                paddingVertical: 10,
                                backgroundColor: 'transparent',
                            }}
                        >
                            <PhoneForwarded size={16} color="#60a5fa" />
                            <Text style={{ color: '#60a5fa', fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' }}>
                                Gọi qua số điện thoại ({partnerPhone})
                            </Text>
                        </TouchableOpacity>
                    )}

                    {/* Hàng nút điều khiển */}
                    {callStatus === 'incoming' ? (
                        <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', width: '100%', paddingHorizontal: 40 }}>
                            <TouchableOpacity
                                activeOpacity={0.9}
                                onPress={handleRejectCall}
                                style={{
                                    width: 72,
                                    height: 72,
                                    borderRadius: 36,
                                    backgroundColor: '#ef4444',
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    shadowColor: '#ef4444',
                                    shadowOffset: { width: 0, height: 6 },
                                    shadowOpacity: 0.5,
                                    shadowRadius: 16,
                                    elevation: 8,
                                }}
                            >
                                <PhoneOff size={32} color="#ffffff" />
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.9}
                                onPress={handleAcceptCall}
                                style={{
                                    width: 72,
                                    height: 72,
                                    borderRadius: 36,
                                    backgroundColor: '#10b981',
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    shadowColor: '#10b981',
                                    shadowOffset: { width: 0, height: 6 },
                                    shadowOpacity: 0.5,
                                    shadowRadius: 16,
                                    elevation: 8,
                                }}
                            >
                                <Phone size={32} color="#ffffff" />
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', width: '100%', paddingHorizontal: 20 }}>
                            {/* Nút Mute Mic */}
                            <View style={{ alignItems: 'center', gap: 8 }}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={handleToggleMute}
                                    style={{
                                        width: 56,
                                        height: 56,
                                        borderRadius: 28,
                                        backgroundColor: isMuted ? '#eff6ff' : 'rgba(255, 255, 255, 0.12)',
                                        borderWidth: 1.5,
                                        borderColor: isMuted ? '#2563eb' : 'rgba(255, 255, 255, 0.2)',
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                    }}
                                >
                                    {isMuted ? <MicOff size={24} color="#2563eb" /> : <Mic size={24} color="#ffffff" />}
                                </TouchableOpacity>
                                <Text style={{ color: '#cbd5e1', fontSize: 11, fontWeight: '600' }}>
                                    {isMuted ? 'Đang tắt mic' : 'Mic'}
                                </Text>
                            </View>

                            {/* Nút Ngắt cuộc gọi */}
                            <View style={{ alignItems: 'center', gap: 8 }}>
                                <TouchableOpacity
                                    activeOpacity={0.9}
                                    onPress={handleEndCall}
                                    style={{
                                        width: 72,
                                        height: 72,
                                        borderRadius: 36,
                                        backgroundColor: '#ef4444',
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                        shadowColor: '#ef4444',
                                        shadowOffset: { width: 0, height: 6 },
                                        shadowOpacity: 0.5,
                                        shadowRadius: 16,
                                        elevation: 8,
                                    }}
                                >
                                    <PhoneOff size={32} color="#ffffff" />
                                </TouchableOpacity>
                                <Text style={{ color: '#cbd5e1', fontSize: 11, fontWeight: '600' }}>
                                    Kết thúc
                                </Text>
                            </View>

                            {/* Nút Bật/Tắt Loa */}
                            <View style={{ alignItems: 'center', gap: 8 }}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={handleToggleSpeaker}
                                    style={{
                                        width: 56,
                                        height: 56,
                                        borderRadius: 28,
                                        backgroundColor: isSpeaker ? '#eff6ff' : 'rgba(255, 255, 255, 0.12)',
                                        borderWidth: 1.5,
                                        borderColor: isSpeaker ? '#2563eb' : 'rgba(255, 255, 255, 0.2)',
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                    }}
                                >
                                    {isSpeaker ? <Volume2 size={24} color="#2563eb" /> : <VolumeX size={24} color="#ffffff" />}
                                </TouchableOpacity>
                                <Text style={{ color: '#cbd5e1', fontSize: 11, fontWeight: '600' }}>
                                    {Platform.OS === 'web'
                                        ? (isSpeaker ? 'Đang bật loa' : 'Đang tắt loa')
                                        : (isSpeaker ? 'Loa ngoài' : 'Loa thoại')}
                                </Text>
                            </View>
                        </View>
                    )}
                </View>
            </View>
        </SafeAreaView>
    );
}
