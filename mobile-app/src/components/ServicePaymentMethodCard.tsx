import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    Modal,
    Pressable,
    ScrollView,
    ActivityIndicator,
    Alert,
    Platform,
    StyleProp,
    ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    Wallet,
    Banknote,
    ChevronRight,
    X,
    Plus,
    AlertCircle,
    Check,
    CreditCard,
    ShieldCheck,
    Building2,
    Lock,
} from 'lucide-react-native';
import { useAppTheme } from '../constants/theme';
import { useAuthStore } from '../store/useAuthStore';
import { PaymentMethodItem } from '../app/(shared)/payment-methods';

// Bộ sưu tập Logo chính thức của các kênh thanh toán & ngân hàng
const PAYMENT_LOGOS: Record<string, any> = {
    VISA: require('../../assets/payment-logos/visa.svg'),
    MASTERCARD: require('../../assets/payment-logos/mastercard.svg'),
    JCB: require('../../assets/payment-logos/jcb.svg'),
    NAPAS: require('../../assets/payment-logos/napas.png'),
    MOMO: require('../../assets/payment-logos/momo.png'),
    ZALOPAY: require('../../assets/payment-logos/zalopay.png'),
    VNPAY: require('../../assets/payment-logos/vnpay.png'),
    VCB: require('../../assets/payment-logos/vcb.png'),
    TCB: require('../../assets/payment-logos/tcb.png'),
    MB: require('../../assets/payment-logos/mb.png'),
    BIDV: require('../../assets/payment-logos/bidv.png'),
    CTG: require('../../assets/payment-logos/ctg.png'),
    ACB: require('../../assets/payment-logos/acb.png'),
    VPB: require('../../assets/payment-logos/vpb.png'),
    TPB: require('../../assets/payment-logos/tpb.png'),
    STB: require('../../assets/payment-logos/stb.png'),
    VIB: require('../../assets/payment-logos/vib.png'),
    VBA: require('../../assets/payment-logos/vba.png'),
    OCB: require('../../assets/payment-logos/ocb.png'),
};

export interface SelectedPaymentMethod {
    id: string; // 'WALLET' | 'CASH' | linked method id
    type: 'WALLET' | 'CASH' | 'CREDIT_CARD' | 'ATM_NAPAS' | 'E_WALLET';
    title: string;
    subType?: string;
    detail?: string;
    last4?: string;
    phone?: string;
    bankName?: string;
    walletBalance?: number;
    isInsufficient?: boolean;
}

interface ServicePaymentMethodCardProps {
    totalAmount: number; // Tổng thù lao thực trả sau voucher
    categoryKey?: string; // 'sua-chua' | 'chuyen-mon' | ...
    selectedMethod: SelectedPaymentMethod | null;
    onSelectMethod: (method: SelectedPaymentMethod) => void;
    style?: StyleProp<ViewStyle>;
}

export default function ServicePaymentMethodCard({
    totalAmount,
    categoryKey,
    selectedMethod,
    onSelectMethod,
    style,
}: ServicePaymentMethodCardProps) {
    const router = useRouter();
    const { colors, shadows, isDark } = useAppTheme();
    const currentUser = useAuthStore((state) => state.user);
    const userId = currentUser?.id || 'guest_user';

    const [walletBalance, setWalletBalance] = useState<number>(500000);
    const [linkedMethods, setLinkedMethods] = useState<PaymentMethodItem[]>([]);
    const [isSheetOpen, setIsSheetOpen] = useState<boolean>(false);
    const [isTopUpOpen, setIsTopUpOpen] = useState<boolean>(false);
    const [topUpAmount, setTopUpAmount] = useState<number>(100000);
    const [isToppingUp, setIsToppingUp] = useState<boolean>(false);

    // Load ví & phương thức liên kết
    const loadPaymentData = async () => {
        try {
            const balanceKey = `jobflash_wallet_balance_${userId}`;
            const methodsKey = `jobflash_payment_methods_${userId}`;
            const lastMethodKey = `jobflash_last_payment_method_${userId}`;

            const [savedBal, savedMethods, savedLastMethod] = await Promise.all([
                AsyncStorage.getItem(balanceKey),
                AsyncStorage.getItem(methodsKey),
                AsyncStorage.getItem(lastMethodKey),
            ]);

            let curBalance = 500000;
            if (savedBal) {
                const b = parseInt(savedBal, 10);
                if (!isNaN(b)) {
                    curBalance = b;
                    setWalletBalance(b);
                }
            }

            let methods: PaymentMethodItem[] = [];
            if (savedMethods) {
                try {
                    methods = JSON.parse(savedMethods);
                    setLinkedMethods(methods);
                } catch {}
            }

            // Tự động chọn phương thức nếu chưa có selectedMethod
            if (!selectedMethod) {
                if (savedLastMethod) {
                    try {
                        const parsedLast = JSON.parse(savedLastMethod);
                        const isWallet = parsedLast.id === 'WALLET' || parsedLast.type === 'WALLET';
                        const isInsuff = isWallet && totalAmount > 0 && curBalance < totalAmount;
                        onSelectMethod(isWallet ? { ...parsedLast, walletBalance: curBalance, isInsufficient: isInsuff } : parsedLast);
                        return;
                    } catch {}
                }

                // Nếu có phương thức mặc định trong danh sách liên kết
                const defLinked = methods.find((m) => m.isDefault);
                if (defLinked) {
                    onSelectMethod({
                        id: defLinked.id,
                        type: defLinked.type,
                        subType: defLinked.subType,
                        title: defLinked.title,
                        detail: defLinked.detail,
                        last4: defLinked.last4,
                        phone: defLinked.phone,
                        bankName: defLinked.bankName,
                        isInsufficient: false,
                    });
                } else if (curBalance >= totalAmount && curBalance > 0) {
                    // Ưu tiên Ví JobFlash nếu đủ số dư
                    onSelectMethod({
                        id: 'WALLET',
                        type: 'WALLET',
                        title: 'Ví JobFlash',
                        walletBalance: curBalance,
                        isInsufficient: false,
                    });
                } else {
                    // Mặc định Tiền mặt
                    onSelectMethod({
                        id: 'CASH',
                        type: 'CASH',
                        title: 'Tiền mặt',
                        detail: 'Trả trực tiếp sau khi hoàn tất',
                        isInsufficient: false,
                    });
                }
            }
        } catch (e) {
            console.warn('Lỗi load payment data trên form dịch vụ:', e);
        }
    };

    useEffect(() => {
        loadPaymentData();
    }, [userId]);

    // Luôn đồng bộ trạng thái số dư và cảnh báo thiếu hụt lên form chính khi tổng tiền hoặc số dư thay đổi
    useEffect(() => {
        if (selectedMethod && (selectedMethod.id === 'WALLET' || selectedMethod.type === 'WALLET')) {
            const isInsuff = totalAmount > 0 && walletBalance < totalAmount;
            if (selectedMethod.isInsufficient !== isInsuff || selectedMethod.walletBalance !== walletBalance) {
                onSelectMethod({
                    ...selectedMethod,
                    walletBalance,
                    isInsufficient: isInsuff,
                });
            }
        }
    }, [totalAmount, walletBalance, selectedMethod?.id]);

    // Hàm lấy Logo chính thức
    const getLogoSource = (subType?: string, type?: string, bankName?: string) => {
        const raw = `${subType || ''} ${bankName || ''}`.toUpperCase();
        if (raw.includes('VISA')) return PAYMENT_LOGOS.VISA;
        if (raw.includes('MASTER')) return PAYMENT_LOGOS.MASTERCARD;
        if (raw.includes('JCB')) return PAYMENT_LOGOS.JCB;
        if (raw.includes('MOMO')) return PAYMENT_LOGOS.MOMO;
        if (raw.includes('ZALO')) return PAYMENT_LOGOS.ZALOPAY;
        if (raw.includes('VNPAY')) return PAYMENT_LOGOS.VNPAY;
        if (raw.includes('VIETCOM') || raw.includes('VCB')) return PAYMENT_LOGOS.VCB;
        if (raw.includes('TECHCOM') || raw.includes('TCB')) return PAYMENT_LOGOS.TCB;
        if (raw.includes('MBBANK') || raw.includes('MB')) return PAYMENT_LOGOS.MB;
        if (raw.includes('BIDV')) return PAYMENT_LOGOS.BIDV;
        if (raw.includes('VIETIN') || raw.includes('CTG') || raw.includes('ICB')) return PAYMENT_LOGOS.CTG;
        if (raw.includes('ACB')) return PAYMENT_LOGOS.ACB;
        if (raw.includes('VPBANK') || raw.includes('VPB')) return PAYMENT_LOGOS.VPB;
        if (raw.includes('TPBANK') || raw.includes('TPB')) return PAYMENT_LOGOS.TPB;
        if (raw.includes('SACOMBANK') || raw.includes('STB')) return PAYMENT_LOGOS.STB;
        if (raw.includes('VIB')) return PAYMENT_LOGOS.VIB;
        if (raw.includes('AGRIBANK') || raw.includes('VBA') || raw.includes('AGR')) return PAYMENT_LOGOS.VBA;
        if (raw.includes('OCB')) return PAYMENT_LOGOS.OCB;
        if (raw.includes('NAPAS')) return PAYMENT_LOGOS.NAPAS;

        if (type === 'CREDIT_CARD') return PAYMENT_LOGOS.VISA;
        if (type === 'E_WALLET') return PAYMENT_LOGOS.MOMO;
        return PAYMENT_LOGOS.NAPAS;
    };

    // Chọn phương thức từ Bottom-sheet
    const handlePickMethod = async (method: SelectedPaymentMethod) => {
        const isWallet = method.id === 'WALLET' || method.type === 'WALLET';
        const isInsuff = isWallet && totalAmount > 0 && walletBalance < totalAmount;
        const enriched: SelectedPaymentMethod = isWallet
            ? { ...method, walletBalance, isInsufficient: isInsuff }
            : { ...method, isInsufficient: false };
        onSelectMethod(enriched);
        setIsSheetOpen(false);
        try {
            await AsyncStorage.setItem(`jobflash_last_payment_method_${userId}`, JSON.stringify(enriched));
        } catch {}
    };

    // Nạp tiền nhanh tại chỗ
    const handleQuickTopUp = async () => {
        if (linkedMethods.length === 0) {
            setIsTopUpOpen(false);
            Alert.alert(
                'Yêu cầu liên kết thanh toán',
                'Bạn chưa có thẻ hoặc ví điện tử nào được liên kết để nạp tiền. Bạn có muốn thêm phương thức mới ngay bây giờ?',
                [
                    { text: 'Để sau', style: 'cancel' },
                    {
                        text: 'Thêm ngay',
                        onPress: () => router.push('/(shared)/payment-methods'),
                    },
                ]
            );
            return;
        }

        setIsToppingUp(true);
        try {
            await new Promise((resolve) => setTimeout(resolve, 800));
            const newBal = walletBalance + topUpAmount;
            setWalletBalance(newBal);
            await AsyncStorage.setItem(`jobflash_wallet_balance_${userId}`, newBal.toString());

            // Cập nhật lại selectedMethod cho form chính
            if (selectedMethod?.id === 'WALLET' || selectedMethod?.type === 'WALLET') {
                const isInsuff = totalAmount > 0 && newBal < totalAmount;
                onSelectMethod({
                    ...selectedMethod,
                    walletBalance: newBal,
                    isInsufficient: isInsuff,
                });
            }

            // Lưu lịch sử ví
            try {
                const historyKey = `jobflash_wallet_history_${userId}`;
                const savedHist = await AsyncStorage.getItem(historyKey);
                const currentHist = savedHist ? JSON.parse(savedHist) : [];
                currentHist.unshift({
                    id: Date.now().toString(),
                    title: 'Nạp nhanh ví JobFlash trên đơn đặt',
                    time: 'Vừa xong',
                    amount: `+${topUpAmount.toLocaleString('vi-VN')} đ`,
                    isPlus: true,
                });
                await AsyncStorage.setItem(historyKey, JSON.stringify(currentHist));
            } catch {}

            setIsTopUpOpen(false);
            Alert.alert('Thành công', `Đã nạp +${topUpAmount.toLocaleString('vi-VN')} đ vào Ví JobFlash!`);
        } finally {
            setIsToppingUp(false);
        }
    };

    // Kiểm tra thiếu số dư ví JobFlash
    const isWallet = selectedMethod?.type === 'WALLET';
    const isInsufficientBalance = isWallet && totalAmount > 0 && walletBalance < totalAmount;
    const deficitAmount = Math.max(0, totalAmount - walletBalance);

    // Kiểm tra lưu ý phát sinh vật tư (Áp dụng cho Sửa chữa & Chuyên môn)
    const isRepairOrSpecialist = categoryKey === 'sua-chua' || categoryKey === 'chuyen-mon';
    const isElectronicOrWallet = selectedMethod?.type !== 'CASH';

    return (
        <View style={[{ marginBottom: 16 }, style]}>
            {/* CARD THANH TOÁN RÚT GỌN 1 HÀNG TRÊN FORM CHÍNH */}
            <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setIsSheetOpen(true)}
                style={[
                    {
                        padding: 14,
                        borderRadius: 18,
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: isInsufficientBalance ? '#fca5a5' : (isDark ? colors.border : '#e2e8f0'),
                    },
                    shadows.card,
                ]}
            >
                {/* Hàng ngang chính */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    {/* Bên trái: Icon + Tên phương thức */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: 8 }}>
                        {/* Icon / Logo biểu tượng */}
                        {selectedMethod?.type === 'WALLET' ? (
                            <View
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 12,
                                    backgroundColor: colors.primary + '15',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Wallet size={20} color={colors.primary} />
                            </View>
                        ) : selectedMethod?.type === 'CASH' ? (
                            <View
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 12,
                                    backgroundColor: '#10b98115',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Banknote size={20} color="#10b981" />
                            </View>
                        ) : (
                            <View
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 12,
                                    backgroundColor: '#ffffff',
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    overflow: 'hidden',
                                    padding: 2,
                                }}
                            >
                                <Image
                                    source={getLogoSource(selectedMethod?.subType, selectedMethod?.type, selectedMethod?.bankName)}
                                    style={{ width: '100%', height: '100%' }}
                                    contentFit="contain"
                                />
                            </View>
                        )}

                        {/* Tên & chi tiết rút gọn */}
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                                {selectedMethod?.type === 'WALLET'
                                    ? `Ví JobFlash • ${walletBalance.toLocaleString('vi-VN')} đ`
                                    : selectedMethod?.type === 'CASH'
                                    ? 'Tiền mặt'
                                    : `${selectedMethod?.title || 'Thẻ liên kết'} ${selectedMethod?.last4 ? `•••• ${selectedMethod.last4}` : ''}`}
                            </Text>

                            {selectedMethod?.type === 'CASH' ? (
                                <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 1 }}>
                                    Trả trực tiếp sau khi hoàn tất
                                </Text>
                            ) : null}
                        </View>
                    </View>

                    {/* Bên phải: Nút text Thay đổi > */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>
                            Thay đổi
                        </Text>
                        <ChevronRight size={16} color={colors.primary} />
                    </View>
                </View>

                {/* CẢNH BÁO THIẾU SỐ DƯ TẠI CHỖ (INLINE VALIDATION) */}
                {isInsufficientBalance && (
                    <View
                        style={{
                            marginTop: 10,
                            paddingTop: 10,
                            borderTopWidth: 1,
                            borderColor: '#fee2e2',
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, paddingRight: 8 }}>
                            <AlertCircle size={15} color="#ef4444" />
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#ef4444' }}>
                                Không đủ số dư cho đơn này
                            </Text>
                        </View>

                        {/* Nút pill nhỏ: + Nạp nhanh */}
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => {
                                setTopUpAmount(Math.max(50000, Math.ceil(deficitAmount / 50000) * 50000));
                                setIsTopUpOpen(true);
                            }}
                            style={{
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                                borderRadius: 8,
                                backgroundColor: colors.primary,
                            }}
                        >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#ffffff' }}>
                                + Nạp nhanh
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* LƯU Ý PHÁT SINH VẬT TƯ (CHO SỬA CHỮA & CHUYÊN MÔN KỸ THUẬT) */}
                {isRepairOrSpecialist && isElectronicOrWallet && (
                    <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: colors.border }}>
                        <Text style={{ fontSize: 11, color: colors.textSecondary, lineHeight: 15 }}>
                            * Phí công thợ thanh toán qua ứng dụng. Chi phí vật tư mua thêm (nếu có) thanh toán theo thỏa thuận thực tế.
                        </Text>
                    </View>
                )}
            </TouchableOpacity>

            {/* ============================================================== */}
            {/* BOTTOM-SHEET: CHỌN PHƯƠNG THỨC THANH TOÁN                     */}
            {/* ============================================================== */}
            <Modal
                visible={isSheetOpen}
                transparent
                animationType="slide"
                onRequestClose={() => setIsSheetOpen(false)}
            >
                <Pressable
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
                    onPress={() => setIsSheetOpen(false)}
                >
                    <Pressable
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 20,
                            paddingBottom: Platform.OS === 'ios' ? 36 : 24,
                            maxHeight: '85%',
                        }}
                        onPress={(e) => e.stopPropagation()}
                    >
                        {/* Thanh kéo indicator */}
                        <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14 }} />

                        {/* Header Bottom-sheet */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                Chọn phương thức thanh toán
                            </Text>
                            <TouchableOpacity
                                onPress={() => setIsSheetOpen(false)}
                                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                            {/* 1. VÍ JOBFLASH */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() =>
                                    handlePickMethod({
                                        id: 'WALLET',
                                        type: 'WALLET',
                                        title: 'Ví JobFlash',
                                    })
                                }
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    backgroundColor: selectedMethod?.type === 'WALLET' ? colors.surfaceContainer : colors.surface,
                                    borderWidth: 1.5,
                                    borderColor: selectedMethod?.type === 'WALLET' ? colors.primary : colors.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                                    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primary + '15', alignItems: 'center', justifyContent: 'center' }}>
                                        <Wallet size={22} color={colors.primary} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                                Ví JobFlash
                                            </Text>
                                            {walletBalance < totalAmount && totalAmount > 0 && (
                                                <View style={{ backgroundColor: '#fee2e2', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                                                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#ef4444' }}>Số dư thấp</Text>
                                                </View>
                                            )}
                                        </View>
                                        <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '700', marginTop: 2 }}>
                                            Số dư: {walletBalance.toLocaleString('vi-VN')} đ
                                        </Text>
                                    </View>
                                </View>

                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                    {walletBalance < totalAmount && (
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={(e) => {
                                                e.stopPropagation();
                                                setIsSheetOpen(false);
                                                setTimeout(() => {
                                                    setTopUpAmount(Math.max(50000, Math.ceil(deficitAmount / 50000) * 50000));
                                                    setIsTopUpOpen(true);
                                                }, 250);
                                            }}
                                            style={{
                                                paddingHorizontal: 8,
                                                paddingVertical: 4,
                                                borderRadius: 8,
                                                backgroundColor: colors.primary,
                                            }}
                                        >
                                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#ffffff' }}>+ Nạp tiền</Text>
                                        </TouchableOpacity>
                                    )}

                                    <View
                                        style={{
                                            width: 22,
                                            height: 22,
                                            borderRadius: 11,
                                            borderWidth: 2,
                                            borderColor: selectedMethod?.type === 'WALLET' ? colors.primary : colors.border,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        {selectedMethod?.type === 'WALLET' && (
                                            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary }} />
                                        )}
                                    </View>
                                </View>
                            </TouchableOpacity>

                            {/* 2. CÁC PHƯƠNG THỨC ĐIỆN TỬ ĐÃ LIÊN KẾT */}
                            {linkedMethods.map((pm) => {
                                const isSelected = selectedMethod?.id === pm.id;
                                return (
                                    <TouchableOpacity
                                        key={pm.id}
                                        activeOpacity={0.8}
                                        onPress={() =>
                                            handlePickMethod({
                                                id: pm.id,
                                                type: pm.type,
                                                subType: pm.subType,
                                                title: pm.title,
                                                detail: pm.detail,
                                                last4: pm.last4,
                                                phone: pm.phone,
                                                bankName: pm.bankName,
                                            })
                                        }
                                        style={{
                                            padding: 14,
                                            borderRadius: 16,
                                            backgroundColor: isSelected ? colors.surfaceContainer : colors.surface,
                                            borderWidth: 1.5,
                                            borderColor: isSelected ? colors.primary : colors.border,
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                        }}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                                            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#ffffff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 3 }}>
                                                <Image
                                                    source={getLogoSource(pm.subType, pm.type, pm.bankName)}
                                                    style={{ width: '100%', height: '100%' }}
                                                    contentFit="contain"
                                                />
                                            </View>
                                            <View style={{ flex: 1, paddingRight: 8 }}>
                                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                                                    {pm.title}
                                                </Text>
                                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                                    {pm.detail}
                                                </Text>
                                            </View>
                                        </View>

                                        <View
                                            style={{
                                                width: 22,
                                                height: 22,
                                                borderRadius: 11,
                                                borderWidth: 2,
                                                borderColor: isSelected ? colors.primary : colors.border,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {isSelected && (
                                                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary }} />
                                            )}
                                        </View>
                                    </TouchableOpacity>
                                );
                            })}

                            {/* 3. THÊM PHƯƠNG THỨC ĐIỆN TỬ MỚI */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => {
                                    setIsSheetOpen(false);
                                    router.push('/(shared)/payment-methods');
                                }}
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 12,
                                }}
                            >
                                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primary + '15', alignItems: 'center', justifyContent: 'center' }}>
                                    <Plus size={20} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.primary }}>
                                        + Thêm thẻ hoặc ví điện tử
                                    </Text>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 1 }}>
                                        Liên kết Visa, Mastercard, ATM hoặc MoMo, ZaloPay
                                    </Text>
                                </View>
                                <ChevronRight size={18} color={colors.textSecondary} />
                            </TouchableOpacity>

                            {/* 4. TIỀN MẶT */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() =>
                                    handlePickMethod({
                                        id: 'CASH',
                                        type: 'CASH',
                                        title: 'Tiền mặt',
                                        detail: 'Trả trực tiếp sau khi hoàn tất',
                                    })
                                }
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    backgroundColor: selectedMethod?.type === 'CASH' ? colors.surfaceContainer : colors.surface,
                                    borderWidth: 1.5,
                                    borderColor: selectedMethod?.type === 'CASH' ? colors.primary : colors.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                                    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#10b98115', alignItems: 'center', justifyContent: 'center' }}>
                                        <Banknote size={22} color="#10b981" />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                            Tiền mặt
                                        </Text>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                            Thanh toán trực tiếp cho thợ/nhân sự sau khi xong việc
                                        </Text>
                                    </View>
                                </View>

                                <View
                                    style={{
                                        width: 22,
                                        height: 22,
                                        borderRadius: 11,
                                        borderWidth: 2,
                                        borderColor: selectedMethod?.type === 'CASH' ? colors.primary : colors.border,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {selectedMethod?.type === 'CASH' && (
                                        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary }} />
                                    )}
                                </View>
                            </TouchableOpacity>
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* ============================================================== */}
            {/* MODAL NẠP NHANH VÍ JOBFLASH TẠI CHỖ                            */}
            {/* ============================================================== */}
            <Modal
                visible={isTopUpOpen}
                transparent
                animationType="slide"
                onRequestClose={() => setIsTopUpOpen(false)}
            >
                <Pressable
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
                    onPress={() => setIsTopUpOpen(false)}
                >
                    <Pressable
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 20,
                            paddingBottom: Platform.OS === 'ios' ? 36 : 24,
                            maxHeight: '90%',
                        }}
                        onPress={(e) => e.stopPropagation()}
                    >
                        <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14 }} />

                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                Nạp nhanh vào Ví JobFlash
                            </Text>
                            <TouchableOpacity
                                onPress={() => setIsTopUpOpen(false)}
                                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        {linkedMethods.length === 0 ? (
                            <View
                                style={{
                                    padding: 18,
                                    borderRadius: 18,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1.5,
                                    borderColor: 'rgba(239, 68, 68, 0.45)',
                                    alignItems: 'center',
                                    gap: 12,
                                    marginVertical: 14,
                                }}
                            >
                                <AlertCircle size={32} color="#ef4444" />
                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.error, textAlign: 'center' }}>
                                    Chưa có phương thức thanh toán
                                </Text>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 18 }}>
                                    Bạn cần liên kết thẻ ngân hàng hoặc ví điện tử trước khi nạp tiền vào ví JobFlash.
                                </Text>
                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    onPress={() => {
                                        setIsTopUpOpen(false);
                                        router.push('/(shared)/payment-methods');
                                    }}
                                    style={{
                                        paddingHorizontal: 20,
                                        paddingVertical: 12,
                                        borderRadius: 14,
                                        backgroundColor: colors.primary,
                                        marginTop: 4,
                                    }}
                                >
                                    <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 14 }}>
                                        + Thêm phương thức ngay
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <ScrollView showsVerticalScrollIndicator={false}>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 10 }}>
                                    Chọn số tiền nạp:
                                </Text>

                                {/* Mệnh giá nạp */}
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
                                    {deficitAmount > 0 && (
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={() => setTopUpAmount(deficitAmount)}
                                            style={{
                                                paddingHorizontal: 16,
                                                paddingVertical: 12,
                                                borderRadius: 14,
                                                backgroundColor: topUpAmount === deficitAmount ? colors.primary : colors.surfaceContainer,
                                                borderWidth: 1.5,
                                                borderColor: topUpAmount === deficitAmount ? colors.primary : colors.border,
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: 14,
                                                    fontWeight: '800',
                                                    color: topUpAmount === deficitAmount ? '#ffffff' : colors.primary,
                                                }}
                                            >
                                                Nạp vừa đủ: {deficitAmount.toLocaleString('vi-VN')} đ
                                            </Text>
                                        </TouchableOpacity>
                                    )}

                                    {[50000, 100000, 200000, 500000].map((amt) => {
                                        const isSelected = topUpAmount === amt;
                                        return (
                                            <TouchableOpacity
                                                key={amt}
                                                activeOpacity={0.8}
                                                onPress={() => setTopUpAmount(amt)}
                                                style={{
                                                    paddingHorizontal: 16,
                                                    paddingVertical: 12,
                                                    borderRadius: 14,
                                                    backgroundColor: isSelected ? colors.primary : colors.surfaceContainer,
                                                    borderWidth: 1.5,
                                                    borderColor: isSelected ? colors.primary : colors.border,
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        fontSize: 14,
                                                        fontWeight: '800',
                                                        color: isSelected ? '#ffffff' : colors.text,
                                                    }}
                                                >
                                                    {amt.toLocaleString('vi-VN')} đ
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

                                {/* Nguồn tiền thanh toán liên kết */}
                                <View style={{ padding: 14, borderRadius: 14, backgroundColor: colors.surfaceContainer, marginBottom: 20 }}>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>Nguồn thanh toán nạp tiền:</Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
                                        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#ffffff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 2 }}>
                                            <Image
                                                source={getLogoSource(linkedMethods[0]?.subType, linkedMethods[0]?.type, linkedMethods[0]?.bankName)}
                                                style={{ width: '100%', height: '100%' }}
                                                contentFit="contain"
                                            />
                                        </View>
                                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                                            {linkedMethods[0]?.title || 'Cổng thanh toán liên kết'}
                                        </Text>
                                    </View>
                                </View>

                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    disabled={isToppingUp}
                                    onPress={handleQuickTopUp}
                                    style={[
                                        {
                                            height: 52,
                                            borderRadius: 16,
                                            backgroundColor: colors.primary,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        },
                                        shadows.card,
                                    ]}
                                >
                                    {isToppingUp ? (
                                        <ActivityIndicator size="small" color="#ffffff" />
                                    ) : (
                                        <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '800' }}>
                                            Nạp ngay {topUpAmount.toLocaleString('vi-VN')} đ
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </ScrollView>
                        )}
                    </Pressable>
                </Pressable>
            </Modal>
        </View>
    );
}
