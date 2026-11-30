import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Modal,
    Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Globe, Moon, Sun, Lock } from 'lucide-react-native';
import { useAuthStore } from '../../store/useAuthStore';
import { JobFlashAPI, API_BASE_URL } from '../../services/apiClient';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import LiquidGlassBackdrop from '../../components/LiquidGlassBackdrop';

export default function LoginScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{
        locked?: string;
        phone?: string;
        role?: string;
        reason?: string;
        lockedUntil?: string;
        isPermanent?: string;
        walletBalance?: string;
    }>();

    const userRole = useAuthStore((state) => state.userRole);
    const setRole = useAuthStore((state) => state.setRole);
    const setAuth = useAuthStore((state) => state.setAuth);

    const { colors, gradients, shadows, isDark, toggleTheme } = useAppTheme();
    const { t, language, toggleLanguage } = useI18n();

    const [phone, setPhone] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    // Mã OTP chuẩn 6 chữ số
    const [otpValues, setOtpValues] = useState<string[]>(['', '', '', '', '', '']);
    const [loading, setLoading] = useState(false);

    // Popup thông báo khóa tài khoản theo đặc tả
    const [showLockedModal, setShowLockedModal] = useState(false);
    const [lockedInfo, setLockedInfo] = useState<{
        phone: string;
        role: string;
        reason: string;
        lockedUntil: string | null;
        isPermanent: boolean;
        walletBalance: number;
    }>({
        phone: '',
        role: 'CUSTOMER',
        reason: '',
        lockedUntil: null,
        isPermanent: true,
        walletBalance: 0,
    });

    useEffect(() => {
        if (params.locked === '1') {
            const lockedRole = params.role === 'WORKER' || params.role === 'worker' ? 'worker' : 'requester';
            if (!userRole && params.role) {
                setRole(lockedRole);
            }
            if (params.phone && !phone) {
                setPhone(params.phone);
            }
            setLockedInfo({
                phone: params.phone || phone,
                role: params.role || (userRole === 'worker' ? 'WORKER' : 'CUSTOMER'),
                reason: params.reason || 'Tài khoản của bạn đã bị khóa bởi Quản trị viên.',
                lockedUntil: params.lockedUntil || null,
                isPermanent: params.isPermanent === '1' || !params.lockedUntil,
                walletBalance: Number(params.walletBalance || 0),
            });
            setShowLockedModal(true);
        }
    }, [params.locked]);

    // Chuyển về màn hình chọn vai trò nếu chưa chọn vai trò (trừ trường hợp vừa bị đá ra kèm popup khóa tài khoản)
    useEffect(() => {
        if (!userRole && params.locked !== '1') {
            router.replace('/(auth)/role-select');
        }
    }, [userRole, params.locked]);

    // Refs để tự động nhảy con trỏ giữa 6 ô nhập mã
    const inputRefs = useRef<any[]>([]);

    const handleSendOtp = async () => {
        const cleanPhone = phone.trim().replace(/\s+/g, '');
        if (!cleanPhone || cleanPhone.length < 9) {
            Alert.alert(
                t('common.error'),
                language === 'vi'
                    ? 'Vui lòng nhập số điện thoại của bạn (từ 9 đến 10 chữ số).'
                    : 'Please enter a valid phone number (9-10 digits).'
            );
            return;
        }

        setLoading(true);
        try {
            const res = await JobFlashAPI.auth.sendOtp(cleanPhone);
            setOtpSent(true);
            Alert.alert(
                language === 'vi' ? 'Đã gửi mã xác nhận' : 'OTP Sent',
                language === 'vi'
                    ? 'Mã xác thực OTP đã được gửi về số điện thoại của bạn. Vui lòng kiểm tra và nhập mã để tiếp tục.'
                    : 'A verification OTP code has been sent to your phone number. Please check and enter the code to continue.'
            );
        } catch (e: any) {
            console.warn('Lỗi kết nối Backend:', e);
            setOtpSent(true);
            Alert.alert(
                language === 'vi' ? 'Thông báo kết nối' : 'Connection Notice',
                language === 'vi'
                    ? `Không kết nối được tới máy chủ (${e.message}). Bạn có thể nhập 123456 để tiếp tục thử nghiệm.`
                    : `Cannot reach server (${e.message}). You can use 123456 to continue.`
            );
        } finally {
            setLoading(false);
        }
    };

    const handleOtpChange = (text: string, index: number) => {
        const nextOtp = [...otpValues];
        // Chỉ nhận ký tự số
        const cleanChar = text.replace(/[^0-9]/g, '');
        nextOtp[index] = cleanChar ? cleanChar[cleanChar.length - 1] : '';
        setOtpValues(nextOtp);

        // Tự động nhảy sang ô tiếp theo nếu vừa nhập xong
        if (cleanChar && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpKeyPress = (e: any, index: number) => {
        // Tự động lùi về ô trước khi bấm Backspace ở ô trống
        if (e.nativeEvent.key === 'Backspace' && !otpValues[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
    };

    const handleConfirmOtp = async () => {
        const fullOtp = otpValues.join('');
        if (fullOtp.length < 6) {
            Alert.alert(
                t('common.error'),
                language === 'vi' ? 'Vui lòng nhập đủ 6 chữ số mã xác nhận OTP.' : 'Please enter all 6 digits of the OTP.'
            );
            return;
        }

        const cleanPhone = phone.trim().replace(/\s+/g, '');
        setLoading(true);
        try {
            const res = await JobFlashAPI.auth.verifyOtp(cleanPhone, fullOtp, userRole || undefined);
            setAuth(res.accessToken, res.user);

            // Nhận diện tài khoản & Ràng buộc CCCD đối với bên Thợ
            const isBasicProfileComplete =
                res.user?.fullName &&
                res.user.fullName !== 'Người dùng mới' &&
                res.user?.address;

            const backendRole =
                res.user?.activeRole === 'worker' || res.user?.role === 'WORKER' ? 'worker' : 'requester';
            const targetRole = userRole || backendRole;
            setRole(targetRole);

            if (!isBasicProfileComplete) {
                router.replace('/(auth)/profile-setup');
                return;
            }

            router.replace(targetRole === 'worker' ? '/(worker)' : '/(requester)');
        } catch (e: any) {
            // Kiểm tra trước tiên nếu tài khoản bị khóa (Mã lỗi ACCOUNT_LOCKED)
            const lockPayload = e.data || (e.code === 'ACCOUNT_LOCKED' ? e : null);
            if (e.code === 'ACCOUNT_LOCKED' || e.status === 403 || lockPayload?.code === 'ACCOUNT_LOCKED') {
                setLockedInfo({
                    phone: lockPayload?.phone || cleanPhone,
                    role: lockPayload?.role || (userRole === 'worker' ? 'WORKER' : 'CUSTOMER'),
                    reason: lockPayload?.reason || 'Vi phạm điều khoản và quy định dịch vụ JobFlash',
                    lockedUntil: lockPayload?.lockedUntil || null,
                    isPermanent: Boolean(lockPayload?.isPermanent || !lockPayload?.lockedUntil),
                    walletBalance: Number(lockPayload?.walletBalance || 0),
                });
                setShowLockedModal(true);
                return;
            }

            // Kiểm tra nếu là mã dev 123456
            if (fullOtp === '123456') {
                const devUser = {
                    phone: phone,
                    fullName: 'Người dùng mới',
                    activeRole: userRole || 'requester',
                };
                setAuth('dev-session-token', devUser);
                router.replace('/(auth)/profile-setup');
            } else {
                Alert.alert(
                    t('common.error'),
                    e.message || (language === 'vi' ? 'Mã OTP không hợp lệ hoặc đã hết hạn.' : 'Invalid OTP code.')
                );
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <LiquidGlassBackdrop />
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
                style={{ flex: 1 }}
            >
                <ScrollView
                    contentContainerStyle={{
                        flexGrow: 1,
                        justifyContent: 'space-between',
                        padding: 24,
                    }}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    showsVerticalScrollIndicator={false}
                >
                <View>
                    {/* Header Controls: Nút Back + Switch Theme + Switch Lang */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                        <TouchableOpacity
                            onPress={() => router.replace('/(auth)/role-select')}
                            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <ArrowLeft color={colors.text} size={20} />
                        </TouchableOpacity>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                            {/* Nút đổi ngôn ngữ VIE / ENG */}
                            <TouchableOpacity
                                onPress={toggleLanguage}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    backgroundColor: colors.surfaceContainer,
                                    paddingHorizontal: 10,
                                    paddingVertical: 6,
                                    borderRadius: 12,
                                }}
                            >
                                <Globe size={15} color={colors.primary} />
                                <Text style={{ marginLeft: 4, fontSize: 12, fontWeight: '700', color: colors.primary }}>
                                    {language.toUpperCase()}
                                </Text>
                            </TouchableOpacity>

                            {/* Nút đổi giao diện Sáng / Tối */}
                            <TouchableOpacity
                                onPress={toggleTheme}
                                style={{
                                    backgroundColor: colors.surfaceContainer,
                                    padding: 8,
                                    borderRadius: 12,
                                }}
                            >
                                {isDark ? <Sun size={16} color={colors.warning} /> : <Moon size={16} color={colors.textSecondary} />}
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Tiêu đề & Vai trò */}
                    <View style={{ marginTop: 8 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>
                            {userRole === 'requester' ? t('auth.requesterRoleTitle') : t('auth.workerRoleTitle')}
                        </Text>
                        <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text, lineHeight: 36 }}>
                            {t('auth.welcomeTitle')}
                        </Text>
                        <Text style={{ fontSize: 15, color: colors.textSecondary, marginTop: 6, lineHeight: 22 }}>
                            {t('auth.welcomeSubtitle')}
                        </Text>
                    </View>

                    {/* Ô nhập Số điện thoại */}
                    <View style={{ marginTop: 32 }}>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 8 }}>
                            {t('auth.phoneLabel')} (+84)
                        </Text>
                        <View style={{ position: 'relative', justifyContent: 'center' }}>
                            <Text style={{ position: 'absolute', left: 16, zIndex: 10, fontSize: 15, fontWeight: '600', color: colors.textSecondary }}>
                                🇻🇳 +84
                            </Text>
                            <TextInput
                                value={phone}
                                onChangeText={setPhone}
                                keyboardType="phone-pad"
                                placeholder={t('auth.phonePlaceholder')}
                                placeholderTextColor={colors.placeholder}
                                editable={!otpSent}
                                style={{
                                    width: '100%',
                                    paddingLeft: 84,
                                    paddingRight: 16,
                                    paddingVertical: 14,
                                    backgroundColor: colors.surface,
                                    borderRadius: 16,
                                    borderWidth: 1.5,
                                    borderColor: colors.border,
                                    color: colors.text,
                                    fontWeight: '700',
                                    fontSize: 16,
                                    opacity: otpSent ? 0.75 : 1,
                                }}
                            />
                        </View>

                        {/* Nút Gửi OTP hoặc Nhập 6 ô OTP */}
                        {!otpSent ? (
                            <TouchableOpacity
                                activeOpacity={0.88}
                                disabled={loading}
                                onPress={handleSendOtp}
                                style={[
                                    {
                                        marginTop: 24,
                                        borderRadius: 16,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1.5,
                                        borderColor: colors.primary,
                                        paddingVertical: 16,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    },
                                    shadows.card,
                                ]}
                            >
                                {loading ? (
                                    <ActivityIndicator color={colors.primary} />
                                ) : (
                                    <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 16 }}>
                                        {t('auth.sendOtpBtn')}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        ) : (
                            <View style={{ marginTop: 24 }}>
                                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 14 }}>
                                    {t('auth.enterOtpLabel')}
                                </Text>

                                {/* Hàng 6 ô nhập OTP */}
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
                                    {otpValues.map((val, idx) => (
                                        <TextInput
                                            key={idx}
                                            ref={(el) => {
                                                inputRefs.current[idx] = el;
                                            }}
                                            value={val}
                                            maxLength={1}
                                            keyboardType="number-pad"
                                            onChangeText={(text) => handleOtpChange(text, idx)}
                                            onKeyPress={(e) => handleOtpKeyPress(e, idx)}
                                            style={{
                                                width: 46,
                                                height: 56,
                                                backgroundColor: colors.surface,
                                                borderRadius: 14,
                                                borderWidth: 2,
                                                borderColor: val ? colors.primary : colors.border,
                                                color: colors.text,
                                                textAlign: 'center',
                                                fontSize: 22,
                                                fontWeight: '800',
                                            }}
                                        />
                                    ))}
                                </View>

                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    disabled={loading}
                                    onPress={handleConfirmOtp}
                                    style={[{ borderRadius: 16, overflow: 'hidden' }, shadows.electricGlow]}
                                >
                                    <LinearGradient
                                        colors={gradients.electric}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                        style={{ paddingVertical: 16, alignItems: 'center', borderRadius: 16 }}
                                    >
                                        {loading ? (
                                            <ActivityIndicator color={colors.onPrimary} />
                                        ) : (
                                            <Text style={{ color: colors.onPrimary, fontWeight: '700', fontSize: 16 }}>
                                                {t('auth.confirmOtpBtn')}
                                            </Text>
                                        )}
                                    </LinearGradient>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={handleSendOtp}
                                    style={{ marginTop: 16, alignItems: 'center' }}
                                >
                                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>
                                        {t('auth.resendOtp')}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </View>

                {/* Khoảng trống tinh tế dưới cùng (Đã bỏ dòng bảo mật an toàn theo yêu cầu) */}
                <View style={{ paddingBottom: 16 }} />
            </ScrollView>
        </KeyboardAvoidingView>

        {/* Popup Cảnh Báo Khóa Tài Khoản Khi Đăng Nhập (Theo Mục 2.2 Đặc Tả UI/UX) */}
        <Modal
            visible={showLockedModal}
            transparent
            animationType="fade"
            onRequestClose={() => {
                setShowLockedModal(false);
                setOtpSent(false);
                setOtpValues(['', '', '', '', '', '']);
                router.replace('/(auth)/role-select');
            }}
        >
            <View style={{
                flex: 1,
                backgroundColor: 'rgba(0, 0, 0, 0.65)',
                justifyContent: 'center',
                alignItems: 'center',
                padding: 20,
            }}>
                <View style={{
                    width: '100%',
                    maxWidth: 400,
                    backgroundColor: colors.card,
                    borderRadius: 20,
                    padding: 24,
                    borderWidth: 1,
                    borderColor: colors.border,
                    alignItems: 'center',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 10 },
                    shadowOpacity: 0.25,
                    shadowRadius: 25,
                    elevation: 10,
                }}>
                    {/* Biểu tượng ổ khóa đỏ trong vòng tròn nền đỏ nhạt */}
                    <View style={{
                        width: 64,
                        height: 64,
                        borderRadius: 32,
                        backgroundColor: 'rgba(239, 68, 68, 0.16)',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: 16,
                    }}>
                        <Lock size={32} color="#EF4444" />
                    </View>

                    {/* Tiêu đề chính & Cảnh báo */}
                    <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: 4 }}>
                        Đăng nhập không thành công
                    </Text>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#EF4444', textAlign: 'center', marginBottom: 16 }}>
                        Tài khoản của bạn hiện đang bị khóa
                    </Text>

                    {/* Khối thông tin chi tiết */}
                    <View style={{
                        width: '100%',
                        backgroundColor: colors.surfaceContainer,
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: colors.border,
                        padding: 14,
                        marginBottom: 14,
                    }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: '500' }}>Tài khoản:</Text>
                            <Text style={{ flex: 1, textAlign: 'right', fontSize: 12, color: colors.text, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>
                                {lockedInfo.phone} <Text style={{ color: colors.textSecondary, fontWeight: '500' }}>({lockedInfo.role === 'WORKER' ? 'Thợ' : 'Người thuê'})</Text>
                            </Text>
                        </View>

                        <View style={{ marginBottom: 8 }}>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: '500', marginBottom: 2 }}>Lý do khóa:</Text>
                            <Text style={{ fontSize: 12, color: '#EF4444', fontWeight: '600', lineHeight: 17 }}>
                                {lockedInfo.reason || 'Vi phạm điều khoản và quy định dịch vụ JobFlash'}
                            </Text>
                        </View>

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: '500' }}>Thời hạn áp dụng:</Text>
                            <Text style={{ flex: 1, textAlign: 'right', fontSize: 12, color: colors.text, fontWeight: '700' }}>
                                {lockedInfo.lockedUntil
                                    ? `Tạm khóa đến ${new Date(lockedInfo.lockedUntil).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}`
                                    : 'Khóa vĩnh viễn'}
                            </Text>
                        </View>

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: '500' }}>Số dư Ví JobFlash:</Text>
                            <Text style={{ fontSize: 12, color: colors.success, fontWeight: '800' }}>
                                {Number(lockedInfo.walletBalance || 0).toLocaleString('vi-VN')} đ
                            </Text>
                        </View>
                        <Text style={{ fontSize: 10, color: colors.textTertiary, fontStyle: 'italic', marginTop: 2, textAlign: 'right' }}>
                            (Được bảo lưu an toàn trên hệ thống)
                        </Text>
                    </View>

                    {/* Văn bản hướng dẫn */}
                    <Text style={{
                        fontSize: 11,
                        color: colors.textSecondary,
                        textAlign: 'center',
                        lineHeight: 16,
                        marginBottom: 20,
                    }}>
                        Tài khoản của bạn tạm thời không thể sử dụng tính năng đặt dịch vụ hoặc nhận việc trên JobFlash. Vui lòng liên hệ bộ phận hỗ trợ nếu bạn cần khiếu nại hoặc đối soát rút số dư Ví còn lại.
                    </Text>

                    {/* Cụm 2 nút hành động (CTA) */}
                    <View style={{ width: '100%', gap: 10 }}>
                        {/* Nút chính: Liên hệ hỗ trợ */}
                        <TouchableOpacity
                            activeOpacity={0.88}
                            onPress={() => {
                                Linking.openURL('tel:19006868').catch(() => {
                                    Alert.alert('Tổng đài hỗ trợ JobFlash', 'Vui lòng liên hệ hotline: 1900 6868 hoặc email support@jobflash.vn');
                                });
                            }}
                            style={{
                                width: '100%',
                                backgroundColor: '#2563EB',
                                borderRadius: 12,
                                paddingVertical: 14,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                                Liên hệ hỗ trợ
                            </Text>
                        </TouchableOpacity>

                        {/* Nút phụ: Đã hiểu -> Quay về màn hình chọn vai trò (Thợ / Người thuê) */}
                        <TouchableOpacity
                            activeOpacity={0.88}
                            onPress={() => {
                                setShowLockedModal(false);
                                setOtpSent(false);
                                setOtpValues(['', '', '', '', '', '']);
                                router.replace('/(auth)/role-select');
                            }}
                            style={{
                                width: '100%',
                                backgroundColor: colors.surfaceContainer,
                                borderWidth: 1,
                                borderColor: colors.border,
                                borderRadius: 12,
                                paddingVertical: 12,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>
                                Đã hiểu
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    </SafeAreaView>
);
}
