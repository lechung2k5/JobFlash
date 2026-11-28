import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Modal, TextInput, Platform } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    User,
    Star,
    History,
    CreditCard,
    Bell,
    Headphones,
    FileText,
    ChevronRight,
    RefreshCw,
    Globe,
    Moon,
    Sun,
    LogOut,
    Edit3,
    ShieldCheck,
    AlertCircle,
    Check,
    Phone,
    MapPin,
    Mail,
    Calendar,
    Wallet,
    ScanLine,
    ArrowLeft,
    Camera,
    Lock,
    Trash2,
    X,
} from 'lucide-react-native';

const getImagePicker = () => {
    try {
        const pkg = 'expo-image-picker';
        return require(pkg);
    } catch {
        return null;
    }
};
import { useAuthStore } from '../../store/useAuthStore';
import { JobFlashAPI } from '../../services/apiClient';
import GlassBottomBar from '../../components/GlassBottomBar';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';

export default function ProfileScreen() {
    const router = useRouter();
    const token = useAuthStore((state) => state.token);
    const userRole = useAuthStore((state) => state.userRole);
    const currentUser = useAuthStore((state) => state.user);
    const setRole = useAuthStore((state) => state.setRole);
    const setAuth = useAuthStore((state) => state.setAuth);
    const logout = useAuthStore((state) => state.logout);

    const { colors, gradients, shadows, isDark, toggleTheme } = useAppTheme();
    const { t, language, toggleLanguage } = useI18n();

    const [isRefreshing, setIsRefreshing] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editName, setEditName] = useState('');
    const [editEmail, setEditEmail] = useState('');
    const [editAddress, setEditAddress] = useState('');
    const [editGender, setEditGender] = useState<'MALE' | 'FEMALE' | 'OTHER'>('MALE');
    const [editDob, setEditDob] = useState('');
    const [savingProfile, setSavingProfile] = useState(false);
    const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
    const [showPinModal, setShowPinModal] = useState(false);
    const [newPin, setNewPin] = useState('');
    const [confirmPin, setConfirmPin] = useState('');

    // Tự động đồng bộ dữ liệu mới nhất từ máy chủ khi vào màn hình
    useEffect(() => {
        let isMounted = true;
        const fetchLatestProfile = async () => {
            if (!token) return;
            try {
                setIsRefreshing(true);
                const freshUser = await JobFlashAPI.users.getMe();
                if (isMounted && freshUser && freshUser.id) {
                    setAuth(token, freshUser);
                }
            } catch (err: any) {
                console.warn('Lỗi đồng bộ hồ sơ từ máy chủ:', err?.message);
            } finally {
                if (isMounted) setIsRefreshing(false);
            }
        };

        fetchLatestProfile();
        return () => {
            isMounted = false;
        };
    }, []);

    const handlePickAvatar = () => {
        const ImagePicker = getImagePicker();
        if (!ImagePicker) {
            Alert.alert(t('common.error'), language === 'vi' ? 'Thiết bị chưa hỗ trợ trình chọn ảnh.' : 'Image picker unavailable.');
            return;
        }
        const uploadAvatarAsset = async (asset: any) => {
            setUploadingAvatar(true);
            try {
                const fileData = asset.base64
                    ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
                    : asset.uri;
                const res = await JobFlashAPI.upload.uploadImage(fileData, 'jobflash/avatars');
                const avatarUrl = res?.data?.url;
                if (!avatarUrl) throw new Error('Upload failed');
                const updatedUser = await JobFlashAPI.users.updateProfile({ avatarUrl });
                if (token && updatedUser) setAuth(token, updatedUser);
            } catch (err: any) {
                Alert.alert(t('common.error'), err?.message || (language === 'vi' ? 'Không thể cập nhật ảnh đại diện.' : 'Failed to update avatar.'));
            } finally {
                setUploadingAvatar(false);
            }
        };

        Alert.alert(
            language === 'vi' ? 'Đổi ảnh đại diện' : 'Change Avatar',
            language === 'vi' ? 'Chọn nguồn ảnh' : 'Choose photo source',
            [
                {
                    text: language === 'vi' ? 'Chụp ảnh' : 'Camera',
                    onPress: async () => {
                        const { status } = await ImagePicker.requestCameraPermissionsAsync();
                        if (status !== 'granted') return;
                        const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.65, base64: true });
                        if (!result.canceled && result.assets?.[0]) await uploadAvatarAsset(result.assets[0]);
                    },
                },
                {
                    text: language === 'vi' ? 'Thư viện ảnh' : 'Library',
                    onPress: async () => {
                        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                        if (status !== 'granted') return;
                        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.65, base64: true });
                        if (!result.canceled && result.assets?.[0]) await uploadAvatarAsset(result.assets[0]);
                    },
                },
                { text: t('common.cancel'), style: 'cancel' },
            ]
        );
    };

    const handleOpenEditProfile = () => {
        setEditName(currentUser?.fullName && currentUser.fullName !== 'Người dùng mới' ? currentUser.fullName : '');
        setEditEmail(currentUser?.email || '');
        setEditAddress(currentUser?.address || currentUser?.workerProfile?.currentAddress || '');
        const g = (currentUser?.gender || currentUser?.workerProfile?.gender || 'MALE').toUpperCase();
        setEditGender(g === 'FEMALE' ? 'FEMALE' : g === 'OTHER' ? 'OTHER' : 'MALE');
        const rawDob = currentUser?.dateOfBirth || currentUser?.workerProfile?.dateOfBirth;
        setEditDob(rawDob ? formatDob(rawDob) : '');
        setShowEditModal(true);
    };

    const handleSaveInlineProfile = async () => {
        if (!editName.trim()) {
            Alert.alert(t('common.error'), language === 'vi' ? 'Vui lòng nhập họ và tên.' : 'Please enter your name.');
            return;
        }
        let isoDob: string | undefined;
        if (editDob.trim()) {
            const parts = editDob.trim().split('/');
            if (parts.length === 3 && parts[0].length === 2 && parts[1].length === 2 && parts[2].length === 4) {
                isoDob = `${parts[2]}-${parts[1]}-${parts[0]}`;
            } else {
                Alert.alert(t('common.error'), language === 'vi' ? 'Ngày sinh vui lòng nhập theo dạng DD/MM/YYYY.' : 'Use DD/MM/YYYY for DOB.');
                return;
            }
        }
        setSavingProfile(true);
        try {
            const updatedUser = await JobFlashAPI.users.updateProfile({
                fullName: editName.trim(),
                email: editEmail.trim() || undefined,
                address: editAddress.trim() || undefined,
                gender: editGender,
                dateOfBirth: isoDob,
            });
            if (token && updatedUser) setAuth(token, updatedUser);
            setShowEditModal(false);
            Alert.alert(t('common.success'), language === 'vi' ? 'Đã cập nhật thông tin cá nhân!' : 'Profile updated!');
        } catch (err: any) {
            Alert.alert(t('common.error'), err?.message || (language === 'vi' ? 'Không thể lưu hồ sơ.' : 'Failed to save profile.'));
        } finally {
            setSavingProfile(false);
        }
    };

    const handleSaveWalletPin = async () => {
        if (!/^\d{6}$/.test(newPin) || newPin !== confirmPin) {
            Alert.alert(
                t('common.error'),
                language === 'vi' ? 'Mã PIN phải gồm đúng 6 chữ số và trùng khớp nhau.' : 'PIN must be 6 digits and match.'
            );
            return;
        }
        const userId = currentUser?.id || 'default';
        await AsyncStorage.setItem(`jobflash_wallet_pin_${userId}`, newPin);
        setNewPin('');
        setConfirmPin('');
        setShowPinModal(false);
        Alert.alert(t('common.success'), language === 'vi' ? 'Đã cập nhật mã PIN Ví 6 số!' : 'Wallet PIN updated!');
    };

    const handleDeleteAccount = () => {
        Alert.alert(
            language === 'vi' ? 'Xóa / Vô hiệu hóa tài khoản' : 'Delete Account',
            language === 'vi'
                ? 'Tài khoản sẽ bị vô hiệu hóa vĩnh viễn và bạn sẽ không thể đăng nhập lại. Bạn chắc chắn muốn tiếp tục?'
                : 'Your account will be permanently deactivated. Are you sure?',
            [
                { text: t('common.cancel'), style: 'cancel' },
                {
                    text: language === 'vi' ? 'Xác nhận xóa' : 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await JobFlashAPI.users.deleteAccount();
                            logout();
                            router.replace('/(auth)/role-select');
                        } catch (err: any) {
                            Alert.alert(t('common.error'), err?.message || (language === 'vi' ? 'Không thể xóa tài khoản lúc này.' : 'Cannot delete account.'));
                        }
                    },
                },
            ]
        );
    };

    const isWorker = userRole === 'worker';
    const hasWorkerIdCard = Boolean(
        currentUser?.workerProfile?.idCardFrontUrl && currentUser?.workerProfile?.idCardBackUrl
    );

    // Định dạng ngày sinh hiển thị trực quan DD/MM/YYYY
    const formatDob = (dobString?: string) => {
        if (!dobString) return language === 'vi' ? 'Chưa cập nhật' : 'Not updated';
        try {
            const clean = dobString.slice(0, 10);
            if (clean.includes('-')) {
                const [y, m, d] = clean.split('-');
                return `${d}/${m}/${y}`;
            }
            return clean;
        } catch {
            return dobString;
        }
    };

    // Định dạng giới tính thân thiện
    const getGenderLabel = (g?: string) => {
        if (g === 'MALE') return language === 'vi' ? 'Nam' : 'Male';
        if (g === 'FEMALE') return language === 'vi' ? 'Nữ' : 'Female';
        if (g === 'OTHER') return language === 'vi' ? 'Khác' : 'Other';
        return language === 'vi' ? 'Chưa cập nhật' : 'Not set';
    };

    const handleLogout = () => {
        Alert.alert(
            t('profile.logoutConfirmTitle'),
            t('profile.logoutConfirmMsg'),
            [
                { text: t('common.cancel'), style: 'cancel' },
                {
                    text: language === 'vi' ? 'Đăng xuất' : 'Log Out',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await logout();
                            await AsyncStorage.removeItem('jobflash-auth-storage');
                        } catch {}
                        router.replace('/(auth)/role-select');
                    },
                },
            ]
        );
    };

    const menuItems = [
        { icon: History, label: t('profile.gigHistory') },
        { icon: CreditCard, label: t('profile.paymentAndWallet') },
        { icon: Bell, label: t('profile.notifications') },
        { icon: Headphones, label: t('profile.customerSupport') },
        { icon: FileText, label: t('profile.termsAndPolicies') },
    ];

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <View style={{ flex: 1, position: 'relative' }}>
                <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
                    {/* Thanh tiêu đề căn giữa */}
                    <View
                        style={{
                            paddingHorizontal: 16,
                            paddingVertical: 12,
                            borderBottomWidth: 1,
                            borderColor: colors.border,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            backgroundColor: colors.surface,
                            position: 'relative',
                        }}
                    >
                        <TouchableOpacity
                            onPress={() => router.canGoBack() ? router.back() : router.replace(isWorker ? '/(worker)' : '/(requester)')}
                            style={{
                                width: 40,
                                height: 40,
                                borderRadius: 20,
                                backgroundColor: colors.surfaceContainer,
                                borderWidth: 1,
                                borderColor: colors.border,
                                alignItems: 'center',
                                justifyContent: 'center',
                                zIndex: 2,
                            }}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <ArrowLeft size={20} color={colors.text} />
                        </TouchableOpacity>

                        {/* Tiêu đề căn giữa tuyệt đối */}
                        <View
                            pointerEvents="none"
                            style={{
                                position: 'absolute',
                                left: 0,
                                right: 0,
                                top: 0,
                                bottom: 0,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                zIndex: 1,
                            }}
                        >
                            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                                {t('profile.title')}
                            </Text>
                            {isRefreshing && <ActivityIndicator size="small" color={colors.primary} />}
                        </View>

                        {/* Spacer 40px giữ cân bằng đối xứng */}
                        <View style={{ width: 40, height: 40 }} />
                    </View>

                    {/* Thẻ tóm tắt hồ sơ: Ảnh đại diện + Tên + SĐT + Đánh giá */}
                    <View style={{ padding: 16 }}>
                        <View
                            style={[
                                {
                                    padding: 20,
                                    borderRadius: 24,
                                    backgroundColor: colors.surface,
                                    borderWidth: 1.5,
                                    borderColor: colors.border,
                                },
                                shadows.card,
                            ]}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                                <TouchableOpacity activeOpacity={0.85} onPress={handlePickAvatar} style={{ position: 'relative' }}>
                                    <LinearGradient
                                        colors={isWorker ? gradients.worker : gradients.electric}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                        style={{ width: 72, height: 72, borderRadius: 36, padding: 2.5, justifyContent: 'center', alignItems: 'center' }}
                                    >
                                        <View style={{ width: '100%', height: '100%', borderRadius: 34, backgroundColor: colors.surfaceContainer, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                                            {uploadingAvatar ? (
                                                <ActivityIndicator color={colors.primary} />
                                            ) : currentUser?.avatarUrl ? (
                                                <Image
                                                    source={{ uri: currentUser.avatarUrl }}
                                                    style={{ width: '100%', height: '100%' }}
                                                    contentFit="cover"
                                                    transition={200}
                                                />
                                            ) : (
                                                <User size={34} color={isWorker ? colors.secondary : colors.primary} />
                                            )}
                                        </View>
                                    </LinearGradient>
                                    <View
                                        style={{
                                            position: 'absolute',
                                            bottom: 0,
                                            right: 0,
                                            width: 24,
                                            height: 24,
                                            borderRadius: 12,
                                            backgroundColor: colors.primary,
                                            borderWidth: 2,
                                            borderColor: colors.surface,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        <Camera size={12} color="#ffffff" />
                                    </View>
                                </TouchableOpacity>

                                <View style={{ flex: 1 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                                            {currentUser?.fullName && currentUser.fullName !== 'Người dùng mới'
                                                ? currentUser.fullName
                                                : (language === 'vi' ? 'Người dùng JobFlash' : 'JobFlash User')}
                                        </Text>
                                    </View>

                                    <Text style={{ fontSize: 14, color: colors.textSecondary, marginTop: 2, fontWeight: '600' }}>
                                        {currentUser?.phone ? `+84 ${currentUser.phone}` : ''}
                                    </Text>

                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                            <Star size={13} color="#d97706" fill="#d97706" />
                                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#d97706', marginLeft: 3 }}>
                                                {Number(currentUser?.workerProfile?.ratingAvg || 5.0).toFixed(1)}
                                            </Text>
                                        </View>

                                        <View
                                            style={{
                                                paddingHorizontal: 8,
                                                paddingVertical: 3,
                                                borderRadius: 8,
                                                backgroundColor: isWorker ? colors.secondary + '20' : colors.primary + '20',
                                            }}
                                        >
                                            <Text style={{ fontSize: 11, fontWeight: '800', color: isWorker ? colors.secondary : colors.primary }}>
                                                {isWorker
                                                    ? (language === 'vi' ? 'Đối tác Thợ' : 'Worker Partner')
                                                    : (language === 'vi' ? 'Khách hàng' : 'Customer')}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                            </View>

                            {/* Nút chuyển đổi vai trò nhanh giữa Thợ và Người thuê */}
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={async () => {
                                    const nextRole = isWorker ? 'requester' : 'worker';
                                    try {
                                        await JobFlashAPI.users.switchRole(nextRole);
                                    } catch {}
                                    setRole(nextRole);
                                    router.replace(nextRole === 'worker' ? '/(worker)' : '/(requester)');
                                }}
                                style={{
                                    marginTop: 14,
                                    paddingTop: 12,
                                    borderTopWidth: 1,
                                    borderColor: colors.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                    <RefreshCw size={16} color={isWorker ? colors.primary : colors.secondary} />
                                    <Text style={{ fontSize: 13, fontWeight: '700', color: isWorker ? colors.primary : colors.secondary }}>
                                        {isWorker
                                            ? (language === 'vi' ? 'Chuyển sang chế độ Người thuê' : 'Switch to Requester Mode')
                                            : (language === 'vi' ? 'Chuyển sang chế độ Đối tác Thợ' : 'Switch to Worker Mode')}
                                    </Text>
                                </View>
                                <ChevronRight size={16} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* KHỐI 1: THÔNG TIN CHI TIẾT TÀI KHOẢN (Hiển thị đầy đủ, chính xác) */}
                    <View style={{ paddingHorizontal: 16, marginBottom: 14 }}>
                        <View
                            style={[
                                {
                                    borderRadius: 22,
                                    backgroundColor: colors.surface,
                                    borderWidth: 1.5,
                                    borderColor: colors.border,
                                    padding: 18,
                                },
                                shadows.card,
                            ]}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                    {language === 'vi' ? 'Thông tin cá nhân' : 'Personal Information'}
                                </Text>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={handleOpenEditProfile}
                                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                                >
                                    <Edit3 size={14} color={colors.primary} />
                                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>
                                        {language === 'vi' ? 'Chỉnh sửa' : 'Edit'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <View style={{ gap: 12 }}>
                                {/* Họ và tên */}
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <User size={16} color={colors.textSecondary} style={{ width: 24 }} />
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, width: 85 }}>
                                        {language === 'vi' ? 'Họ và tên:' : 'Full name:'}
                                    </Text>
                                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 }}>
                                        {currentUser?.fullName || (language === 'vi' ? 'Chưa cập nhật' : 'Not set')}
                                    </Text>
                                </View>

                                {/* Số điện thoại */}
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Phone size={16} color={colors.textSecondary} style={{ width: 24 }} />
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, width: 85 }}>
                                        {language === 'vi' ? 'Điện thoại:' : 'Phone:'}
                                    </Text>
                                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 }}>
                                        +84 {currentUser?.phone || ''}
                                    </Text>
                                </View>

                                {/* Địa chỉ */}
                                <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                                    <MapPin size={16} color={colors.textSecondary} style={{ width: 24, marginTop: 2 }} />
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, width: 85, marginTop: 2 }}>
                                        {language === 'vi' ? 'Địa chỉ:' : 'Address:'}
                                    </Text>
                                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, flex: 1, lineHeight: 18 }}>
                                        {currentUser?.address || currentUser?.workerProfile?.currentAddress || (language === 'vi' ? 'Chưa cập nhật địa chỉ' : 'No address set')}
                                    </Text>
                                </View>

                                {/* Email */}
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Mail size={16} color={colors.textSecondary} style={{ width: 24 }} />
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, width: 85 }}>
                                        Email:
                                    </Text>
                                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text, flex: 1 }}>
                                        {currentUser?.email || (language === 'vi' ? 'Chưa có email' : 'No email')}
                                    </Text>
                                </View>

                                {/* Ngày sinh & Giới tính */}
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Calendar size={16} color={colors.textSecondary} style={{ width: 24 }} />
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, width: 85 }}>
                                        {language === 'vi' ? 'Ngày sinh:' : 'DOB:'}
                                    </Text>
                                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text, flex: 1 }}>
                                        {formatDob(currentUser?.dateOfBirth || currentUser?.workerProfile?.dateOfBirth)} • {getGenderLabel(currentUser?.gender || currentUser?.workerProfile?.gender)}
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </View>

                    {/* KHỐI 2: TÌNH TRẠNG CĂN CƯỚC CÔNG DÂN (CCCD) - Chỉ hiển thị cho tài khoản Thợ */}
                    {isWorker && Platform.OS !== 'web' && (
                    <View style={{ paddingHorizontal: 16, marginBottom: 14 }}>
                        <View
                            style={[
                                {
                                    borderRadius: 22,
                                    backgroundColor: colors.surface,
                                    borderWidth: 1.5,
                                    borderColor: hasWorkerIdCard ? colors.success : colors.warning,
                                    padding: 18,
                                },
                                shadows.card,
                            ]}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                    {hasWorkerIdCard ? (
                                        <ShieldCheck size={20} color={colors.success} />
                                    ) : (
                                        <AlertCircle size={20} color={colors.warning} />
                                    )}
                                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Căn cước công dân (CCCD)' : 'National ID (CCCD)'}
                                    </Text>
                                </View>

                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        paddingHorizontal: 8,
                                        paddingVertical: 3,
                                        borderRadius: 8,
                                        backgroundColor: hasWorkerIdCard ? colors.success + '20' : colors.warning + '20',
                                    }}
                                >
                                    {hasWorkerIdCard ? <Check size={12} color={colors.success} /> : <AlertCircle size={12} color={colors.warning} />}
                                    <Text
                                        style={{
                                            fontSize: 11,
                                            fontWeight: '800',
                                            color: hasWorkerIdCard ? colors.success : colors.warning,
                                            marginLeft: 4,
                                        }}
                                    >
                                        {hasWorkerIdCard ? t('profile.idVerified') : t('profile.idUnverified')}
                                    </Text>
                                </View>
                            </View>

                            {hasWorkerIdCard ? (
                                <View>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                                        {language === 'vi'
                                            ? `Mã số CCCD: ${currentUser?.workerProfile?.idCardNumber || '079... (Đã mã hóa bảo mật)'}`
                                            : `ID Number: ${currentUser?.workerProfile?.idCardNumber || '079... (Encrypted)'}`}
                                    </Text>

                                    {/* Ảnh CCCD 2 mặt thu nhỏ */}
                                    <View style={{ flexDirection: 'row', gap: 10 }}>
                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={() => setZoomImageUrl(currentUser.workerProfile.idCardFrontUrl)}
                                            style={{ flex: 1, height: 90, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}
                                        >
                                            <Image source={{ uri: currentUser.workerProfile.idCardFrontUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                                            <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.6)', paddingVertical: 2, alignItems: 'center' }}>
                                                <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>
                                                    {language === 'vi' ? 'Mặt trước (Bấm xem)' : 'Front (Tap)'}
                                                </Text>
                                            </View>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={() => setZoomImageUrl(currentUser.workerProfile.idCardBackUrl)}
                                            style={{ flex: 1, height: 90, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}
                                        >
                                            <Image source={{ uri: currentUser.workerProfile.idCardBackUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                                            <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.6)', paddingVertical: 2, alignItems: 'center' }}>
                                                <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>
                                                    {language === 'vi' ? 'Mặt sau (Bấm xem)' : 'Back (Tap)'}
                                                </Text>
                                            </View>
                                        </TouchableOpacity>
                                    </View>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => {
                                            setRole('worker');
                                            router.push('/(auth)/profile-setup');
                                        }}
                                        style={{ marginTop: 10, alignSelf: 'flex-end' }}
                                    >
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                                            {language === 'vi' ? 'Chụp lại CCCD khác' : 'Retake ID photos'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            ) : (
                                <View>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 18, marginBottom: 12 }}>
                                        {language === 'vi'
                                            ? 'Tài khoản chưa có dữ liệu Căn cước công dân. Bạn cần chụp rõ nét 2 mặt CCCD để đủ điều kiện nhận việc bên Đối tác thợ.'
                                            : 'No ID Card verified. Please upload both sides to qualify for worker gigs.'}
                                    </Text>

                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        onPress={() => {
                                            setRole('worker');
                                            router.push('/(auth)/profile-setup');
                                        }}
                                        style={[
                                            {
                                                borderRadius: 14,
                                                overflow: 'hidden',
                                            },
                                            shadows.card,
                                        ]}
                                    >
                                        <LinearGradient
                                            colors={gradients.worker}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 1 }}
                                            style={{
                                                paddingVertical: 12,
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: 8,
                                            }}
                                        >
                                            <ScanLine size={16} color="#fff" />
                                            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>
                                                {language === 'vi' ? 'Chụp ảnh CCCD 2 mặt ngay' : 'Capture ID Photos Now'}
                                            </Text>
                                        </LinearGradient>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    </View>
                    )}

                    {/* KHỐI 3: VÍ DỊCH VỤ & THÔNG TIN TÀI KHOẢN (NẾU LÀ THỢ) */}
                    {isWorker && (
                        <View style={{ paddingHorizontal: 16, marginBottom: 14 }}>
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => router.push('/(worker)/wallet')}
                                style={[
                                    {
                                        borderRadius: 22,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1.5,
                                        borderColor: colors.border,
                                        padding: 18,
                                    },
                                    shadows.card,
                                ]}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                        <Wallet size={18} color={colors.secondary} />
                                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                            {language === 'vi' ? 'Ví dịch vụ & Nợ hoa hồng 10%' : 'Wallet & Commission'}
                                        </Text>
                                    </View>
                                    <ChevronRight size={16} color={colors.textSecondary} />
                                </View>

                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <View>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                            {language === 'vi' ? 'Phí dịch vụ cần thanh toán:' : 'Pending commission fee:'}
                                        </Text>
                                        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 2 }}>
                                            {(currentUser?.wallet?.debtBalance || 0).toLocaleString('vi-VN')} đ
                                        </Text>
                                    </View>

                                    <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: colors.surfaceContainer }}>
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.secondary }}>
                                            {language === 'vi' ? 'Xem chi tiết ví' : 'View Wallet'}
                                        </Text>
                                    </View>
                                </View>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* KHỐI 4: TÙY CHỈNH ỨNG DỤNG (Ngôn ngữ VIE/ENG & Theme Sáng/Tối) */}
                    <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.5 }}>
                            {t('profile.preferences')}
                        </Text>

                        <View style={{ gap: 8 }}>
                            {/* Ngôn ngữ */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={toggleLanguage}
                                style={[
                                    {
                                        padding: 16,
                                        borderRadius: 18,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                    },
                                    shadows.card,
                                ]}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                    <Globe size={18} color={colors.primary} />
                                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                                        {t('profile.displayLanguage')}
                                    </Text>
                                </View>
                                <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.surfaceContainer }}>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                                        {language === 'vi' ? 'Tiếng Việt 🇻🇳' : 'English 🇬🇧'}
                                    </Text>
                                </View>
                            </TouchableOpacity>

                            {/* Giao diện Sáng/Tối */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={toggleTheme}
                                style={[
                                    {
                                        padding: 16,
                                        borderRadius: 18,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                    },
                                    shadows.card,
                                ]}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                    {isDark ? <Sun size={18} color={colors.warning} /> : <Moon size={18} color={colors.primary} />}
                                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                                        {t('profile.appearance')}
                                    </Text>
                                </View>
                                <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.surfaceContainer }}>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                                        {isDark ? t('profile.darkMode') : t('profile.lightMode')}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* KHỐI 5: HỖ TRỢ & THÔNG TIN DỊCH VỤ */}
                    <View style={{ paddingHorizontal: 16, marginTop: 4 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.5 }}>
                            {t('profile.supportAndInfo')}
                        </Text>
                        <View style={{ gap: 8 }}>
                            {menuItems.map((item, idx) => {
                                const IconComponent = item.icon;
                                return (
                                    <TouchableOpacity
                                        key={idx}
                                        activeOpacity={0.8}
                                        onPress={() => {
                                            if (item.label === t('profile.paymentAndWallet')) {
                                                router.push('/(shared)/payment-methods');
                                            } else if (item.label === t('profile.gigHistory')) {
                                                router.push('/(shared)/history');
                                            } else if (item.label === t('profile.notifications')) {
                                                router.push('/(shared)/notifications');
                                            } else if (item.label === t('profile.customerSupport')) {
                                                router.push('/(shared)/support');
                                            } else if (item.label === t('profile.termsAndPolicies')) {
                                                router.push('/(shared)/legal');
                                            }
                                        }}
                                        style={[
                                            {
                                                padding: 16,
                                                borderRadius: 18,
                                                backgroundColor: colors.surface,
                                                borderWidth: 1,
                                                borderColor: colors.border,
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                            },
                                            shadows.card,
                                        ]}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                            <IconComponent size={18} color={colors.primary} />
                                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{item.label}</Text>
                                        </View>
                                        <ChevronRight size={16} color={colors.textSecondary} />
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    {/* KHỐI 6: BẢO MẬT & ĐĂNG XUẤT */}
                    <View style={{ padding: 16, marginTop: 8, gap: 10 }}>
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => setShowPinModal(true)}
                            style={[
                                {
                                    width: '100%',
                                    paddingVertical: 14,
                                    borderRadius: 16,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    alignItems: 'center',
                                    backgroundColor: colors.surface,
                                    flexDirection: 'row',
                                    justifyContent: 'center',
                                    gap: 8,
                                },
                                shadows.card,
                            ]}
                        >
                            <Lock size={16} color={colors.primary} />
                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                                {language === 'vi' ? 'Thiết lập / Đổi mã PIN Ví (6 số)' : 'Set / Change Wallet PIN'}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={handleLogout}
                            style={[
                                {
                                    width: '100%',
                                    paddingVertical: 14,
                                    borderRadius: 16,
                                    borderWidth: 1.5,
                                    borderColor: colors.error,
                                    alignItems: 'center',
                                    backgroundColor: colors.surface,
                                    flexDirection: 'row',
                                    justifyContent: 'center',
                                    gap: 8,
                                },
                                shadows.card,
                            ]}
                        >
                            <LogOut size={16} color={colors.error} />
                            <Text style={{ color: colors.error, fontSize: 14, fontWeight: '800' }}>
                                {t('profile.logoutBtn')}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={handleDeleteAccount}
                            style={{ paddingVertical: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }}
                        >
                            <Trash2 size={14} color={colors.textSecondary} />
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>
                                {language === 'vi' ? 'Yêu cầu xóa tài khoản' : 'Request Account Deletion'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>

                {/* Modal Chỉnh sửa Thông tin cá nhân */}
                <Modal visible={showEditModal} transparent animationType="slide" onRequestClose={() => setShowEditModal(false)}>
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
                        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, maxHeight: '85%', gap: 12 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                    {language === 'vi' ? 'Chỉnh sửa hồ sơ' : 'Edit Profile'}
                                </Text>
                                <TouchableOpacity onPress={() => setShowEditModal(false)}>
                                    <X size={20} color={colors.text} />
                                </TouchableOpacity>
                            </View>
                            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator={false}>
                                <View style={{ gap: 10, paddingBottom: 8 }}>
                                    <TextInput
                                        value={editName}
                                        onChangeText={setEditName}
                                        placeholder={language === 'vi' ? 'Họ và tên *' : 'Full Name *'}
                                        placeholderTextColor={colors.placeholder}
                                        style={{ padding: 12, borderRadius: 12, backgroundColor: colors.surfaceContainer, color: colors.text, fontSize: 14 }}
                                    />
                                    <TextInput
                                        value={editEmail}
                                        onChangeText={setEditEmail}
                                        keyboardType="email-address"
                                        placeholder="Email"
                                        placeholderTextColor={colors.placeholder}
                                        style={{ padding: 12, borderRadius: 12, backgroundColor: colors.surfaceContainer, color: colors.text, fontSize: 14 }}
                                    />
                                    <TextInput
                                        value={editAddress}
                                        onChangeText={setEditAddress}
                                        placeholder={language === 'vi' ? 'Địa chỉ hiện tại' : 'Address'}
                                        placeholderTextColor={colors.placeholder}
                                        style={{ padding: 12, borderRadius: 12, backgroundColor: colors.surfaceContainer, color: colors.text, fontSize: 14 }}
                                    />
                                    <TextInput
                                        value={editDob}
                                        onChangeText={setEditDob}
                                        placeholder={language === 'vi' ? 'Ngày sinh (DD/MM/YYYY)' : 'DOB (DD/MM/YYYY)'}
                                        placeholderTextColor={colors.placeholder}
                                        style={{ padding: 12, borderRadius: 12, backgroundColor: colors.surfaceContainer, color: colors.text, fontSize: 14 }}
                                    />
                                    <View style={{ flexDirection: 'row', gap: 8 }}>
                                        {(['MALE', 'FEMALE', 'OTHER'] as const).map((g) => (
                                            <TouchableOpacity
                                                key={g}
                                                onPress={() => setEditGender(g)}
                                                style={{
                                                    flex: 1,
                                                    paddingVertical: 10,
                                                    borderRadius: 12,
                                                    backgroundColor: editGender === g ? colors.primary : colors.surfaceContainer,
                                                    alignItems: 'center',
                                                }}
                                            >
                                                <Text style={{ fontSize: 13, fontWeight: '700', color: editGender === g ? '#ffffff' : colors.text }}>
                                                    {g === 'MALE' ? (language === 'vi' ? 'Nam' : 'Male') : g === 'FEMALE' ? (language === 'vi' ? 'Nữ' : 'Female') : (language === 'vi' ? 'Khác' : 'Other')}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </View>
                            </ScrollView>
                            <TouchableOpacity
                                disabled={savingProfile}
                                onPress={handleSaveInlineProfile}
                                style={{ paddingVertical: 14, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center' }}
                            >
                                {savingProfile ? <ActivityIndicator color="#ffffff" /> : <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '800' }}>{language === 'vi' ? 'Lưu thay đổi' : 'Save Changes'}</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                {/* Modal Đổi mã PIN Ví */}
                <Modal visible={showPinModal} transparent animationType="fade" onRequestClose={() => setShowPinModal(false)}>
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 }}>
                        <View style={{ backgroundColor: colors.surface, borderRadius: 24, padding: 20, gap: 12 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                                    {language === 'vi' ? 'Mã PIN Ví (6 chữ số)' : 'Wallet 6-Digit PIN'}
                                </Text>
                                <TouchableOpacity onPress={() => setShowPinModal(false)}>
                                    <X size={20} color={colors.text} />
                                </TouchableOpacity>
                            </View>
                            <TextInput
                                value={newPin}
                                onChangeText={setNewPin}
                                keyboardType="number-pad"
                                maxLength={6}
                                secureTextEntry
                                placeholder={language === 'vi' ? 'Nhập mã PIN mới (6 số)' : 'New 6-digit PIN'}
                                placeholderTextColor={colors.placeholder}
                                style={{ padding: 12, borderRadius: 12, backgroundColor: colors.surfaceContainer, color: colors.text, fontSize: 15, letterSpacing: 4 }}
                            />
                            <TextInput
                                value={confirmPin}
                                onChangeText={setConfirmPin}
                                keyboardType="number-pad"
                                maxLength={6}
                                secureTextEntry
                                placeholder={language === 'vi' ? 'Xác nhận lại mã PIN' : 'Confirm PIN'}
                                placeholderTextColor={colors.placeholder}
                                style={{ padding: 12, borderRadius: 12, backgroundColor: colors.surfaceContainer, color: colors.text, fontSize: 15, letterSpacing: 4 }}
                            />
                            <TouchableOpacity
                                onPress={handleSaveWalletPin}
                                style={{ paddingVertical: 13, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center' }}
                            >
                                <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '800' }}>{language === 'vi' ? 'Lưu mã PIN' : 'Save PIN'}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                {/* Modal Phóng to ảnh CCCD */}
                <Modal visible={!!zoomImageUrl} transparent animationType="fade" onRequestClose={() => setZoomImageUrl(null)}>
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', padding: 20 }}>
                        <TouchableOpacity
                            onPress={() => setZoomImageUrl(null)}
                            style={{ alignSelf: 'flex-end', marginBottom: 12, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}
                        >
                            <X size={20} color="#ffffff" />
                        </TouchableOpacity>
                        {!!zoomImageUrl && (
                            <Image source={{ uri: zoomImageUrl }} style={{ width: '100%', height: 320, borderRadius: 16 }} contentFit="contain" />
                        )}
                    </View>
                </Modal>

                {/* THANH MENU CỐ ĐỊNH Ở DƯỚI: ĐẦY ĐỦ ICON VÀ TEXT */}
                <GlassBottomBar />
            </View>
        </SafeAreaView>
    );
}
