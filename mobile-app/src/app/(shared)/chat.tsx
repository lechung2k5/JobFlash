import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    Modal,
    Linking,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import {
    ArrowLeft,
    Phone,
    Paperclip,
    Send,
    PhoneCall,
    Globe,
    X,
    CheckCheck,
    MessageSquareOff,
    MapPin,
    ExternalLink,
} from 'lucide-react-native';
import { useAuthStore } from '../../store/useAuthStore';
import { useJobTrackingStore } from '../../store/useJobTrackingStore';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { JobFlashAPI } from '../../services/apiClient';
import { SocketClient } from '../../services/socketClient';

const getImagePicker = () => {
    try {
        const pkg = 'expo-image-picker';
        return require(pkg);
    } catch {
        return null;
    }
};

interface MessageItem {
    id: string;
    senderId: string;
    text?: string;
    imageUrl?: string;
    createdAt: string;
    sender?: {
        id: string;
        fullName?: string;
        avatarUrl?: string;
    };
}

const WORKER_QUICK_REPLIES = {
    vi: [
        'Em đang di chuyển tới ạ',
        'Em đã tới điểm hẹn rồi ạ',
        'Anh/chị ra nhận giúp em nhé',
        'Đường hơi kẹt, em tới trễ 5 phút',
    ],
    en: [
        'I am on my way',
        'I have arrived at the location',
        'Please come out when ready',
        'Traffic is heavy, ~5 mins late',
    ],
};

const REQUESTER_QUICK_REPLIES = {
    vi: [
        'Tới nơi gọi mình nhé',
        'Mình đang xuống ngay đây',
        'Nhớ chụp ảnh hàng hóa giúp mình nhé',
        'Cảm ơn bạn nhiều!',
    ],
    en: [
        'Call me when you arrive',
        'Coming down right now',
        'Please remember to take a photo',
        'Thank you!',
    ],
};

export default function ChatScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{
        jobId?: string;
        partnerId?: string;
        partnerName?: string;
        partnerPhone?: string;
        partnerAvatar?: string;
    }>();
    const userRole = useAuthStore((state) => state.userRole);
    const currentUser = useAuthStore((state) => state.user);
    const activeJob = useJobTrackingStore((state) => state.activeJob);
    const activeWorkerAssignment = useJobTrackingStore((state) => state.activeWorkerAssignment);
    const { colors, gradients, shadows } = useAppTheme();
    const { t, language } = useI18n();

    const jobId =
        params.jobId ||
        (userRole === 'worker' ? activeWorkerAssignment?.jobId : activeJob?.id);

    const partnerId =
        params.partnerId ||
        (userRole === 'worker' ? '' : activeJob?.workers?.[0]?.id || '');

    const partner =
        userRole === 'worker'
            ? {
                  name:
                      params.partnerName ||
                      activeWorkerAssignment?.requesterName ||
                      (language === 'vi' ? 'Người thuê' : 'Client'),
                  role: language === 'vi' ? 'Người Thuê Việc' : 'Client',
                  phone: params.partnerPhone || activeWorkerAssignment?.requesterPhone || '',
                  avatarUrl: params.partnerAvatar || '',
              }
            : {
                  name:
                      params.partnerName ||
                      activeJob?.workers?.[0]?.name ||
                      (language === 'vi' ? 'Đối tác thợ' : 'Worker'),
                  role: language === 'vi' ? 'Đối Tác Thợ' : 'Worker',
                  phone: params.partnerPhone || activeJob?.workers?.[0]?.phone || '',
                  avatarUrl: params.partnerAvatar || activeJob?.workers?.[0]?.avatarUrl || '',
              };

    const partnerInitials =
        partner.name
            .split(' ')
            .filter(Boolean)
            .slice(-2)
            .map((w) => w[0]?.toUpperCase() || '')
            .join('') || 'JF';

    const quickReplies =
        userRole === 'worker'
            ? WORKER_QUICK_REPLIES[language === 'vi' ? 'vi' : 'en']
            : REQUESTER_QUICK_REPLIES[language === 'vi' ? 'vi' : 'en'];

    const [messages, setMessages] = useState<MessageItem[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [uploadingImage, setUploadingImage] = useState<boolean>(false);
    const [sendingLocation, setSendingLocation] = useState<boolean>(false);
    const [inputMsg, setInputMsg] = useState('');
    const [showCallModal, setShowCallModal] = useState(false);
    const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
    const scrollRef = useRef<ScrollView>(null);

    useEffect(() => {
        if (!jobId) return;
        let isMounted = true;
        setLoading(true);
        useJobTrackingStore.getState().clearUnreadChat();

        SocketClient.emit('job:join_room', { jobId });

        JobFlashAPI.jobs
            .getJobMessages(jobId, partnerId || undefined)
            .then((list) => {
                if (isMounted && Array.isArray(list)) {
                    setMessages(list);
                    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 100);
                }
            })
            .catch(() => {})
            .finally(() => {
                if (isMounted) setLoading(false);
            });

        const offNewMsg = SocketClient.on('chat:new_message', (msg: MessageItem & { jobId?: string; receiverId?: string }) => {
            if (!msg?.id) return;
            if (msg.jobId && msg.jobId !== jobId) return;
            if (partnerId && msg.receiverId) {
                const isThisPair =
                    (msg.senderId === partnerId && msg.receiverId === currentUser?.id) ||
                    (msg.senderId === currentUser?.id && msg.receiverId === partnerId);
                if (!isThisPair) return;
            }
            setMessages((prev) => {
                if (prev.some((m) => m.id === msg.id)) return prev;
                return [...prev, msg];
            });
            setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
        });

        return () => {
            isMounted = false;
            offNewMsg();
        };
    }, [jobId, partnerId, currentUser?.id]);

    const sendTextMessage = (rawText: string) => {
        const cleanText = rawText.trim();
        if (!cleanText || !jobId || !currentUser?.id) return;

        SocketClient.emit('chat:send_message', {
            jobId,
            senderId: currentUser.id,
            receiverId: partnerId || undefined,
            text: cleanText,
        });
    };

    const handleSendText = () => {
        if (!inputMsg.trim()) return;
        sendTextMessage(inputMsg);
        setInputMsg('');
    };

    const handleShareLocation = async () => {
        if (!jobId || !currentUser?.id) return;
        setSendingLocation(true);
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert(
                    t('common.error'),
                    language === 'vi' ? 'Vui lòng cấp quyền vị trí để chia sẻ GPS.' : 'Please grant location permission.'
                );
                return;
            }
            const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            const url = `https://www.google.com/maps?q=${loc.coords.latitude},${loc.coords.longitude}`;
            sendTextMessage(
                language === 'vi'
                    ? `📍 Vị trí hiện tại của tôi:\n${url}`
                    : `📍 My current location:\n${url}`
            );
        } catch {
            Alert.alert(t('common.error'), language === 'vi' ? 'Không thể lấy vị trí hiện tại.' : 'Cannot get current location.');
        } finally {
            setSendingLocation(false);
        }
    };

    const uploadAndSendAsset = async (asset: any) => {
        if (!jobId || !currentUser?.id) return;
        setUploadingImage(true);
        try {
            const fileData = asset.base64
                ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
                : asset.uri;
            const res = await JobFlashAPI.upload.uploadImage(fileData, 'jobflash/chat');
            const imageUrl = res?.data?.url;
            if (!imageUrl) throw new Error('Upload failed');
            SocketClient.emit('chat:send_message', {
                jobId,
                senderId: currentUser.id,
                receiverId: partnerId || undefined,
                imageUrl,
            });
        } catch (err: any) {
            Alert.alert(t('common.error'), err?.message || (language === 'vi' ? 'Không thể gửi ảnh.' : 'Failed to send photo.'));
        } finally {
            setUploadingImage(false);
        }
    };

    const handlePickAndSendImage = () => {
        if (!jobId) return;
        const ImagePicker = getImagePicker();
        if (!ImagePicker) {
            Alert.alert(t('common.error'), language === 'vi' ? 'Thiết bị chưa hỗ trợ chọn ảnh.' : 'Image picker unavailable.');
            return;
        }

        Alert.alert(
            language === 'vi' ? 'Gửi hình ảnh' : 'Send Photo',
            language === 'vi' ? 'Chọn nguồn ảnh để gửi:' : 'Choose photo source:',
            [
                {
                    text: language === 'vi' ? 'Chụp ảnh từ Camera' : 'Take Photo',
                    onPress: async () => {
                        try {
                            const { status } = await ImagePicker.requestCameraPermissionsAsync();
                            if (status !== 'granted') return;
                            const result = await ImagePicker.launchCameraAsync({
                                mediaTypes: ['images'],
                                quality: 0.65,
                                base64: true,
                            });
                            if (!result.canceled && result.assets?.[0]) {
                                await uploadAndSendAsset(result.assets[0]);
                            }
                        } catch {
                            Alert.alert(t('common.error'), language === 'vi' ? 'Không thể mở Camera.' : 'Cannot open Camera.');
                        }
                    },
                },
                {
                    text: language === 'vi' ? 'Chọn từ Thư viện ảnh' : 'Photo Library',
                    onPress: async () => {
                        try {
                            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                            if (status !== 'granted') return;
                            const result = await ImagePicker.launchImageLibraryAsync({
                                mediaTypes: ['images'],
                                quality: 0.65,
                                base64: true,
                            });
                            if (!result.canceled && result.assets?.[0]) {
                                await uploadAndSendAsset(result.assets[0]);
                            }
                        } catch {
                            Alert.alert(t('common.error'), language === 'vi' ? 'Không thể mở Thư viện ảnh.' : 'Cannot open Photo Library.');
                        }
                    },
                },
                { text: t('common.cancel'), style: 'cancel' },
            ]
        );
    };

    const handleStartInAppCall = () => {
        setShowCallModal(false);
        router.push({
            pathname: '/(shared)/call',
            params: {
                partnerId: partnerId || '',
                jobId: jobId || '',
                name: partner.name,
                role: partner.role,
                phone: partner.phone,
                avatar: (partner as any).avatar || (partner as any).avatarUrl || '',
            },
        });
    };

    const handleStartCellularCall = () => {
        setShowCallModal(false);
        if (!partner.phone) {
            Alert.alert(t('common.error'), language === 'vi' ? 'Chưa có số điện thoại.' : 'Phone number unavailable.');
            return;
        }
        const cleanPhone = partner.phone.replace(/\s+/g, '');
        Linking.openURL(`tel:${cleanPhone}`).catch(() => {
            Alert.alert(t('common.error'), language === 'vi' ? 'Không thể mở trình quay số.' : 'Cannot open dialer.');
        });
    };

    const formatTime = (iso: string) => {
        try {
            return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch {
            return '';
        }
    };

    const extractMapUrl = (txt?: string) => {
        if (!txt) return null;
        const match = txt.match(/https:\/\/www\.google\.com\/maps\?q=[^\s]+/);
        return match ? match[0] : null;
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <KeyboardAvoidingView
                behavior="padding"
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
                style={{ flex: 1, justifyContent: 'space-between' }}
            >
                {/* Header */}
                <View
                    style={{
                        paddingHorizontal: 16,
                        paddingVertical: 12,
                        borderBottomWidth: 1,
                        borderBottomColor: colors.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: colors.surface,
                    }}
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                        <TouchableOpacity
                            onPress={() => router.back()}
                            style={{
                                width: 40,
                                height: 40,
                                borderRadius: 20,
                                backgroundColor: colors.surfaceContainer,
                                borderWidth: 1,
                                borderColor: colors.border,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <ArrowLeft size={20} color={colors.text} />
                        </TouchableOpacity>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                            {partner.avatarUrl ? (
                                <Image source={{ uri: partner.avatarUrl }} style={{ width: 40, height: 40, borderRadius: 20 }} contentFit="cover" />
                            ) : (
                                <LinearGradient
                                    colors={gradients.electric}
                                    style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}
                                >
                                    <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 13 }}>{partnerInitials}</Text>
                                </LinearGradient>
                            )}
                            <View style={{ flex: 1 }}>
                                <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                    {partner.name}
                                </Text>
                                <Text numberOfLines={1} style={{ fontSize: 11, color: '#16a34a', fontWeight: '700' }}>
                                    ● {partner.role}
                                </Text>
                            </View>
                        </View>
                    </View>

                    {!!partner.phone && (
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => setShowCallModal(true)}
                            style={{
                                width: 40,
                                height: 40,
                                borderRadius: 20,
                                backgroundColor: '#dcfce7',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Phone size={18} color="#16a34a" />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Messages */}
                {!jobId ? (
                    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }}>
                        <MessageSquareOff size={42} color={colors.textSecondary} />
                        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
                            {language === 'vi' ? 'Chưa có cuộc trò chuyện đang hoạt động' : 'No active chat room'}
                        </Text>
                    </View>
                ) : (
                    <ScrollView
                        ref={scrollRef}
                        style={{ flex: 1 }}
                        contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        {loading ? (
                            <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
                        ) : messages.length === 0 ? (
                            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 }}>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center' }}>
                                    {language === 'vi'
                                        ? 'Hãy gửi tin nhắn đầu tiên hoặc chọn câu trả lời nhanh bên dưới.'
                                        : 'Send a message or tap a quick reply below.'}
                                </Text>
                            </View>
                        ) : (
                            messages.map((m) => {
                                const isMe = m.senderId === currentUser?.id;
                                const mapUrl = extractMapUrl(m.text);
                                return (
                                    <View
                                        key={m.id}
                                        style={{
                                            alignSelf: isMe ? 'flex-end' : 'flex-start',
                                            maxWidth: '82%',
                                            gap: 4,
                                        }}
                                    >
                                        {!isMe && m.sender?.fullName && (
                                            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textSecondary, marginLeft: 4 }}>
                                                {m.sender.fullName}
                                            </Text>
                                        )}
                                        <View
                                            style={[
                                                {
                                                    paddingHorizontal: m.imageUrl ? 6 : 14,
                                                    paddingVertical: m.imageUrl ? 6 : 10,
                                                    borderRadius: 18,
                                                    backgroundColor: isMe ? colors.primary : colors.surface,
                                                    borderWidth: isMe ? 0 : 1,
                                                    borderColor: colors.border,
                                                    gap: 6,
                                                },
                                                !isMe && shadows.card,
                                            ]}
                                        >
                                            {m.imageUrl ? (
                                                <TouchableOpacity activeOpacity={0.9} onPress={() => setZoomImageUrl(m.imageUrl!)}>
                                                    <Image
                                                        source={{ uri: m.imageUrl }}
                                                        style={{ width: 200, height: 150, borderRadius: 12 }}
                                                        contentFit="cover"
                                                    />
                                                </TouchableOpacity>
                                            ) : (
                                                <>
                                                    <Text style={{ fontSize: 14, color: isMe ? '#ffffff' : colors.text, lineHeight: 20 }}>
                                                        {mapUrl
                                                            ? (language === 'vi' ? '📍 Đã chia sẻ vị trí hiện tại' : '📍 Shared current location')
                                                            : m.text}
                                                    </Text>
                                                    {!!mapUrl && (
                                                        <TouchableOpacity
                                                            activeOpacity={0.85}
                                                            onPress={() => Linking.openURL(mapUrl)}
                                                            style={{
                                                                flexDirection: 'row',
                                                                alignItems: 'center',
                                                                gap: 5,
                                                                paddingHorizontal: 10,
                                                                paddingVertical: 6,
                                                                borderRadius: 10,
                                                                backgroundColor: isMe ? 'rgba(255,255,255,0.2)' : colors.primary + '15',
                                                            }}
                                                        >
                                                            <ExternalLink size={12} color={isMe ? '#ffffff' : colors.primary} />
                                                            <Text style={{ fontSize: 12, fontWeight: '700', color: isMe ? '#ffffff' : colors.primary }}>
                                                                {language === 'vi' ? 'Mở trên Google Maps' : 'Open in Google Maps'}
                                                            </Text>
                                                        </TouchableOpacity>
                                                    )}
                                                </>
                                            )}
                                        </View>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: isMe ? 'flex-end' : 'flex-start',
                                                gap: 4,
                                            }}
                                        >
                                            <Text style={{ fontSize: 10, color: colors.textSecondary }}>{formatTime(m.createdAt)}</Text>
                                            {isMe && <CheckCheck size={12} color={colors.primary} />}
                                        </View>
                                    </View>
                                );
                            })
                        )}
                    </ScrollView>
                )}

                {/* Quick Replies + Input Bar */}
                {!!jobId && (
                    <View style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4, gap: 8 }}
                        >
                            {quickReplies.map((phrase, idx) => (
                                <TouchableOpacity
                                    key={idx}
                                    activeOpacity={0.8}
                                    onPress={() => sendTextMessage(phrase)}
                                    style={{
                                        paddingHorizontal: 12,
                                        paddingVertical: 6,
                                        borderRadius: 9999,
                                        backgroundColor: colors.surfaceContainer,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                    }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>{phrase}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <View
                            style={{
                                paddingHorizontal: 12,
                                paddingVertical: 8,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 8,
                            }}
                        >
                            <TouchableOpacity
                                onPress={handlePickAndSendImage}
                                disabled={uploadingImage}
                                style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: 19,
                                    backgroundColor: colors.surfaceContainer,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                {uploadingImage ? (
                                    <ActivityIndicator size="small" color={colors.primary} />
                                ) : (
                                    <Paperclip size={17} color={colors.textSecondary} />
                                )}
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={handleShareLocation}
                                disabled={sendingLocation}
                                style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: 19,
                                    backgroundColor: colors.surfaceContainer,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                {sendingLocation ? (
                                    <ActivityIndicator size="small" color={colors.primary} />
                                ) : (
                                    <MapPin size={17} color={colors.primary} />
                                )}
                            </TouchableOpacity>
                            <TextInput
                                value={inputMsg}
                                onChangeText={setInputMsg}
                                onFocus={() => {
                                    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 180);
                                }}
                                placeholder={language === 'vi' ? 'Nhập tin nhắn...' : 'Type a message...'}
                                placeholderTextColor={colors.placeholder}
                                style={{
                                    flex: 1,
                                    backgroundColor: colors.surfaceContainer,
                                    borderRadius: 20,
                                    paddingHorizontal: 14,
                                    paddingVertical: 9,
                                    fontSize: 14,
                                    color: colors.text,
                                }}
                                onSubmitEditing={handleSendText}
                                returnKeyType="send"
                            />
                            <TouchableOpacity
                                onPress={handleSendText}
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 20,
                                    backgroundColor: colors.primary,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Send size={17} color="#ffffff" />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* Zoom Image Modal */}
                <Modal visible={!!zoomImageUrl} transparent animationType="fade" onRequestClose={() => setZoomImageUrl(null)}>
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', padding: 20 }}>
                        <TouchableOpacity
                            onPress={() => setZoomImageUrl(null)}
                            style={{ alignSelf: 'flex-end', marginBottom: 12, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}
                        >
                            <X size={20} color="#ffffff" />
                        </TouchableOpacity>
                        {!!zoomImageUrl && (
                            <Image source={{ uri: zoomImageUrl }} style={{ width: '100%', height: 380, borderRadius: 16 }} contentFit="contain" />
                        )}
                    </View>
                </Modal>

                {/* Call Modal */}
                <Modal visible={showCallModal} transparent animationType="fade">
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 24 }}>
                        <View style={{ backgroundColor: colors.surface, borderRadius: 24, padding: 20, gap: 12 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                                    {language === 'vi' ? 'Chọn hình thức gọi' : 'Choose Call Method'}
                                </Text>
                                <TouchableOpacity onPress={() => setShowCallModal(false)}>
                                    <X size={20} color={colors.textSecondary} />
                                </TouchableOpacity>
                            </View>
                            <TouchableOpacity
                                onPress={handleStartInAppCall}
                                style={{
                                    padding: 14,
                                    borderRadius: 14,
                                    backgroundColor: colors.primary + '15',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 10,
                                }}
                            >
                                <Globe size={18} color={colors.primary} />
                                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>
                                    {t('chat.appCall')}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={handleStartCellularCall}
                                style={{
                                    padding: 14,
                                    borderRadius: 14,
                                    backgroundColor: '#dcfce7',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 10,
                                }}
                            >
                                <PhoneCall size={18} color="#16a34a" />
                                <Text style={{ fontSize: 14, fontWeight: '700', color: '#16a34a' }}>
                                    {t('chat.phoneCall')} ({partner.phone})
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
