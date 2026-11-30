import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Alert,
    Modal,
    TextInput,
    ActivityIndicator,
    Pressable,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    ArrowLeft,
    ShieldCheck,
    Wallet,
    Plus,
    History,
    CreditCard,
    ChevronRight,
    Lock,
    X,
    Check,
    CheckCircle2,
    AlertCircle,
    HelpCircle,
    Search,
    Trash2,
    Star,
    MoreVertical,
    Smartphone,
    Building2,
    ArrowUpRight,
    ArrowDownLeft,
    ArrowDownToLine,
    Delete,
    KeyRound,
    Zap,
} from 'lucide-react-native';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { useAuthStore } from '../../store/useAuthStore';
import { JobFlashAPI } from '../../services/apiClient';

// Bộ sưu tập Logo chính thức của các kênh thanh toán & ngân hàng
const PAYMENT_LOGOS: Record<string, any> = {
    VISA: require('../../../assets/payment-logos/visa.svg'),
    MASTERCARD: require('../../../assets/payment-logos/mastercard.svg'),
    JCB: require('../../../assets/payment-logos/jcb.svg'),
    NAPAS: require('../../../assets/payment-logos/napas.png'),
    MOMO: require('../../../assets/payment-logos/momo.png'),
    ZALOPAY: require('../../../assets/payment-logos/zalopay.png'),
    VNPAY: require('../../../assets/payment-logos/vnpay.png'),
    // Top các ngân hàng tại Việt Nam
    VCB: require('../../../assets/payment-logos/vcb.png'),
    TCB: require('../../../assets/payment-logos/tcb.png'),
    MB: require('../../../assets/payment-logos/mb.png'),
    BIDV: require('../../../assets/payment-logos/bidv.png'),
    CTG: require('../../../assets/payment-logos/ctg.png'),
    ACB: require('../../../assets/payment-logos/acb.png'),
    VPB: require('../../../assets/payment-logos/vpb.png'),
    TPB: require('../../../assets/payment-logos/tpb.png'),
    STB: require('../../../assets/payment-logos/stb.png'),
    VIB: require('../../../assets/payment-logos/vib.png'),
    VBA: require('../../../assets/payment-logos/vba.png'),
    OCB: require('../../../assets/payment-logos/ocb.png'),
};

// Interface dữ liệu phương thức thanh toán điện tử
export interface PaymentMethodItem {
    id: string;
    type: 'CREDIT_CARD' | 'ATM_NAPAS' | 'E_WALLET';
    subType: 'VISA' | 'MASTERCARD' | 'JCB' | 'MOMO' | 'ZALOPAY' | 'VNPAY' | string;
    title: string;
    detail: string;
    bankName?: string;
    cardHolder?: string;
    last4?: string;
    expiryDate?: string;
    phone?: string;
    isDefault: boolean;
    createdAt: string;
}

// Danh sách các ngân hàng phổ biến cho Thẻ ATM NAPAS
const POPULAR_BANKS = [
    { code: 'VCB', name: 'Vietcombank', shortName: 'VCB', color: '#005a3c', bg: '#e8f5e9', logo: PAYMENT_LOGOS.VCB },
    { code: 'TCB', name: 'Techcombank', shortName: 'TCB', color: '#e51a2e', bg: '#ffebee', logo: PAYMENT_LOGOS.TCB },
    { code: 'MB', name: 'MBBank', shortName: 'MB', color: '#002d72', bg: '#e3f2fd', logo: PAYMENT_LOGOS.MB },
    { code: 'BIDV', name: 'BIDV', shortName: 'BIDV', color: '#0a3b32', bg: '#e0f2f1', logo: PAYMENT_LOGOS.BIDV },
    { code: 'CTG', name: 'VietinBank', shortName: 'CTG', color: '#004c8f', bg: '#e1f5fe', logo: PAYMENT_LOGOS.CTG },
    { code: 'ACB', name: 'ACB', shortName: 'ACB', color: '#00529c', bg: '#e3f2fd', logo: PAYMENT_LOGOS.ACB },
    { code: 'VPB', name: 'VPBank', shortName: 'VPB', color: '#00843d', bg: '#e8f8f0', logo: PAYMENT_LOGOS.VPB },
    { code: 'TPB', name: 'TPBank', shortName: 'TPB', color: '#68257c', bg: '#f3e5f5', logo: PAYMENT_LOGOS.TPB },
    { code: 'STB', name: 'Sacombank', shortName: 'STB', color: '#004b87', bg: '#e1f5fe', logo: PAYMENT_LOGOS.STB },
    { code: 'VIB', name: 'VIB', shortName: 'VIB', color: '#004f9e', bg: '#e8f0fe', logo: PAYMENT_LOGOS.VIB },
    { code: 'VBA', name: 'Agribank', shortName: 'AGR', color: '#7a1426', bg: '#fbe9eb', logo: PAYMENT_LOGOS.VBA },
    { code: 'OCB', name: 'OCB', shortName: 'OCB', color: '#008a00', bg: '#eafbe7', logo: PAYMENT_LOGOS.OCB },
];

export default function PaymentMethodsScreen() {
    const router = useRouter();
    const { colors, shadows, isDark } = useAppTheme();
    const { t, language } = useI18n();
    const currentUser = useAuthStore((state) => state.user);
    const userId = currentUser?.id || 'guest_user';

    // State số dư ví và phương thức thanh toán
    const [walletBalance, setWalletBalance] = useState<number>(0);
    const [paymentMethods, setPaymentMethods] = useState<PaymentMethodItem[]>([]);
    const [isLoadingStorage, setIsLoadingStorage] = useState<boolean>(true);

    // State Thông báo Toast phản hồi thành công
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    // State Bottom Sheet 1: Chọn loại phương thức
    const [showSelectModal, setShowSelectModal] = useState<boolean>(false);

    // State Modal Form chi tiết (Bước 3)
    const [showFormModal, setShowFormModal] = useState<boolean>(false);
    const [selectedChannel, setSelectedChannel] = useState<'CREDIT_CARD' | 'ATM_NAPAS' | 'MOMO' | 'ZALOPAY' | 'VNPAY' | null>(null);

    // Form fields - Thẻ quốc tế
    const [cardNumber, setCardNumber] = useState<string>('');
    const [cardExpiry, setCardExpiry] = useState<string>('');
    const [cardCvv, setCardCvv] = useState<string>('');
    const [cardHolder, setCardHolder] = useState<string>('');
    const [cardIsDefault, setCardIsDefault] = useState<boolean>(false);

    // Form fields - ATM NAPAS
    const [selectedBank, setSelectedBank] = useState<string>('Vietcombank');
    const [bankSearch, setBankSearch] = useState<string>('');
    const [atmNumber, setAtmNumber] = useState<string>('');
    const [atmHolder, setAtmHolder] = useState<string>('');
    const [atmIsDefault, setAtmIsDefault] = useState<boolean>(false);

    // Form fields - Ví điện tử
    const [walletPhone, setWalletPhone] = useState<string>(currentUser?.phone || '');
    const [walletIsDefault, setWalletIsDefault] = useState<boolean>(false);

    // Validation & Loading
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});
    const [bannerError, setBannerError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [showCvvHint, setShowCvvHint] = useState<boolean>(false);

    // Action menu cho item đã lưu
    const [selectedItemForAction, setSelectedItemForAction] = useState<PaymentMethodItem | null>(null);
    const [showActionModal, setShowActionModal] = useState<boolean>(false);

    // Nạp tiền vào ví
    const [showTopUpModal, setShowTopUpModal] = useState<boolean>(false);
    const [topUpAmount, setTopUpAmount] = useState<number>(100000);
    const [selectedTopUpMethodId, setSelectedTopUpMethodId] = useState<string>('');
    const [isToppingUp, setIsToppingUp] = useState<boolean>(false);

    // Lịch sử ví
    const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
    const [walletHistory, setWalletHistory] = useState<Array<{ id: string; title: string; time: string; amount: string; isPlus: boolean }>>([]);

    // Rút tiền từ ví JobFlash (Theo đặc tả BosungRutTien.md)
    const [showWithdrawModal, setShowWithdrawModal] = useState<boolean>(false);
    const [withdrawAmount, setWithdrawAmount] = useState<string>('');
    const [selectedWithdrawMethodId, setSelectedWithdrawMethodId] = useState<string>('');
    const [showSelectWithdrawMethodModal, setShowSelectWithdrawMethodModal] = useState<boolean>(false);
    const [showPinModal, setShowPinModal] = useState<boolean>(false);
    const [pinDigits, setPinDigits] = useState<string[]>(['', '', '', '', '', '']);
    const [pinError, setPinError] = useState<string | null>(null);
    const [isWithdrawing, setIsWithdrawing] = useState<boolean>(false);
    const [withdrawSuccessInfo, setWithdrawSuccessInfo] = useState<{
        amount: number;
        methodTitle: string;
        isEWallet: boolean;
    } | null>(null);

    // Load dữ liệu từ AsyncStorage khi mở màn hình
    useEffect(() => {
        let isMounted = true;
        const loadSavedData = async () => {
            try {
                const storageKey = `jobflash_payment_methods_${userId}`;
                const balanceKey = `jobflash_wallet_balance_${userId}`;
                const historyKey = `jobflash_wallet_history_${userId}`;

                const [savedMethods, savedBalance, savedHistory, walletApiRes] = await Promise.all([
                    AsyncStorage.getItem(storageKey),
                    AsyncStorage.getItem(balanceKey),
                    AsyncStorage.getItem(historyKey),
                    JobFlashAPI.wallet.getMyWallet().catch(() => null),
                ]);

                if (isMounted) {
                    if (savedMethods) {
                        try {
                            const parsed = JSON.parse(savedMethods);
                            setPaymentMethods(parsed);
                            if (parsed.length > 0) {
                                const def = parsed.find((p: PaymentMethodItem) => p.isDefault) || parsed[0];
                                setSelectedTopUpMethodId(def.id);
                                setSelectedWithdrawMethodId(def.id);
                            }
                        } catch {}
                    }
                    if (walletApiRes && typeof walletApiRes.depositBalance === 'number') {
                        setWalletBalance(walletApiRes.depositBalance);
                        AsyncStorage.setItem(balanceKey, String(walletApiRes.depositBalance)).catch(() => {});
                    } else if (savedBalance) {
                        const bal = parseInt(savedBalance, 10);
                        if (!isNaN(bal)) setWalletBalance(bal);
                    }
                    if (savedHistory) {
                        try {
                            setWalletHistory(JSON.parse(savedHistory));
                        } catch {}
                    }
                }
            } catch (e) {
                console.warn('Lỗi load payment methods:', e);
            } finally {
                if (isMounted) setIsLoadingStorage(false);
            }
        };

        loadSavedData();
        return () => {
            isMounted = false;
        };
    }, [userId]);

    // Lưu danh sách phương thức
    const saveMethodsToStorage = async (newMethods: PaymentMethodItem[]) => {
        setPaymentMethods(newMethods);
        if (newMethods.length > 0 && !selectedTopUpMethodId) {
            const def = newMethods.find((p) => p.isDefault) || newMethods[0];
            setSelectedTopUpMethodId(def.id);
        }
        try {
            await AsyncStorage.setItem(`jobflash_payment_methods_${userId}`, JSON.stringify(newMethods));
        } catch (e) {
            console.warn('Lỗi lưu payment methods:', e);
        }
    };

    // Lưu số dư ví
    const saveBalanceToStorage = async (newBal: number) => {
        setWalletBalance(newBal);
        try {
            await AsyncStorage.setItem(`jobflash_wallet_balance_${userId}`, newBal.toString());
        } catch (e) {
            console.warn('Lỗi lưu wallet balance:', e);
        }
    };

    // Hiển thị Toast thành công tự tắt sau 3 giây
    const triggerToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => {
            setToastMessage(null);
        }, 3200);
    };

    // Hàm lấy chính xác Logo phù hợp cho từng phương thức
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
        if (raw.includes('MBBANK') || raw.includes('QUAN DOI') || raw.includes('MB')) return PAYMENT_LOGOS.MB;
        if (raw.includes('BIDV')) return PAYMENT_LOGOS.BIDV;
        if (raw.includes('VIETIN') || raw.includes('CTG') || raw.includes('ICB') || raw.includes('VTB')) return PAYMENT_LOGOS.CTG;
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

    // Xử lý viết hoa không dấu tiếng Việt
    const toNonDiacriticsUpper = (str: string) => {
        return str
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D')
            .toUpperCase();
    };

    // Định dạng số thẻ ngắt nhóm 4 số
    const handleCardNumberChange = (text: string) => {
        const digits = text.replace(/\D/g, '').slice(0, 16);
        const parts = [];
        for (let i = 0; i < digits.length; i += 4) {
            parts.push(digits.slice(i, i + 4));
        }
        setCardNumber(parts.join(' '));
        if (formErrors.cardNumber) {
            setFormErrors((prev) => ({ ...prev, cardNumber: '' }));
        }
    };

    // Nhận diện loại thẻ Visa / Mastercard / JCB
    const detectCardBrand = (num: string): 'VISA' | 'MASTERCARD' | 'JCB' | null => {
        const clean = num.replace(/\D/g, '');
        if (clean.startsWith('4')) return 'VISA';
        if (/^(5[1-5]|2[2-7])/.test(clean)) return 'MASTERCARD';
        if (clean.startsWith('35')) return 'JCB';
        return null;
    };

    const cardBrand = detectCardBrand(cardNumber);

    // Định dạng ngày hết hạn MM/YY
    const handleExpiryChange = (text: string) => {
        const digits = text.replace(/\D/g, '').slice(0, 4);
        let formatted = digits;
        if (digits.length >= 2) {
            const mm = parseInt(digits.slice(0, 2), 10);
            if (mm > 12) {
                formatted = '12/' + digits.slice(2, 4);
            } else if (mm === 0) {
                formatted = '01/' + digits.slice(2, 4);
            } else {
                formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}`;
            }
        }
        setCardExpiry(formatted);
        if (formErrors.cardExpiry) {
            setFormErrors((prev) => ({ ...prev, cardExpiry: '' }));
        }
    };

    // Định dạng mã CVV/CVC
    const handleCvvChange = (text: string) => {
        const digits = text.replace(/\D/g, '').slice(0, 4);
        setCardCvv(digits);
        if (formErrors.cardCvv) {
            setFormErrors((prev) => ({ ...prev, cardCvv: '' }));
        }
    };

    // Mở form chi tiết từ bước 2
    const handleSelectChannel = (channel: 'CREDIT_CARD' | 'ATM_NAPAS' | 'MOMO' | 'ZALOPAY' | 'VNPAY') => {
        setSelectedChannel(channel);
        setShowSelectModal(false);
        // Reset form errors
        setFormErrors({});
        setBannerError(null);
        // Reset form inputs
        setCardNumber('');
        setCardExpiry('');
        setCardCvv('');
        setCardHolder('');
        setCardIsDefault(paymentMethods.length === 0);

        setAtmNumber('');
        setAtmHolder('');
        setSelectedBank('Vietcombank');
        setAtmIsDefault(paymentMethods.length === 0);

        setWalletPhone(currentUser?.phone || '');
        setWalletIsDefault(paymentMethods.length === 0);

        setTimeout(() => {
            setShowFormModal(true);
        }, 300);
    };

    // Validate và submit form liên kết
    const handleSubmitLink = async () => {
        const errors: Record<string, string> = {};
        setBannerError(null);

        if (selectedChannel === 'CREDIT_CARD') {
            const cleanNum = cardNumber.replace(/\D/g, '');
            if (cleanNum.length < 15) {
                errors.cardNumber = 'Số thẻ không hợp lệ (yêu cầu 16 chữ số)';
            }
            if (cardExpiry.length < 5) {
                errors.cardExpiry = 'Hạn dùng chưa đúng định dạng MM/YY';
            }
            if (cardCvv.length < 3) {
                errors.cardCvv = 'Mã bảo mật CVV gồm 3-4 chữ số';
            }
            if (!cardHolder.trim()) {
                errors.cardHolder = 'Vui lòng nhập tên chủ thẻ in hoa không dấu';
            }
        } else if (selectedChannel === 'ATM_NAPAS') {
            const cleanAtm = atmNumber.replace(/\D/g, '');
            if (cleanAtm.length < 8) {
                errors.atmNumber = 'Số thẻ hoặc số tài khoản ngân hàng không hợp lệ';
            }
            if (!atmHolder.trim()) {
                errors.atmHolder = 'Vui lòng nhập tên chủ tài khoản in hoa không dấu';
            }
            if (!selectedBank) {
                errors.selectedBank = 'Vui lòng chọn ngân hàng phát hành thẻ';
            }
        } else if (selectedChannel === 'MOMO' || selectedChannel === 'ZALOPAY' || selectedChannel === 'VNPAY') {
            const cleanPhone = walletPhone.replace(/\D/g, '');
            if (cleanPhone.length < 9 || cleanPhone.length > 11) {
                errors.walletPhone = 'Số điện thoại đăng ký ví không hợp lệ';
            }
        }

        if (Object.keys(errors).length > 0) {
            setFormErrors(errors);
            return;
        }

        // Bắt đầu xử lý loading
        setIsSubmitting(true);

        try {
            // Giả lập kết nối cổng bảo mật 1.2s
            await new Promise((resolve) => setTimeout(resolve, 1200));

            const isDefault =
                selectedChannel === 'CREDIT_CARD'
                    ? cardIsDefault
                    : selectedChannel === 'ATM_NAPAS'
                    ? atmIsDefault
                    : walletIsDefault;

            let newItem: PaymentMethodItem;

            if (selectedChannel === 'CREDIT_CARD') {
                const cleanNum = cardNumber.replace(/\D/g, '');
                const brand = cardBrand || 'VISA';
                newItem = {
                    id: `card_${Date.now()}`,
                    type: 'CREDIT_CARD',
                    subType: brand,
                    title: `${brand === 'VISA' ? 'Thẻ Visa' : brand === 'MASTERCARD' ? 'Thẻ Mastercard' : 'Thẻ JCB'}`,
                    detail: `•••• ${cleanNum.slice(-4)} | HSD: ${cardExpiry}`,
                    last4: cleanNum.slice(-4),
                    expiryDate: cardExpiry,
                    cardHolder: cardHolder.trim(),
                    isDefault: isDefault || paymentMethods.length === 0,
                    createdAt: new Date().toISOString(),
                };
            } else if (selectedChannel === 'ATM_NAPAS') {
                const cleanAtm = atmNumber.replace(/\D/g, '');
                const bank = POPULAR_BANKS.find((b) => b.name === selectedBank) || { shortName: selectedBank, name: selectedBank };
                newItem = {
                    id: `atm_${Date.now()}`,
                    type: 'ATM_NAPAS',
                    subType: bank.shortName,
                    bankName: bank.name,
                    title: `${bank.shortName} - ${bank.name}`,
                    detail: `•••• ${cleanAtm.slice(-4)} (${atmHolder.trim()})`,
                    last4: cleanAtm.slice(-4),
                    cardHolder: atmHolder.trim(),
                    isDefault: isDefault || paymentMethods.length === 0,
                    createdAt: new Date().toISOString(),
                };
            } else {
                const walletName = selectedChannel === 'MOMO' ? 'Ví MoMo' : selectedChannel === 'ZALOPAY' ? 'Ví ZaloPay' : 'Cổng VNPay';
                const cleanPhone = walletPhone.replace(/\D/g, '');
                const maskedPhone =
                    cleanPhone.length >= 7
                        ? `${cleanPhone.slice(0, 3)} ••• ${cleanPhone.slice(-3)}`
                        : cleanPhone;

                newItem = {
                    id: `wallet_${Date.now()}`,
                    type: 'E_WALLET',
                    subType: selectedChannel || 'MOMO',
                    title: walletName,
                    detail: `SĐT: ${maskedPhone}`,
                    phone: cleanPhone,
                    isDefault: isDefault || paymentMethods.length === 0,
                    createdAt: new Date().toISOString(),
                };
            }

            // Nếu đặt làm mặc định, bỏ cờ mặc định ở các phương thức cũ
            let updatedList = [...paymentMethods];
            if (newItem.isDefault) {
                updatedList = updatedList.map((item) => ({ ...item, isDefault: false }));
            }
            updatedList.unshift(newItem);

            await saveMethodsToStorage(updatedList);

            // Đóng modal, hiển thị Toast
            setShowFormModal(false);
            triggerToast('Liên kết phương thức thanh toán thành công!');
        } catch (e: any) {
            setBannerError('Không thể kết nối đến cổng thanh toán. Vui lòng kiểm tra lại thông tin.');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Đặt làm mặc định
    const handleSetDefault = async (item: PaymentMethodItem) => {
        const updated = paymentMethods.map((p) => ({
            ...p,
            isDefault: p.id === item.id,
        }));
        await saveMethodsToStorage(updated);
        setShowActionModal(false);
        triggerToast(`Đã đặt "${item.title}" làm phương thức mặc định`);
    };

    // Hủy liên kết với xác nhận Destructive
    const handleUnlink = (item: PaymentMethodItem) => {
        setShowActionModal(false);
        Alert.alert(
            'Hủy liên kết phương thức thanh toán',
            `Bạn có chắc chắn muốn hủy liên kết "${item.title} (${item.detail})" không?`,
            [
                { text: 'Hủy bỏ', style: 'cancel' },
                {
                    text: 'Hủy liên kết',
                    style: 'destructive',
                    onPress: async () => {
                        let updated = paymentMethods.filter((p) => p.id !== item.id);
                        // Nếu xóa mục mặc định và còn phương thức khác, đặt mục đầu tiên làm mặc định
                        if (item.isDefault && updated.length > 0) {
                            updated[0].isDefault = true;
                        }
                        await saveMethodsToStorage(updated);
                        triggerToast('Đã hủy liên kết thành công');
                    },
                },
            ]
        );
    };

    // RÀNG BUỘC KHI NHẤN NẠP TIỀN: Phải có ít nhất 1 phương thức thanh toán mới được nạp
    const handlePressTopUp = () => {
        if (paymentMethods.length === 0) {
            Alert.alert(
                'Yêu cầu liên kết thanh toán',
                'Bạn chưa liên kết phương thức thanh toán điện tử nào. Vui lòng liên kết thẻ ATM, thẻ quốc tế hoặc ví điện tử trước khi nạp tiền vào ví JobFlash.',
                [
                    { text: 'Để sau', style: 'cancel' },
                    {
                        text: '+ Thêm phương thức',
                        onPress: () => setShowSelectModal(true),
                    },
                ]
            );
            return;
        }

        // Chọn phương thức mặc định nếu có
        const def = paymentMethods.find((p) => p.isDefault) || paymentMethods[0];
        if (def) setSelectedTopUpMethodId(def.id);
        setShowTopUpModal(true);
    };

    // Nạp tiền vào ví JobFlash
    const handleTopUpWallet = async () => {
        if (paymentMethods.length === 0) {
            Alert.alert('Chưa có phương thức', 'Vui lòng liên kết thẻ hoặc ví trước khi nạp.');
            return;
        }
        if (topUpAmount <= 0) return;

        const payingMethod = paymentMethods.find((p) => p.id === selectedTopUpMethodId) || paymentMethods[0];

        setIsToppingUp(true);
        try {
            const res = await JobFlashAPI.wallet.deposit(
                topUpAmount,
                payingMethod?.title || 'Thẻ liên kết'
            );
            const newBal =
                typeof res?.depositBalance === 'number'
                    ? res.depositBalance
                    : walletBalance + topUpAmount;
            await saveBalanceToStorage(newBal);

            // Thêm vào lịch sử
            const newHistoryItem = {
                id: Date.now().toString(),
                title: `Nạp tiền ví JobFlash qua ${payingMethod?.title || 'Thẻ liên kết'}`,
                time: 'Vừa xong',
                amount: `+${topUpAmount.toLocaleString('vi-VN')} đ`,
                isPlus: true,
            };
            const updatedHistory = [newHistoryItem, ...walletHistory];
            setWalletHistory(updatedHistory);
            try {
                await AsyncStorage.setItem(`jobflash_wallet_history_${userId}`, JSON.stringify(updatedHistory));
            } catch {}

            setShowTopUpModal(false);
            triggerToast(`Nạp thành công +${topUpAmount.toLocaleString('vi-VN')} đ vào Ví JobFlash!`);
        } finally {
            setIsToppingUp(false);
        }
    };

    // =========================================================================
    // XỬ LÝ RÚT TIỀN TỪ VÍ JOBFLASH (THEO ĐẶC TẢ BosungRutTien.md)
    // =========================================================================
    const handlePressWithdraw = () => {
        if (walletBalance <= 0) {
            Alert.alert(
                'Chưa có số dư khả dụng',
                'Bạn chưa có số dư khả dụng để rút.',
                [{ text: 'Đã hiểu', style: 'cancel' }]
            );
            return;
        }

        if (paymentMethods.length === 0) {
            Alert.alert(
                'Yêu cầu liên kết tài khoản nhận',
                'Bạn cần liên kết ít nhất một tài khoản ngân hàng hoặc ví điện tử để nhận tiền rút từ Ví JobFlash.',
                [
                    { text: 'Để sau', style: 'cancel' },
                    {
                        text: '+ Liên kết ngay',
                        onPress: () => setShowSelectModal(true),
                    },
                ]
            );
            return;
        }

        const def = paymentMethods.find((p) => p.isDefault) || paymentMethods[0];
        if (def) setSelectedWithdrawMethodId(def.id);
        setWithdrawAmount('');
        setShowWithdrawModal(true);
    };

    const withdrawAmountNum = parseInt(withdrawAmount.replace(/\D/g, ''), 10) || 0;
    const isWithdrawOverBalance = withdrawAmountNum > walletBalance;
    const isWithdrawBelowMin = withdrawAmountNum > 0 && withdrawAmountNum < 10000;
    const isWithdrawDisabled =
        withdrawAmountNum < 10000 ||
        isWithdrawOverBalance ||
        paymentMethods.length === 0 ||
        isWithdrawing;

    const handleOpenWithdrawPin = () => {
        if (isWithdrawDisabled) return;
        setPinDigits(['', '', '', '', '', '']);
        setPinError(null);
        setShowPinModal(true);
    };

    const handlePinKeyPress = (digit: string) => {
        const nextIdx = pinDigits.findIndex((d) => d === '');
        if (nextIdx !== -1) {
            const nextDigits = [...pinDigits];
            nextDigits[nextIdx] = digit;
            setPinDigits(nextDigits);
            setPinError(null);
            if (nextIdx === 5) {
                const fullPin = nextDigits.join('');
                setTimeout(() => {
                    handleExecuteWithdraw(fullPin);
                }, 200);
            }
        }
    };

    const handlePinBackspace = () => {
        const filled = pinDigits.map((d, i) => (d !== '' ? i : -1)).filter((i) => i !== -1);
        if (filled.length > 0) {
            const lastIdx = filled[filled.length - 1];
            const nextDigits = [...pinDigits];
            nextDigits[lastIdx] = '';
            setPinDigits(nextDigits);
            setPinError(null);
        }
    };

    const handleExecuteWithdraw = async (pin: string) => {
        const currentMethod =
            paymentMethods.find((p) => p.id === selectedWithdrawMethodId) || paymentMethods[0];
        if (!currentMethod) return;

        setIsWithdrawing(true);
        try {
            const res = await JobFlashAPI.wallet.withdraw(
                withdrawAmountNum,
                currentMethod.title,
                pin
            );

            const newBal =
                typeof res?.remainingBalance === 'number'
                    ? res.remainingBalance
                    : Math.max(0, walletBalance - withdrawAmountNum);
            await saveBalanceToStorage(newBal);

            const isEWallet =
                currentMethod.type === 'E_WALLET' ||
                ['MOMO', 'ZALOPAY', 'VNPAY'].includes(currentMethod.subType || '');

            const newHistoryItem = {
                id: Date.now().toString(),
                title: `Rút tiền về ${currentMethod.title}`,
                time: 'Vừa xong',
                amount: `-${withdrawAmountNum.toLocaleString('vi-VN')} đ`,
                isPlus: false,
            };
            const updatedHistory = [newHistoryItem, ...walletHistory];
            setWalletHistory(updatedHistory);
            try {
                await AsyncStorage.setItem(
                    `jobflash_wallet_history_${userId}`,
                    JSON.stringify(updatedHistory)
                );
            } catch {}

            setShowPinModal(false);
            setShowWithdrawModal(false);
            setWithdrawSuccessInfo({
                amount: typeof res?.netPayout === 'number' ? res.netPayout : withdrawAmountNum,
                methodTitle:
                    res?.debtDeducted > 0
                        ? `${currentMethod.title} (đã trừ ${Number(res.debtDeducted).toLocaleString('vi-VN')} đ phí dịch vụ)`
                        : currentMethod.title,
                isEWallet,
            });
            triggerToast(`Rút thành công ${withdrawAmountNum.toLocaleString('vi-VN')} đ!`);
        } catch (e: any) {
            setPinError(e?.message || 'Có lỗi xảy ra khi thực hiện rút tiền.');
        } finally {
            setIsWithdrawing(false);
        }
    };

    // Lọc ngân hàng theo từ khóa tìm kiếm
    const filteredBanks = POPULAR_BANKS.filter(
        (b) =>
            b.name.toLowerCase().includes(bankSearch.toLowerCase()) ||
            b.shortName.toLowerCase().includes(bankSearch.toLowerCase())
    );

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
            {/* TOAST THÔNG BÁO XANH THÀNH CÔNG */}
            {toastMessage && (
                <View
                    style={{
                        position: 'absolute',
                        top: 16,
                        left: 16,
                        right: 16,
                        zIndex: 9999,
                        backgroundColor: '#10b981',
                        paddingHorizontal: 16,
                        paddingVertical: 12,
                        borderRadius: 14,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: 0.2,
                        shadowRadius: 8,
                        elevation: 6,
                    }}
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}>
                        <CheckCircle2 size={20} color="#ffffff" />
                        <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 14, flex: 1 }}>
                            {toastMessage}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={() => setToastMessage(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <X size={16} color="#ffffff" />
                    </TouchableOpacity>
                </View>
            )}

            {/* HEADER */}
            <View
                style={{
                    paddingHorizontal: 16,
                    paddingVertical: 14,
                    borderBottomWidth: 1,
                    borderColor: colors.border,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: colors.surface,
                }}
            >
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
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <ArrowLeft size={20} color={colors.text} />
                </TouchableOpacity>

                <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                    Phương thức thanh toán & Ví
                </Text>

                <TouchableOpacity
                    onPress={() => setShowHistoryModal(true)}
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
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <History size={18} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
                {/* CARD 1 — VÍ JOBFLASH */}
                <View
                    style={[
                        {
                            padding: 20,
                            borderRadius: 24,
                            backgroundColor: colors.surface,
                            borderWidth: 1.5,
                            borderColor: colors.border,
                            marginBottom: 20,
                        },
                        shadows.card,
                    ]}
                >
                    {/* Badge Ví điện tử JobFlash */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                                borderRadius: 10,
                                backgroundColor: colors.surfaceContainer,
                                borderWidth: 1,
                                borderColor: colors.border,
                            }}
                        >
                            <Wallet size={14} color={colors.primary} />
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                                Ví điện tử JobFlash
                            </Text>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                <ShieldCheck size={14} color="#10b981" />
                                <Text style={{ fontSize: 11, fontWeight: '600', color: '#10b981' }}>
                                    Đã bảo chứng
                                </Text>
                            </View>

                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => setShowHistoryModal(true)}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 4,
                                    paddingHorizontal: 8,
                                    paddingVertical: 4,
                                    borderRadius: 10,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                }}
                            >
                                <History size={12} color={colors.textSecondary} />
                                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text }}>
                                    Lịch sử
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Tiêu đề & Số dư khả dụng */}
                    <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '600' }}>
                        Số dư khả dụng
                    </Text>
                    <Text style={{ fontSize: 32, fontWeight: '900', color: colors.primary, marginTop: 4, letterSpacing: -0.5 }}>
                        {walletBalance.toLocaleString('vi-VN')} đ
                    </Text>

                    {/* Dòng trạng thái bảo mật ngắn gọn */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, marginBottom: 18 }}>
                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                            Bảo mật mã hóa quốc tế 256-bit SSL & PCI DSS
                        </Text>
                    </View>

                    {/* Hàng nút thao tác ngang 50/50: Nạp tiền (Primary) & Rút tiền (Secondary) (THEO ĐẶC TẢ BosungRutTien.md) */}
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                        {/* Nút bên trái (Primary CTA - Nền xanh chủ đạo): Nạp tiền */}
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={handlePressTopUp}
                            style={[
                                {
                                    flex: 1,
                                    height: 48,
                                    borderRadius: 14,
                                    backgroundColor: colors.primary,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                },
                                shadows.card,
                            ]}
                        >
                            <Plus size={18} color="#ffffff" strokeWidth={2.5} />
                            <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800' }}>
                                Nạp tiền
                            </Text>
                        </TouchableOpacity>

                        {/* Nút bên phải (Secondary - Nền trắng, viền mảnh): Rút tiền */}
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={handlePressWithdraw}
                            style={{
                                flex: 1,
                                height: 48,
                                borderRadius: 14,
                                backgroundColor: colors.surface,
                                borderWidth: 1.5,
                                borderColor: walletBalance <= 0 ? colors.border : colors.primary,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 8,
                                opacity: walletBalance <= 0 ? 0.45 : 1,
                            }}
                        >
                            <ArrowDownToLine size={18} color={walletBalance <= 0 ? colors.textSecondary : colors.primary} strokeWidth={2.2} />
                            <Text
                                style={{
                                    color: walletBalance <= 0 ? colors.textSecondary : colors.primary,
                                    fontSize: 15,
                                    fontWeight: '800',
                                }}
                            >
                                Rút tiền
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* CARD 2 — PHƯƠNG THỨC THANH TOÁN ĐIỆN TỬ */}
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
                    {/* Header Card 2 */}
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginBottom: 16,
                        }}
                    >
                        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                            Phương thức thanh toán điện tử
                        </Text>

                        {paymentMethods.length > 0 && (
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => setShowSelectModal(true)}
                                style={{
                                    paddingHorizontal: 10,
                                    paddingVertical: 5,
                                    borderRadius: 10,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                }}
                            >
                                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>
                                    + Thêm mới
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {/* DANH SÁCH PHƯƠNG THỨC HOẶC TRẠNG THÁI TRỐNG (EMPTY STATE) */}
                    {isLoadingStorage ? (
                        <View style={{ paddingVertical: 32, alignItems: 'center' }}>
                            <ActivityIndicator size="small" color={colors.primary} />
                        </View>
                    ) : paymentMethods.length === 0 ? (
                        /* Trạng thái trống (Empty State) theo đặc tả */
                        <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                            <View
                                style={{
                                    width: 72,
                                    height: 72,
                                    borderRadius: 36,
                                    backgroundColor: colors.surfaceContainer,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: 14,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                }}
                            >
                                <CreditCard size={36} color={colors.outline} strokeWidth={1.5} />
                            </View>
                            <Text
                                style={{
                                    fontSize: 14,
                                    color: colors.textSecondary,
                                    textAlign: 'center',
                                    marginBottom: 20,
                                    paddingHorizontal: 20,
                                    lineHeight: 20,
                                }}
                            >
                                Chưa có phương thức thanh toán điện tử nào được liên kết
                            </Text>

                            {/* Nút chính giữa: + Thêm phương thức thanh toán */}
                            <TouchableOpacity
                                activeOpacity={0.88}
                                onPress={() => setShowSelectModal(true)}
                                style={[
                                    {
                                        paddingHorizontal: 24,
                                        height: 48,
                                        borderRadius: 16,
                                        backgroundColor: colors.primary,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 8,
                                        width: '100%',
                                    },
                                    shadows.card,
                                ]}
                            >
                                <Plus size={18} color="#ffffff" strokeWidth={2.5} />
                                <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800' }}>
                                    Thêm phương thức thanh toán
                                </Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        /* Danh sách phương thức đã liên kết */
                        <View style={{ gap: 12 }}>
                            {paymentMethods.map((item) => (
                                <TouchableOpacity
                                    key={item.id}
                                    activeOpacity={0.8}
                                    onPress={() => {
                                        setSelectedItemForAction(item);
                                        setShowActionModal(true);
                                    }}
                                    style={{
                                        padding: 14,
                                        borderRadius: 18,
                                        backgroundColor: item.isDefault ? colors.surfaceContainer : colors.surface,
                                        borderWidth: 1.5,
                                        borderColor: item.isDefault ? colors.primary : colors.border,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                    }}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
                                        {/* LOGO CHÍNH THỨC CỦA THƯƠNG HIỆU */}
                                        <View
                                            style={{
                                                width: 52,
                                                height: 52,
                                                borderRadius: 14,
                                                backgroundColor: '#ffffff',
                                                borderWidth: 1,
                                                borderColor: colors.border,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                overflow: 'hidden',
                                                padding: 4,
                                            }}
                                        >
                                            <Image
                                                source={getLogoSource(item.subType, item.type, item.bankName)}
                                                style={{ width: '100%', height: '100%' }}
                                                contentFit="contain"
                                            />
                                        </View>

                                        {/* Thông tin thẻ / ví */}
                                        <View style={{ flex: 1, paddingRight: 8 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                                                    {item.title}
                                                </Text>
                                                {item.isDefault && (
                                                    <View
                                                        style={{
                                                            paddingHorizontal: 8,
                                                            paddingVertical: 2,
                                                            borderRadius: 6,
                                                            backgroundColor: colors.primary,
                                                        }}
                                                    >
                                                        <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '800' }}>
                                                            Mặc định
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                            <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 4 }}>
                                                {item.detail}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Nút tùy chọn 3 chấm */}
                                    <View
                                        style={{
                                            width: 32,
                                            height: 32,
                                            borderRadius: 16,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        <MoreVertical size={18} color={colors.textSecondary} />
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}
                </View>

                {/* Ghi chú an toàn phía dưới cùng */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 24 }}>
                    <Lock size={13} color={colors.textSecondary} />
                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                        Dữ liệu được bảo mật chuẩn PCI DSS và chứng thực bởi VNPAY/Napas
                    </Text>
                </View>
            </ScrollView>

            {/* ============================================================== */}
            {/* 2. BOTTOM-SHEET: CHỌN LOẠI PHƯƠNG THỨC ĐIỆN TỬ (5 KÊNH)        */}
            {/* ============================================================== */}
            <Modal
                visible={showSelectModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowSelectModal(false)}
            >
                <Pressable
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
                    onPress={() => setShowSelectModal(false)}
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

                        {/* Tiêu đề Bottom Sheet */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                Chọn phương thức thanh toán điện tử
                            </Text>
                            <TouchableOpacity
                                onPress={() => setShowSelectModal(false)}
                                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        {/* Danh sách 5 lựa chọn với Logo chuẩn */}
                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                            {/* 1. Thẻ Visa / Mastercard / JCB */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => handleSelectChannel('CREDIT_CARD')}
                                style={{
                                    padding: 14,
                                    borderRadius: 18,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
                                    <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: '#ffffff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 4 }}>
                                        <Image source={PAYMENT_LOGOS.VISA} style={{ width: 44, height: 26 }} contentFit="contain" />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                            Thẻ Visa / Mastercard / JCB
                                        </Text>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                            Thanh toán quốc tế, bảo mật 3D Secure
                                        </Text>
                                    </View>
                                </View>
                                <ChevronRight size={18} color={colors.textSecondary} />
                            </TouchableOpacity>

                            {/* 2. Thẻ ATM nội địa (NAPAS) */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => handleSelectChannel('ATM_NAPAS')}
                                style={{
                                    padding: 14,
                                    borderRadius: 18,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
                                    <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: '#ffffff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 4 }}>
                                        <Image source={PAYMENT_LOGOS.NAPAS} style={{ width: 44, height: 26 }} contentFit="contain" />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                            Thẻ ATM nội địa (NAPAS)
                                        </Text>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                            Tài khoản ngân hàng nội địa có Internet Banking
                                        </Text>
                                    </View>
                                </View>
                                <ChevronRight size={18} color={colors.textSecondary} />
                            </TouchableOpacity>

                            {/* 3. Ví MoMo */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => handleSelectChannel('MOMO')}
                                style={{
                                    padding: 14,
                                    borderRadius: 18,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
                                    <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: '#ffffff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 4 }}>
                                        <Image source={PAYMENT_LOGOS.MOMO} style={{ width: 44, height: 44, borderRadius: 10 }} contentFit="cover" />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                            Ví MoMo
                                        </Text>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                            Liên kết nhanh qua ứng dụng MoMo
                                        </Text>
                                    </View>
                                </View>
                                <ChevronRight size={18} color={colors.textSecondary} />
                            </TouchableOpacity>

                            {/* 4. Ví ZaloPay */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => handleSelectChannel('ZALOPAY')}
                                style={{
                                    padding: 14,
                                    borderRadius: 18,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
                                    <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: '#ffffff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 4 }}>
                                        <Image source={PAYMENT_LOGOS.ZALOPAY} style={{ width: 44, height: 44, borderRadius: 10 }} contentFit="cover" />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                            Ví ZaloPay
                                        </Text>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                            Liên kết nhanh qua ứng dụng ZaloPay
                                        </Text>
                                    </View>
                                </View>
                                <ChevronRight size={18} color={colors.textSecondary} />
                            </TouchableOpacity>

                            {/* 5. Ví VNPay / QR Ngân hàng */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => handleSelectChannel('VNPAY')}
                                style={{
                                    padding: 14,
                                    borderRadius: 18,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
                                    <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: '#ffffff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 4 }}>
                                        <Image source={PAYMENT_LOGOS.VNPAY} style={{ width: 44, height: 32 }} contentFit="contain" />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                            Ví VNPay / QR Ngân hàng
                                        </Text>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                            Cổng thanh toán điện tử
                                        </Text>
                                    </View>
                                </View>
                                <ChevronRight size={18} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </ScrollView>

                        {/* Footer Bottom-sheet */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 20 }}>
                            <Lock size={13} color={colors.textSecondary} />
                            <Text style={{ fontSize: 11, color: colors.textSecondary, textAlign: 'center' }}>
                                Thông tin thanh toán của bạn được mã hóa và bảo vệ theo tiêu chuẩn bảo mật quốc tế.
                            </Text>
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* ============================================================== */}
            {/* 3. MÀN HÌNH / SHEET NHẬP THÔNG TIN LIÊN KẾT CHI TIẾT          */}
            {/* ============================================================== */}
            <Modal
                visible={showFormModal}
                transparent
                animationType="slide"
                onRequestClose={() => {
                    if (!isSubmitting) setShowFormModal(false);
                }}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
                >
                    <Pressable
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 20,
                            maxHeight: '92%',
                        }}
                        onPress={(e) => e.stopPropagation()}
                    >
                        {/* Header Form */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                            <TouchableOpacity
                                onPress={() => {
                                    setShowFormModal(false);
                                    setTimeout(() => setShowSelectModal(true), 250);
                                }}
                                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <ArrowLeft size={18} color={colors.text} />
                            </TouchableOpacity>

                            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                                {selectedChannel === 'CREDIT_CARD'
                                    ? 'Thẻ Visa / Mastercard / JCB'
                                    : selectedChannel === 'ATM_NAPAS'
                                    ? 'Thẻ ATM Nội Địa (NAPAS)'
                                    : selectedChannel === 'MOMO'
                                    ? 'Liên kết Ví MoMo'
                                    : selectedChannel === 'ZALOPAY'
                                    ? 'Liên kết Ví ZaloPay'
                                    : 'Liên kết Ví VNPay'}
                            </Text>

                            <TouchableOpacity
                                onPress={() => setShowFormModal(false)}
                                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        {/* Banner Lỗi cổng thanh toán nếu có */}
                        {bannerError && (
                            <View
                                style={{
                                    padding: 12,
                                    borderRadius: 12,
                                    backgroundColor: '#fee2e2',
                                    borderWidth: 1,
                                    borderColor: '#ef4444',
                                    marginBottom: 16,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 8,
                                }}
                            >
                                <AlertCircle size={18} color="#ef4444" />
                                <Text style={{ color: '#b91c1c', fontSize: 13, fontWeight: '600', flex: 1 }}>
                                    {bannerError}
                                </Text>
                            </View>
                        )}

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
                            {/* -------------------------------------------------- */}
                            {/* 3.1. TRƯỜNG HỢP CHỌN THẺ VISA / MASTERCARD / JCB   */}
                            {/* -------------------------------------------------- */}
                            {selectedChannel === 'CREDIT_CARD' && (
                                <View style={{ gap: 16 }}>
                                    {/* Ô Số thẻ */}
                                    <View>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                                            Số thẻ
                                        </Text>
                                        <View
                                            style={{
                                                height: 52,
                                                borderRadius: 14,
                                                borderWidth: 1.5,
                                                borderColor: formErrors.cardNumber ? '#ef4444' : colors.border,
                                                backgroundColor: colors.surfaceContainer,
                                                paddingHorizontal: 16,
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                            }}
                                        >
                                            <TextInput
                                                style={{ flex: 1, fontSize: 16, fontWeight: '700', color: colors.text, letterSpacing: 1 }}
                                                placeholder="4123 4567 8901 2345"
                                                placeholderTextColor={colors.placeholder}
                                                keyboardType="numeric"
                                                value={cardNumber}
                                                onChangeText={handleCardNumberChange}
                                            />

                                            {/* Hiển thị logo Visa / Mastercard / JCB chuẩn xác */}
                                            {cardBrand ? (
                                                <View
                                                    style={{
                                                        width: 44,
                                                        height: 28,
                                                        backgroundColor: '#ffffff',
                                                        borderRadius: 6,
                                                        borderWidth: 1,
                                                        borderColor: colors.border,
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        overflow: 'hidden',
                                                        padding: 2,
                                                    }}
                                                >
                                                    <Image
                                                        source={PAYMENT_LOGOS[cardBrand]}
                                                        style={{ width: '100%', height: '100%' }}
                                                        contentFit="contain"
                                                    />
                                                </View>
                                            ) : (
                                                <CreditCard size={20} color={colors.textSecondary} />
                                            )}
                                        </View>
                                        {formErrors.cardNumber && (
                                            <Text style={{ color: '#ef4444', fontSize: 12, marginTop: 4, fontWeight: '600' }}>
                                                {formErrors.cardNumber}
                                            </Text>
                                        )}
                                    </View>

                                    {/* Hàng ngang 2 cột: Ngày hết hạn & Mã bảo mật CVV/CVC */}
                                    <View style={{ flexDirection: 'row', gap: 12 }}>
                                        {/* Cột trái: Ngày hết hạn */}
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                                                Ngày hết hạn
                                            </Text>
                                            <View
                                                style={{
                                                    height: 52,
                                                    borderRadius: 14,
                                                    borderWidth: 1.5,
                                                    borderColor: formErrors.cardExpiry ? '#ef4444' : colors.border,
                                                    backgroundColor: colors.surfaceContainer,
                                                    paddingHorizontal: 16,
                                                    justifyContent: 'center',
                                                }}
                                            >
                                                <TextInput
                                                    style={{ fontSize: 16, fontWeight: '700', color: colors.text }}
                                                    placeholder="MM/YY"
                                                    placeholderTextColor={colors.placeholder}
                                                    keyboardType="numeric"
                                                    value={cardExpiry}
                                                    onChangeText={handleExpiryChange}
                                                />
                                            </View>
                                            {formErrors.cardExpiry && (
                                                <Text style={{ color: '#ef4444', fontSize: 12, marginTop: 4, fontWeight: '600' }}>
                                                    {formErrors.cardExpiry}
                                                </Text>
                                            )}
                                        </View>

                                        {/* Cột phải: Mã bảo mật CVV/CVC */}
                                        <View style={{ flex: 1 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                                                    Mã bảo mật
                                                </Text>
                                                <TouchableOpacity onPress={() => setShowCvvHint(!showCvvHint)}>
                                                    <HelpCircle size={15} color={colors.primary} />
                                                </TouchableOpacity>
                                            </View>

                                            <View
                                                style={{
                                                    height: 52,
                                                    borderRadius: 14,
                                                    borderWidth: 1.5,
                                                    borderColor: formErrors.cardCvv ? '#ef4444' : colors.border,
                                                    backgroundColor: colors.surfaceContainer,
                                                    paddingHorizontal: 16,
                                                    justifyContent: 'center',
                                                }}
                                            >
                                                <TextInput
                                                    style={{ fontSize: 16, fontWeight: '700', color: colors.text }}
                                                    placeholder="CVV/CVC"
                                                    placeholderTextColor={colors.placeholder}
                                                    keyboardType="numeric"
                                                    secureTextEntry
                                                    value={cardCvv}
                                                    onChangeText={handleCvvChange}
                                                />
                                            </View>
                                            {formErrors.cardCvv && (
                                                <Text style={{ color: '#ef4444', fontSize: 12, marginTop: 4, fontWeight: '600' }}>
                                                    {formErrors.cardCvv}
                                                </Text>
                                            )}
                                        </View>
                                    </View>

                                    {/* Tooltip giải thích CVV */}
                                    {showCvvHint && (
                                        <View style={{ padding: 10, borderRadius: 10, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border }}>
                                            <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 16 }}>
                                                Mã CVV/CVC gồm 3 hoặc 4 chữ số bảo mật được in ở mặt sau thẻ của bạn.
                                            </Text>
                                        </View>
                                    )}

                                    {/* Tên chủ thẻ (chữ IN HOA KHÔNG DẤU) */}
                                    <View>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                                            Tên chủ thẻ
                                        </Text>
                                        <View
                                            style={{
                                                height: 52,
                                                borderRadius: 14,
                                                borderWidth: 1.5,
                                                borderColor: formErrors.cardHolder ? '#ef4444' : colors.border,
                                                backgroundColor: colors.surfaceContainer,
                                                paddingHorizontal: 16,
                                                justifyContent: 'center',
                                            }}
                                        >
                                            <TextInput
                                                style={{ fontSize: 15, fontWeight: '700', color: colors.text, textTransform: 'uppercase' }}
                                                placeholder="NGUYEN VAN A"
                                                placeholderTextColor={colors.placeholder}
                                                autoCapitalize="characters"
                                                value={cardHolder}
                                                onChangeText={(val) => {
                                                    setCardHolder(toNonDiacriticsUpper(val));
                                                    if (formErrors.cardHolder) {
                                                        setFormErrors((prev) => ({ ...prev, cardHolder: '' }));
                                                    }
                                                }}
                                            />
                                        </View>
                                        {formErrors.cardHolder && (
                                            <Text style={{ color: '#ef4444', fontSize: 12, marginTop: 4, fontWeight: '600' }}>
                                                {formErrors.cardHolder}
                                            </Text>
                                        )}
                                    </View>

                                    {/* Tùy chọn mặc định */}
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => setCardIsDefault(!cardIsDefault)}
                                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}
                                    >
                                        <View
                                            style={{
                                                width: 22,
                                                height: 22,
                                                borderRadius: 6,
                                                borderWidth: 2,
                                                borderColor: cardIsDefault ? colors.primary : colors.border,
                                                backgroundColor: cardIsDefault ? colors.primary : 'transparent',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {cardIsDefault && <Check size={14} color="#ffffff" strokeWidth={3} />}
                                        </View>
                                        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                                            Đặt làm phương thức thanh toán mặc định
                                        </Text>
                                    </TouchableOpacity>

                                    {/* Nút CTA dưới cùng: Liên kết thẻ */}
                                    <TouchableOpacity
                                        activeOpacity={0.88}
                                        disabled={isSubmitting}
                                        onPress={handleSubmitLink}
                                        style={[
                                            {
                                                height: 52,
                                                borderRadius: 16,
                                                backgroundColor: isSubmitting ? colors.outline : colors.primary,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                marginTop: 12,
                                            },
                                            shadows.card,
                                        ]}
                                    >
                                        {isSubmitting ? (
                                            <ActivityIndicator size="small" color="#ffffff" />
                                        ) : (
                                            <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '800' }}>
                                                Liên kết thẻ
                                            </Text>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            )}

                            {/* -------------------------------------------------- */}
                            {/* 3.2. TRƯỜNG HỢP CHỌN THẺ ATM NỘI ĐỊA (NAPAS)       */}
                            {/* -------------------------------------------------- */}
                            {selectedChannel === 'ATM_NAPAS' && (
                                <View style={{ gap: 16 }}>
                                    {/* Chọn ngân hàng: Thanh tìm kiếm nhanh */}
                                    <View>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                                            Chọn ngân hàng
                                        </Text>

                                        <View
                                            style={{
                                                height: 44,
                                                borderRadius: 12,
                                                backgroundColor: colors.surfaceContainer,
                                                paddingHorizontal: 12,
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 8,
                                                marginBottom: 10,
                                                borderWidth: 1,
                                                borderColor: colors.border,
                                            }}
                                        >
                                            <Search size={16} color={colors.textSecondary} />
                                            <TextInput
                                                style={{ flex: 1, fontSize: 14, color: colors.text }}
                                                placeholder="Tìm kiếm ngân hàng (VCB, MB, TCB...)"
                                                placeholderTextColor={colors.placeholder}
                                                value={bankSearch}
                                                onChangeText={setBankSearch}
                                            />
                                            {bankSearch ? (
                                                <TouchableOpacity onPress={() => setBankSearch('')}>
                                                    <X size={16} color={colors.textSecondary} />
                                                </TouchableOpacity>
                                            ) : null}
                                        </View>

                                        {/* Lưới Logo các ngân hàng phổ biến */}
                                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                            {filteredBanks.map((bank) => {
                                                const isSelected = selectedBank === bank.name;
                                                return (
                                                    <TouchableOpacity
                                                        key={bank.code}
                                                        activeOpacity={0.8}
                                                        onPress={() => setSelectedBank(bank.name)}
                                                        style={{
                                                            paddingHorizontal: 10,
                                                            paddingVertical: 8,
                                                            borderRadius: 14,
                                                            backgroundColor: isSelected ? bank.bg : colors.surface,
                                                            borderWidth: 1.5,
                                                            borderColor: isSelected ? bank.color : colors.border,
                                                            flexDirection: 'row',
                                                            alignItems: 'center',
                                                            gap: 8,
                                                            width: '48%',
                                                        }}
                                                    >
                                                        <View
                                                            style={{
                                                                width: 32,
                                                                height: 32,
                                                                borderRadius: 8,
                                                                backgroundColor: '#ffffff',
                                                                borderWidth: 1,
                                                                borderColor: '#e2e8f0',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                overflow: 'hidden',
                                                                padding: 2,
                                                            }}
                                                        >
                                                            <Image
                                                                source={bank.logo}
                                                                style={{ width: '100%', height: '100%' }}
                                                                contentFit="contain"
                                                            />
                                                        </View>
                                                        <View style={{ flex: 1 }}>
                                                            <Text style={{ fontSize: 13, fontWeight: '800', color: bank.color }}>
                                                                {bank.shortName}
                                                            </Text>
                                                            <Text style={{ fontSize: 11, color: colors.textSecondary }} numberOfLines={1}>
                                                                {bank.name}
                                                            </Text>
                                                        </View>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </View>
                                    </View>

                                    {/* Số thẻ / Số tài khoản */}
                                    <View>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                                            Số thẻ / Số tài khoản
                                        </Text>
                                        <View
                                            style={{
                                                height: 52,
                                                borderRadius: 14,
                                                borderWidth: 1.5,
                                                borderColor: formErrors.atmNumber ? '#ef4444' : colors.border,
                                                backgroundColor: colors.surfaceContainer,
                                                paddingHorizontal: 16,
                                                justifyContent: 'center',
                                            }}
                                        >
                                            <TextInput
                                                style={{ fontSize: 16, fontWeight: '700', color: colors.text }}
                                                placeholder="Nhập số thẻ ATM hoặc số tài khoản"
                                                placeholderTextColor={colors.placeholder}
                                                keyboardType="numeric"
                                                value={atmNumber}
                                                onChangeText={(val) => {
                                                    setAtmNumber(val.replace(/\D/g, ''));
                                                    if (formErrors.atmNumber) setFormErrors((prev) => ({ ...prev, atmNumber: '' }));
                                                }}
                                            />
                                        </View>
                                        {formErrors.atmNumber && (
                                            <Text style={{ color: '#ef4444', fontSize: 12, marginTop: 4, fontWeight: '600' }}>
                                                {formErrors.atmNumber}
                                            </Text>
                                        )}
                                    </View>

                                    {/* Tên chủ thẻ (chữ IN HOA KHÔNG DẤU) */}
                                    <View>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                                            Tên chủ thẻ / chủ tài khoản
                                        </Text>
                                        <View
                                            style={{
                                                height: 52,
                                                borderRadius: 14,
                                                borderWidth: 1.5,
                                                borderColor: formErrors.atmHolder ? '#ef4444' : colors.border,
                                                backgroundColor: colors.surfaceContainer,
                                                paddingHorizontal: 16,
                                                justifyContent: 'center',
                                            }}
                                        >
                                            <TextInput
                                                style={{ fontSize: 15, fontWeight: '700', color: colors.text, textTransform: 'uppercase' }}
                                                placeholder="NGUYEN VAN A"
                                                placeholderTextColor={colors.placeholder}
                                                autoCapitalize="characters"
                                                value={atmHolder}
                                                onChangeText={(val) => {
                                                    setAtmHolder(toNonDiacriticsUpper(val));
                                                    if (formErrors.atmHolder) setFormErrors((prev) => ({ ...prev, atmHolder: '' }));
                                                }}
                                            />
                                        </View>
                                        {formErrors.atmHolder && (
                                            <Text style={{ color: '#ef4444', fontSize: 12, marginTop: 4, fontWeight: '600' }}>
                                                {formErrors.atmHolder}
                                            </Text>
                                        )}
                                    </View>

                                    {/* Lưu ý nhỏ */}
                                    <View
                                        style={{
                                            padding: 12,
                                            borderRadius: 12,
                                            backgroundColor: colors.surfaceContainer,
                                            borderWidth: 1,
                                            borderColor: colors.border,
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 8,
                                        }}
                                    >
                                        <HelpCircle size={16} color={colors.primary} />
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1, lineHeight: 17 }}>
                                            Đảm bảo thẻ/tài khoản của bạn đã đăng ký dịch vụ Internet Banking / Thanh toán trực tuyến.
                                        </Text>
                                    </View>

                                    {/* Tùy chọn mặc định */}
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => setAtmIsDefault(!atmIsDefault)}
                                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}
                                    >
                                        <View
                                            style={{
                                                width: 22,
                                                height: 22,
                                                borderRadius: 6,
                                                borderWidth: 2,
                                                borderColor: atmIsDefault ? colors.primary : colors.border,
                                                backgroundColor: atmIsDefault ? colors.primary : 'transparent',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {atmIsDefault && <Check size={14} color="#ffffff" strokeWidth={3} />}
                                        </View>
                                        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                                            Đặt làm phương thức thanh toán mặc định
                                        </Text>
                                    </TouchableOpacity>

                                    {/* Nút CTA dưới cùng: Tiếp tục liên kết */}
                                    <TouchableOpacity
                                        activeOpacity={0.88}
                                        disabled={isSubmitting}
                                        onPress={handleSubmitLink}
                                        style={[
                                            {
                                                height: 52,
                                                borderRadius: 16,
                                                backgroundColor: isSubmitting ? colors.outline : colors.primary,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                marginTop: 12,
                                            },
                                            shadows.card,
                                        ]}
                                    >
                                        {isSubmitting ? (
                                            <ActivityIndicator size="small" color="#ffffff" />
                                        ) : (
                                            <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '800' }}>
                                                Tiếp tục liên kết
                                            </Text>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            )}

                            {/* -------------------------------------------------- */}
                            {/* 3.3. TRƯỜNG HỢP CHỌN VÍ ĐIỆN TỬ (MOMO/ZALOPAY/VNPAY) */}
                            {/* -------------------------------------------------- */}
                            {(selectedChannel === 'MOMO' || selectedChannel === 'ZALOPAY' || selectedChannel === 'VNPAY') && (
                                <View style={{ gap: 18 }}>
                                    {/* Thẻ nhận diện ví với Logo chính thức */}
                                    <View
                                        style={{
                                            padding: 20,
                                            borderRadius: 20,
                                            backgroundColor:
                                                selectedChannel === 'MOMO'
                                                    ? '#a50064'
                                                    : selectedChannel === 'ZALOPAY'
                                                    ? '#0068ff'
                                                    : '#005baa',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: 10,
                                        }}
                                    >
                                        <View
                                            style={{
                                                width: 64,
                                                height: 64,
                                                borderRadius: 20,
                                                backgroundColor: '#ffffff',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                overflow: 'hidden',
                                                padding: 4,
                                            }}
                                        >
                                            <Image
                                                source={
                                                    selectedChannel === 'MOMO'
                                                        ? PAYMENT_LOGOS.MOMO
                                                        : selectedChannel === 'ZALOPAY'
                                                        ? PAYMENT_LOGOS.ZALOPAY
                                                        : PAYMENT_LOGOS.VNPAY
                                                }
                                                style={{ width: '100%', height: '100%' }}
                                                contentFit={selectedChannel === 'MOMO' || selectedChannel === 'ZALOPAY' ? 'cover' : 'contain'}
                                            />
                                        </View>
                                        <Text style={{ fontSize: 18, fontWeight: '900', color: '#ffffff' }}>
                                            {selectedChannel === 'MOMO'
                                                ? 'Ví Điện Tử MoMo'
                                                : selectedChannel === 'ZALOPAY'
                                                ? 'Ví Điện Tử ZaloPay'
                                                : 'Cổng Thanh Toán VNPay'}
                                        </Text>
                                        <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)' }}>
                                            Ủy quyền thanh toán nhanh & tiện lợi qua JobFlash
                                        </Text>
                                    </View>

                                    {/* Số điện thoại đăng ký ví */}
                                    <View>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                                            Số điện thoại đăng ký ví
                                        </Text>
                                        <View
                                            style={{
                                                height: 52,
                                                borderRadius: 14,
                                                borderWidth: 1.5,
                                                borderColor: formErrors.walletPhone ? '#ef4444' : colors.border,
                                                backgroundColor: colors.surfaceContainer,
                                                paddingHorizontal: 16,
                                                justifyContent: 'center',
                                            }}
                                        >
                                            <TextInput
                                                style={{ fontSize: 16, fontWeight: '700', color: colors.text }}
                                                placeholder="0912 345 678"
                                                placeholderTextColor={colors.placeholder}
                                                keyboardType="phone-pad"
                                                value={walletPhone}
                                                onChangeText={(val) => {
                                                    setWalletPhone(val);
                                                    if (formErrors.walletPhone) setFormErrors((prev) => ({ ...prev, walletPhone: '' }));
                                                }}
                                            />
                                        </View>
                                        {formErrors.walletPhone && (
                                            <Text style={{ color: '#ef4444', fontSize: 12, marginTop: 4, fontWeight: '600' }}>
                                                {formErrors.walletPhone}
                                            </Text>
                                        )}
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 6 }}>
                                            Tự động điền số điện thoại tài khoản JobFlash của bạn. Bạn có thể thay đổi nếu ví dùng số khác.
                                        </Text>
                                    </View>

                                    {/* Tùy chọn mặc định */}
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => setWalletIsDefault(!walletIsDefault)}
                                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}
                                    >
                                        <View
                                            style={{
                                                width: 22,
                                                height: 22,
                                                borderRadius: 6,
                                                borderWidth: 2,
                                                borderColor: walletIsDefault ? colors.primary : colors.border,
                                                backgroundColor: walletIsDefault ? colors.primary : 'transparent',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {walletIsDefault && <Check size={14} color="#ffffff" strokeWidth={3} />}
                                        </View>
                                        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                                            Đặt làm phương thức thanh toán mặc định
                                        </Text>
                                    </TouchableOpacity>

                                    {/* Nút CTA dưới cùng: Xác nhận liên kết ví */}
                                    <TouchableOpacity
                                        activeOpacity={0.88}
                                        disabled={isSubmitting}
                                        onPress={handleSubmitLink}
                                        style={[
                                            {
                                                height: 52,
                                                borderRadius: 16,
                                                backgroundColor: isSubmitting ? colors.outline : colors.primary,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                marginTop: 12,
                                            },
                                            shadows.card,
                                        ]}
                                    >
                                        {isSubmitting ? (
                                            <ActivityIndicator size="small" color="#ffffff" />
                                        ) : (
                                            <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '800' }}>
                                                Xác nhận liên kết ví
                                            </Text>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            )}
                        </ScrollView>
                    </Pressable>
                </KeyboardAvoidingView>
            </Modal>

            {/* ============================================================== */}
            {/* 4. MODAL THAO TÁC VỚI PHƯƠNG THỨC ĐÃ LƯU (ĐẶT MẶC ĐỊNH / HỦY) */}
            {/* ============================================================== */}
            <Modal
                visible={showActionModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowActionModal(false)}
            >
                <Pressable
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
                    onPress={() => setShowActionModal(false)}
                >
                    <Pressable
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 24,
                            borderTopRightRadius: 24,
                            padding: 20,
                            paddingBottom: Platform.OS === 'ios' ? 36 : 24,
                        }}
                        onPress={(e) => e.stopPropagation()}
                    >
                        <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14 }} />

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#ffffff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 3 }}>
                                <Image
                                    source={getLogoSource(selectedItemForAction?.subType, selectedItemForAction?.type, selectedItemForAction?.bankName)}
                                    style={{ width: '100%', height: '100%' }}
                                    contentFit="contain"
                                />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                                    {selectedItemForAction?.title}
                                </Text>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>
                                    {selectedItemForAction?.detail}
                                </Text>
                            </View>
                        </View>

                        <View style={{ gap: 10 }}>
                            {/* Đặt làm mặc định */}
                            {!selectedItemForAction?.isDefault && (
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => selectedItemForAction && handleSetDefault(selectedItemForAction)}
                                    style={{
                                        padding: 16,
                                        borderRadius: 16,
                                        backgroundColor: colors.surfaceContainer,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 12,
                                    }}
                                >
                                    <Star size={20} color={colors.primary} />
                                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                                        Đặt làm phương thức mặc định
                                    </Text>
                                </TouchableOpacity>
                            )}

                            {/* Hủy liên kết (Nút đỏ Destructive) */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => selectedItemForAction && handleUnlink(selectedItemForAction)}
                                style={{
                                    padding: 16,
                                    borderRadius: 16,
                                    backgroundColor: '#fee2e2',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 12,
                                }}
                            >
                                <Trash2 size={20} color="#ef4444" />
                                <Text style={{ fontSize: 15, fontWeight: '700', color: '#ef4444' }}>
                                    Hủy liên kết phương thức này
                                </Text>
                            </TouchableOpacity>

                            {/* Đóng */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setShowActionModal(false)}
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginTop: 4,
                                }}
                            >
                                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textSecondary }}>
                                    Đóng
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* ============================================================== */}
            {/* 5. MODAL NẠP TIỀN VÀO VÍ JOBFLASH                              */}
            {/* ============================================================== */}
            <Modal
                visible={showTopUpModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowTopUpModal(false)}
            >
                <Pressable
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
                    onPress={() => setShowTopUpModal(false)}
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
                                Nạp tiền vào Ví JobFlash
                            </Text>
                            <TouchableOpacity
                                onPress={() => setShowTopUpModal(false)}
                                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        {/* RÀNG BUỘC KIỂM TRA PHƯƠNG THỨC LIÊN KẾT */}
                        {paymentMethods.length === 0 ? (
                            <View
                                style={{
                                    padding: 18,
                                    borderRadius: 18,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1.5,
                                    borderColor: 'rgba(239, 68, 68, 0.45)',
                                    alignItems: 'center',
                                    gap: 12,
                                    marginVertical: 16,
                                }}
                            >
                                <AlertCircle size={32} color="#ef4444" />
                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.error, textAlign: 'center' }}>
                                    Chưa có phương thức thanh toán
                                </Text>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 18 }}>
                                    Bạn cần liên kết ít nhất một phương thức thanh toán điện tử (Thẻ ATM, Visa/Mastercard hoặc Ví điện tử) trước khi thực hiện nạp tiền.
                                </Text>
                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    onPress={() => {
                                        setShowTopUpModal(false);
                                        setTimeout(() => setShowSelectModal(true), 250);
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
                                        + Thêm phương thức thanh toán
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <ScrollView showsVerticalScrollIndicator={false}>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 10 }}>
                                    Chọn mệnh giá nạp nhanh:
                                </Text>

                                {/* Mệnh giá gợi ý */}
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
                                    {[50000, 100000, 200000, 500000, 1000000].map((amt) => {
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

                                {/* Chọn nguồn thanh toán từ các thẻ/ví đã liên kết */}
                                <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 10 }}>
                                    Nguồn tiền thanh toán liên kết:
                                </Text>

                                <View style={{ gap: 8, marginBottom: 20 }}>
                                    {paymentMethods.map((pm) => {
                                        const isSelected = (selectedTopUpMethodId || paymentMethods[0]?.id) === pm.id;
                                        return (
                                            <TouchableOpacity
                                                key={pm.id}
                                                activeOpacity={0.8}
                                                onPress={() => setSelectedTopUpMethodId(pm.id)}
                                                style={{
                                                    padding: 12,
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
                                                    <View
                                                        style={{
                                                            width: 44,
                                                            height: 44,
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
                                                            source={getLogoSource(pm.subType, pm.type, pm.bankName)}
                                                            style={{ width: '100%', height: '100%' }}
                                                            contentFit="contain"
                                                        />
                                                    </View>
                                                    <View style={{ flex: 1 }}>
                                                        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                                                            {pm.title}
                                                        </Text>
                                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                                            {pm.detail}
                                                        </Text>
                                                    </View>
                                                </View>

                                                <View
                                                    style={{
                                                        width: 20,
                                                        height: 20,
                                                        borderRadius: 10,
                                                        borderWidth: 2,
                                                        borderColor: isSelected ? colors.primary : colors.border,
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                    }}
                                                >
                                                    {isSelected && (
                                                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} />
                                                    )}
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    disabled={isToppingUp}
                                    onPress={handleTopUpWallet}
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
                                            Xác nhận nạp {topUpAmount.toLocaleString('vi-VN')} đ
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </ScrollView>
                        )}
                    </Pressable>
                </Pressable>
            </Modal>

            {/* ============================================================== */}
            {/* 6. MODAL LỊCH SỬ VÍ                                            */}
            {/* ============================================================== */}
            <Modal
                visible={showHistoryModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowHistoryModal(false)}
            >
                <Pressable
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
                    onPress={() => setShowHistoryModal(false)}
                >
                    <Pressable
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 20,
                            maxHeight: '80%',
                            paddingBottom: Platform.OS === 'ios' ? 36 : 24,
                        }}
                        onPress={(e) => e.stopPropagation()}
                    >
                        <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14 }} />

                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                Lịch sử biến động ví
                            </Text>
                            <TouchableOpacity
                                onPress={() => setShowHistoryModal(false)}
                                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                            {walletHistory.map((item) => (
                                <View
                                    key={item.id}
                                    style={{
                                        padding: 16,
                                        borderRadius: 16,
                                        backgroundColor: colors.surfaceContainer,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                    }}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                                        <View
                                            style={{
                                                width: 40,
                                                height: 40,
                                                borderRadius: 20,
                                                backgroundColor: item.isPlus ? '#e8f5e9' : '#fee2e2',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {item.isPlus ? (
                                                <ArrowDownLeft size={20} color="#10b981" />
                                            ) : (
                                                <ArrowUpRight size={20} color="#ef4444" />
                                            )}
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                                                {item.title}
                                            </Text>
                                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                                {item.time}
                                            </Text>
                                        </View>
                                    </View>
                                    <Text
                                        style={{
                                            fontSize: 15,
                                            fontWeight: '800',
                                            color: item.isPlus ? '#10b981' : '#ef4444',
                                        }}
                                    >
                                        {item.amount}
                                    </Text>
                                </View>
                            ))}
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>
            {/* ============================================================== */}
            {/* 7. MODAL RÚT TIỀN TỪ VÍ JOBFLASH (THEO ĐẶC TẢ BosungRutTien.md) */}
            {/* ============================================================== */}
            <Modal
                visible={showWithdrawModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowWithdrawModal(false)}
            >
                <Pressable
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
                    onPress={() => setShowWithdrawModal(false)}
                >
                    <Pressable
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 20,
                            maxHeight: '90%',
                            paddingBottom: Platform.OS === 'ios' ? 36 : 24,
                        }}
                        onPress={(e) => e.stopPropagation()}
                    >
                        <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14 }} />

                        {/* KHỐI 1: HEADER & SỐ DƯ KHẢ DỤNG */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                                Rút tiền từ Ví JobFlash
                            </Text>
                            <TouchableOpacity
                                onPress={() => setShowWithdrawModal(false)}
                                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            {/* Card thông tin số dư khả dụng có thể rút */}
                            <View
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    marginBottom: 16,
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <Wallet size={16} color={colors.primary} />
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '600' }}>
                                        Số dư khả dụng có thể rút:
                                    </Text>
                                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.primary }}>
                                        {walletBalance.toLocaleString('vi-VN')} đ
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 11, color: colors.textSecondary, fontStyle: 'italic', lineHeight: 16 }}>
                                    (Đã tự động trừ đi các khoản tiền đang tạm giữ cho những đơn dịch vụ đang tìm thợ hoặc đang thực hiện)
                                </Text>
                            </View>

                            {/* KHỐI 2: NHẬP SỐ TIỀN MUỐN RÚT */}
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 8 }}>
                                Số tiền muốn rút
                            </Text>
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    height: 56,
                                    borderRadius: 16,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1.5,
                                    borderColor: isWithdrawOverBalance ? '#ef4444' : colors.border,
                                    paddingHorizontal: 14,
                                }}
                            >
                                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.primary }}>
                                    VNĐ
                                </Text>
                                <TextInput
                                    value={withdrawAmount}
                                    onChangeText={(text) => {
                                        const raw = text.replace(/\D/g, '');
                                        const num = parseInt(raw, 10);
                                        setWithdrawAmount(num > 0 ? num.toLocaleString('vi-VN') : '');
                                    }}
                                    keyboardType="numeric"
                                    placeholder="0"
                                    placeholderTextColor={colors.textSecondary}
                                    style={{
                                        flex: 1,
                                        fontSize: 22,
                                        fontWeight: '900',
                                        color: colors.primary,
                                        marginLeft: 10,
                                    }}
                                />
                                <TouchableOpacity
                                    activeOpacity={0.75}
                                    onPress={() => setWithdrawAmount(walletBalance.toLocaleString('vi-VN'))}
                                    style={{
                                        paddingHorizontal: 10,
                                        paddingVertical: 6,
                                        borderRadius: 10,
                                        backgroundColor: colors.primary + '18',
                                    }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: '800', color: colors.primary }}>
                                        Rút tất cả
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* Cảnh báo lỗi rút tiền */}
                            {isWithdrawOverBalance && (
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#ef4444', marginTop: 5 }}>
                                    * Số tiền rút vượt quá số dư khả dụng
                                </Text>
                            )}
                            {isWithdrawBelowMin && (
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#f59e0b', marginTop: 5 }}>
                                    * Số tiền rút tối thiểu là 10.000 đ
                                </Text>
                            )}

                            {/* Hàng chip gợi ý mệnh giá nhanh */}
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 18 }}>
                                {[50000, 100000, 200000, 500000].map((amt) => {
                                    const isExceed = amt > walletBalance;
                                    const isSelected = withdrawAmountNum === amt;
                                    return (
                                        <TouchableOpacity
                                            key={amt}
                                            disabled={isExceed}
                                            activeOpacity={0.8}
                                            onPress={() => setWithdrawAmount(amt.toLocaleString('vi-VN'))}
                                            style={{
                                                paddingHorizontal: 14,
                                                paddingVertical: 9,
                                                borderRadius: 12,
                                                backgroundColor: isSelected ? colors.primary : colors.surfaceContainer,
                                                borderWidth: 1.5,
                                                borderColor: isSelected ? colors.primary : colors.border,
                                                opacity: isExceed ? 0.35 : 1,
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: 13,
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

                            {/* KHỐI 3: TÀI KHOẢN NHẬN TIỀN */}
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 8 }}>
                                Tài khoản nhận tiền
                            </Text>

                            {paymentMethods.length > 0 ? (
                                (() => {
                                    const currentWithdrawMethod =
                                        paymentMethods.find((p) => p.id === selectedWithdrawMethodId) || paymentMethods[0];
                                    return (
                                        <View
                                            style={{
                                                padding: 12,
                                                borderRadius: 16,
                                                backgroundColor: colors.surfaceContainer,
                                                borderWidth: 1.5,
                                                borderColor: colors.border,
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginBottom: 16,
                                            }}
                                        >
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                                                <View
                                                    style={{
                                                        width: 44,
                                                        height: 44,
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
                                                        source={getLogoSource(currentWithdrawMethod?.subType, currentWithdrawMethod?.type, currentWithdrawMethod?.bankName)}
                                                        style={{ width: '100%', height: '100%' }}
                                                        contentFit="contain"
                                                    />
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                                                        {currentWithdrawMethod?.title}
                                                    </Text>
                                                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }} numberOfLines={1}>
                                                        {currentWithdrawMethod?.detail}
                                                    </Text>
                                                </View>
                                            </View>

                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={() => setShowSelectWithdrawMethodModal(true)}
                                                style={{
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    gap: 2,
                                                    paddingHorizontal: 10,
                                                    paddingVertical: 6,
                                                    borderRadius: 10,
                                                    backgroundColor: colors.surface,
                                                    borderWidth: 1,
                                                    borderColor: colors.border,
                                                }}
                                            >
                                                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>
                                                    Đổi
                                                </Text>
                                                <ChevronRight size={14} color={colors.primary} />
                                            </TouchableOpacity>
                                        </View>
                                    );
                                })()
                            ) : (
                                <View
                                    style={{
                                        padding: 14,
                                        borderRadius: 16,
                                        backgroundColor: colors.surfaceContainer,
                                        borderWidth: 1.5,
                                        borderColor: 'rgba(239, 68, 68, 0.45)',
                                        alignItems: 'center',
                                        gap: 10,
                                        marginBottom: 16,
                                    }}
                                >
                                    <AlertCircle size={24} color="#ef4444" />
                                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.error, textAlign: 'center' }}>
                                        Bạn chưa có tài khoản ngân hàng hoặc ví điện tử liên kết để nhận tiền.
                                    </Text>
                                    <TouchableOpacity
                                        activeOpacity={0.88}
                                        onPress={() => {
                                            setShowWithdrawModal(false);
                                            setTimeout(() => setShowSelectModal(true), 250);
                                        }}
                                        style={{
                                            paddingHorizontal: 16,
                                            paddingVertical: 8,
                                            borderRadius: 12,
                                            backgroundColor: colors.primary,
                                        }}
                                    >
                                        <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 13 }}>
                                            + Liên kết ngân hàng / ví nhận tiền
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            )}

                            {/* KHỐI 4: ĐỐI SOÁT GIAO DỊCH & NÚT XÁC NHẬN */}
                            <View
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    marginBottom: 16,
                                    gap: 10,
                                }}
                            >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Phí rút tiền</Text>
                                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#10b981' }}>Miễn phí</Text>
                                </View>
                                <View style={{ height: 1, backgroundColor: colors.border }} />
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>Số tiền thực nhận</Text>
                                    <Text style={{ fontSize: 18, fontWeight: '900', color: colors.primary }}>
                                        {withdrawAmountNum.toLocaleString('vi-VN')} đ
                                    </Text>
                                </View>
                            </View>

                            {/* Chính sách tự động rút tiền qua ngày */}
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    backgroundColor: colors.surfaceContainer,
                                    padding: 12,
                                    borderRadius: 14,
                                    marginBottom: 12,
                                    gap: 8,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                }}
                            >
                                <Zap size={15} color={colors.primary} />
                                <Text style={{ fontSize: 11, color: colors.textSecondary, flex: 1, lineHeight: 16 }}>
                                    Chính sách tự động rút qua ngày: Nếu quên rút trong ngày, vào 00:00 hệ thống sẽ tự động trừ phí hoa hồng nợ (nếu có) và rút thẳng về tài khoản nhận của bạn.
                                </Text>
                            </View>

                            {/* Nút CTA: Xác nhận rút tiền */}
                            <TouchableOpacity
                                activeOpacity={0.88}
                                disabled={isWithdrawDisabled}
                                onPress={handleOpenWithdrawPin}
                                style={[
                                    {
                                        height: 52,
                                        borderRadius: 16,
                                        backgroundColor: isWithdrawDisabled ? colors.surfaceContainerHigh : colors.primary,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        marginBottom: 10,
                                    },
                                    !isWithdrawDisabled && shadows.card,
                                ]}
                            >
                                <Text
                                    style={{
                                        color: isWithdrawDisabled ? colors.textSecondary : '#ffffff',
                                        fontSize: 16,
                                        fontWeight: '800',
                                    }}
                                >
                                    Xác nhận rút tiền
                                </Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* ============================================================== */}
            {/* 8. MODAL ĐỔI TÀI KHOẢN NHẬN TIỀN (showSelectWithdrawMethodModal) */}
            {/* ============================================================== */}
            <Modal
                visible={showSelectWithdrawMethodModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowSelectWithdrawMethodModal(false)}
            >
                <Pressable
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
                    onPress={() => setShowSelectWithdrawMethodModal(false)}
                >
                    <Pressable
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 20,
                            maxHeight: '75%',
                            paddingBottom: Platform.OS === 'ios' ? 36 : 24,
                        }}
                        onPress={(e) => e.stopPropagation()}
                    >
                        <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14 }} />

                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                                Chọn tài khoản nhận tiền
                            </Text>
                            <TouchableOpacity
                                onPress={() => setShowSelectWithdrawMethodModal(false)}
                                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <X size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                            {paymentMethods.map((pm) => {
                                const isSelected = (selectedWithdrawMethodId || paymentMethods[0]?.id) === pm.id;
                                return (
                                    <TouchableOpacity
                                        key={pm.id}
                                        activeOpacity={0.8}
                                        onPress={() => {
                                            setSelectedWithdrawMethodId(pm.id);
                                            setShowSelectWithdrawMethodModal(false);
                                        }}
                                        style={{
                                            padding: 12,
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
                                            <View
                                                style={{
                                                    width: 44,
                                                    height: 44,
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
                                                    source={getLogoSource(pm.subType, pm.type, pm.bankName)}
                                                    style={{ width: '100%', height: '100%' }}
                                                    contentFit="contain"
                                                />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                                                    {pm.title}
                                                </Text>
                                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                                    {pm.detail}
                                                </Text>
                                            </View>
                                        </View>

                                        <View
                                            style={{
                                                width: 20,
                                                height: 20,
                                                borderRadius: 10,
                                                borderWidth: 2,
                                                borderColor: isSelected ? colors.primary : colors.border,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {isSelected && (
                                                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} />
                                            )}
                                        </View>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* ============================================================== */}
            {/* 9. MODAL MÃ PIN BẢO MẬT 2 LỚP (showPinModal)                      */}
            {/* ============================================================== */}
            <Modal
                visible={showPinModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowPinModal(false)}
            >
                <Pressable
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}
                    onPress={() => setShowPinModal(false)}
                >
                    <Pressable
                        style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 24,
                            paddingBottom: Platform.OS === 'ios' ? 36 : 24,
                            alignItems: 'center',
                        }}
                        onPress={(e) => e.stopPropagation()}
                    >
                        <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 18 }} />

                        {/* Icon & Tiêu đề */}
                        <View
                            style={{
                                width: 56,
                                height: 56,
                                borderRadius: 28,
                                backgroundColor: colors.primary + '18',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginBottom: 12,
                            }}
                        >
                            <Lock size={26} color={colors.primary} />
                        </View>

                        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center' }}>
                            Mã PIN Ví JobFlash
                        </Text>
                        <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', marginTop: 4, marginBottom: 20 }}>
                            Vui lòng nhập mã PIN gồm 6 số để xác nhận lệnh rút tiền
                        </Text>

                        {/* 6 Ô tròn chỉ báo mã PIN */}
                        <View style={{ flexDirection: 'row', gap: 14, marginBottom: 16 }}>
                            {pinDigits.map((digit, index) => {
                                const isFilled = digit !== '';
                                return (
                                    <View
                                        key={index}
                                        style={{
                                            width: 18,
                                            height: 18,
                                            borderRadius: 9,
                                            backgroundColor: isFilled ? colors.primary : 'transparent',
                                            borderWidth: 2,
                                            borderColor: isFilled ? colors.primary : colors.border,
                                        }}
                                    />
                                );
                            })}
                        </View>

                        {/* Cảnh báo lỗi PIN nếu có */}
                        {pinError && (
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#ef4444', marginBottom: 12, textAlign: 'center' }}>
                                {pinError}
                            </Text>
                        )}

                        {isWithdrawing && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                                <ActivityIndicator size="small" color={colors.primary} />
                                <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '700' }}>
                                    Đang xử lý rút tiền...
                                </Text>
                            </View>
                        )}

                        {/* Gợi ý mã PIN */}
                        <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 16 }}>
                            Mã PIN mặc định: 123456
                        </Text>

                        {/* Bàn phím số an toàn (Custom Numeric Keypad) */}
                        <View style={{ width: '100%', maxWidth: 320, gap: 12 }}>
                            {[
                                ['1', '2', '3'],
                                ['4', '5', '6'],
                                ['7', '8', '9'],
                                ['', '0', 'BACK'],
                            ].map((row, rIdx) => (
                                <View key={rIdx} style={{ flexDirection: 'row', gap: 12, justifyContent: 'center' }}>
                                    {row.map((col, cIdx) => {
                                        if (col === '') {
                                            return <View key={cIdx} style={{ flex: 1, height: 50 }} />;
                                        }
                                        if (col === 'BACK') {
                                            return (
                                                <TouchableOpacity
                                                    key={cIdx}
                                                    activeOpacity={0.7}
                                                    disabled={isWithdrawing}
                                                    onPress={handlePinBackspace}
                                                    style={{
                                                        flex: 1,
                                                        height: 50,
                                                        borderRadius: 16,
                                                        backgroundColor: colors.surfaceContainer,
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                    }}
                                                >
                                                    <Delete size={22} color={colors.text} />
                                                </TouchableOpacity>
                                            );
                                        }
                                        return (
                                            <TouchableOpacity
                                                key={cIdx}
                                                activeOpacity={0.7}
                                                disabled={isWithdrawing}
                                                onPress={() => handlePinKeyPress(col)}
                                                style={{
                                                    flex: 1,
                                                    height: 50,
                                                    borderRadius: 16,
                                                    backgroundColor: colors.surfaceContainer,
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                }}
                                            >
                                                <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>
                                                    {col}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            ))}
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* ============================================================== */}
            {/* 10. MODAL XÁC NHẬN GIAO DỊCH THÀNH CÔNG (withdrawSuccessInfo)     */}
            {/* ============================================================== */}
            <Modal
                visible={withdrawSuccessInfo !== null}
                transparent
                animationType="fade"
                onRequestClose={() => setWithdrawSuccessInfo(null)}
            >
                <View
                    style={{
                        flex: 1,
                        backgroundColor: 'rgba(0,0,0,0.6)',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 24,
                    }}
                >
                    <View
                        style={[
                            {
                                width: '100%',
                                maxWidth: 360,
                                borderRadius: 24,
                                backgroundColor: colors.surface,
                                padding: 24,
                                alignItems: 'center',
                            },
                            shadows.card,
                        ]}
                    >
                        <View
                            style={{
                                width: 64,
                                height: 64,
                                borderRadius: 32,
                                backgroundColor: '#e8f5e9',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginBottom: 16,
                            }}
                        >
                            <CheckCircle2 size={36} color="#10b981" />
                        </View>

                        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center' }}>
                            {withdrawSuccessInfo?.isEWallet ? 'Rút tiền thành công!' : 'Đã tiếp nhận yêu cầu rút tiền'}
                        </Text>

                        <Text style={{ fontSize: 24, fontWeight: '900', color: colors.primary, marginVertical: 8 }}>
                            {withdrawSuccessInfo?.amount.toLocaleString('vi-VN')} đ
                        </Text>

                        <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 20 }}>
                            {withdrawSuccessInfo?.isEWallet
                                ? `Số tiền đã được chuyển ngay lập tức về ${withdrawSuccessInfo?.methodTitle}. Bạn có thể kiểm tra số dư ví nhận ngay.`
                                : `Hệ thống đang xử lý lệnh chuyển tiền về ${withdrawSuccessInfo?.methodTitle}. Tiền sẽ được chuyển vào tài khoản ngân hàng của bạn trong vòng 1–24h làm việc.`}
                        </Text>

                        <TouchableOpacity
                            activeOpacity={0.88}
                            onPress={() => setWithdrawSuccessInfo(null)}
                            style={[
                                {
                                    width: '100%',
                                    height: 48,
                                    borderRadius: 14,
                                    backgroundColor: colors.primary,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                },
                                shadows.card,
                            ]}
                        >
                            <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800' }}>
                                Đã hiểu & Hoàn tất
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}
