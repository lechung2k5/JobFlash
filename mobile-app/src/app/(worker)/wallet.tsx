import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Modal, Image, TextInput, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowLeft, Wallet, AlertCircle, ArrowUpRight, ArrowDownLeft, QrCode, CheckCircle2, X, Zap, Clock, ArrowDownToLine, Building2 } from 'lucide-react-native';
import GlassBottomBar from '../../components/GlassBottomBar';
import LiquidGlassBackdrop from '../../components/LiquidGlassBackdrop';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { JobFlashAPI } from '../../services/apiClient';

export default function WorkerWalletScreen() {
    const router = useRouter();
    const { colors, gradients, shadows, isDark } = useAppTheme();
    const { t, language } = useI18n();

    const [debtBalance, setDebtBalance] = useState(0);
    const [cashCommissionDebt, setCashCommissionDebt] = useState(0);
    const [depositBalance, setDepositBalance] = useState(0);
    const [earningsBalance, setEarningsBalance] = useState(0);
    const [totalEarnings, setTotalEarnings] = useState(0);
    const [todayEarnings, setTodayEarnings] = useState(0);
    const [todayJobsCount, setTodayJobsCount] = useState(0);
    const [totalCommission, setTotalCommission] = useState(0);
    const [netEarnings, setNetEarnings] = useState(0);
    const [completedJobsCount, setCompletedJobsCount] = useState(0);
    const [showQrModal, setShowQrModal] = useState(false);
    const [settling, setSettling] = useState(false);
    const [visibleCount, setVisibleCount] = useState(10);
    const [txFilter, setTxFilter] = useState<'ALL' | 'UNPAID' | 'ONLINE' | 'PAID'>('ALL');
    const [timeFilter, setTimeFilter] = useState<'ALL' | 'TODAY' | '7D' | '30D'>('ALL');

    const [transactions, setTransactions] = useState<Array<{
        title: string;
        time: string;
        rawCreatedAt: string;
        amount: string;
        isPlus: boolean;
        commission: string;
        status: string;
        paymentMethod: string;
    }>>([]);

    const [showWithdrawModal, setShowWithdrawModal] = useState(false);
    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [withdrawTarget, setWithdrawTarget] = useState<'JOBFLASH_WALLET' | 'BANK'>('JOBFLASH_WALLET');
    const [isWithdrawing, setIsWithdrawing] = useState(false);
    const [bankInfo, setBankInfo] = useState('Tài khoản ngân hàng / Ví liên kết mặc định');

    const loadWallet = () => {
        JobFlashAPI.wallet
            .getMyWallet()
            .then((data) => {
                if (!data) return;
                const debt = Number(data.debtBalance || 0);
                const cashDebt = Number(data.cashCommissionDebt ?? data.debtBalance ?? 0);
                const limit = Number(data.debtLimit || 200000);
                const earnings = Number(data.totalEarnings || 0);
                const todayEarn = Number(data.todayEarnings || 0);
                const todayJobs = Number(data.todayJobsCount || 0);
                const commission = Number(data.totalCommission || Math.round(earnings * 0.1));
                const net = Number(data.netEarnings || Math.max(0, earnings - commission));
                const deposit = Number(data.depositBalance || 0);
                const earningsBal = Number(data.earningsBalance ?? 0);

                setDebtBalance(debt);
                setCashCommissionDebt(cashDebt);
                setDepositBalance(deposit);
                setEarningsBalance(earningsBal);
                setTotalEarnings(earnings);
                setTodayEarnings(todayEarn);
                setTodayJobsCount(todayJobs);
                setTotalCommission(commission);
                setNetEarnings(net);
                setCompletedJobsCount(Number(data.completedJobsCount || 0));

                if (data?.user?.workerProfile?.bankAccountNumber) {
                    const profile = data.user.workerProfile;
                    setBankInfo(`${profile.bankName || 'Ngân hàng'} - ${profile.bankAccountNumber} (${profile.bankAccountHolder || data.user.fullName || 'Chính chủ'})`);
                }

                const txItems: any[] = [];
                if (Array.isArray(data.transactions)) {
                    data.transactions.forEach((tx: any) => {
                        if (tx.type === 'AUTO_SETTLEMENT') {
                            txItems.push({
                                title: language === 'vi' ? 'Quyết toán tự động qua ngày' : 'Daily Auto-Settlement',
                                time: new Date(tx.createdAt).toLocaleString('vi-VN'),
                                rawCreatedAt: tx.createdAt,
                                amount: `-${Number(tx.netAmount || 0).toLocaleString('vi-VN')} đ`,
                                isPlus: false,
                                commission: Number(tx.feeDeducted || 0) > 0 ? `-${Number(tx.feeDeducted).toLocaleString('vi-VN')} đ` : '',
                                status: 'PAID',
                                paymentMethod: 'ONLINE',
                            });
                        } else if (tx.type === 'WITHDRAW') {
                            txItems.push({
                                title: language === 'vi' ? 'Rút tiền về ví/ngân hàng' : 'Withdrawal',
                                time: new Date(tx.createdAt).toLocaleString('vi-VN'),
                                rawCreatedAt: tx.createdAt,
                                amount: `-${Number(tx.netAmount || 0).toLocaleString('vi-VN')} đ`,
                                isPlus: false,
                                commission: Number(tx.feeDeducted || 0) > 0 ? `-${Number(tx.feeDeducted).toLocaleString('vi-VN')} đ` : '',
                                status: 'PAID',
                                paymentMethod: 'ONLINE',
                            });
                        }
                    });
                }
                if (Array.isArray(data.debtLogs)) {
                    data.debtLogs.forEach((log: any) => {
                        txItems.push({
                            title: log.job?.title || (language === 'vi' ? 'Ca làm việc hoàn thành' : 'Completed Gig'),
                            time: new Date(log.createdAt).toLocaleString('vi-VN'),
                            rawCreatedAt: log.createdAt,
                            amount: `+${Number(log.jobTotalWage || 0).toLocaleString('vi-VN')} đ`,
                            isPlus: log.status !== 'PAID',
                            commission: `-${Number(log.commissionAmount || 0).toLocaleString('vi-VN')} đ`,
                            status: log.status,
                            paymentMethod: (log.paymentMethod || 'CASH').toUpperCase(),
                        });
                    });
                }
                txItems.sort((a, b) => new Date(b.rawCreatedAt).getTime() - new Date(a.rawCreatedAt).getTime());
                setTransactions(txItems);
            })
            .catch(() => {});
    };

    useEffect(() => {
        loadWallet();
    }, []);

    const filteredTransactions = useMemo(() => {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const ms7d = now.getTime() - 7 * 24 * 60 * 60 * 1000;
        const ms30d = now.getTime() - 30 * 24 * 60 * 60 * 1000;

        return transactions.filter((item) => {
            if (txFilter === 'UNPAID' && item.status !== 'UNPAID') return false;
            if (txFilter === 'PAID' && item.status !== 'PAID') return false;
            if (txFilter === 'ONLINE') {
                const isCash =
                    item.paymentMethod === 'CASH' ||
                    item.paymentMethod === 'TIEN_MAT' ||
                    item.paymentMethod === 'DIRECT';
                if (isCash) return false;
            }
            if (timeFilter !== 'ALL' && item.rawCreatedAt) {
                const ts = new Date(item.rawCreatedAt).getTime();
                if (timeFilter === 'TODAY' && ts < startOfToday) return false;
                if (timeFilter === '7D' && ts < ms7d) return false;
                if (timeFilter === '30D' && ts < ms30d) return false;
            }
            return true;
        });
    }, [transactions, txFilter, timeFilter]);

    const handleConfirmPayment = async () => {
        setSettling(true);
        try {
            await JobFlashAPI.wallet.settleDebt(debtBalance);
            setShowQrModal(false);
            loadWallet();
            Alert.alert(
                t('common.success'),
                language === 'vi' ? 'Hệ thống đã nhận thanh toán phí dịch vụ thành công!' : 'Fee payment confirmed successfully!'
            );
        } catch (e: any) {
            Alert.alert(
                t('common.error'),
                e?.message || (language === 'vi' ? 'Không thể xác nhận thanh toán lúc này.' : 'Payment confirmation failed.')
            );
        } finally {
            setSettling(false);
        }
    };

    const handleConfirmWithdraw = async () => {
        const amountNum = parseInt(withdrawAmount.replace(/\D/g, ''), 10);
        if (!amountNum || amountNum < 10000) {
            Alert.alert(t('common.error'), language === 'vi' ? 'Số tiền rút tối thiểu là 10.000 đ' : 'Minimum withdrawal is 10,000 đ');
            return;
        }
        if (amountNum > currentWithdrawLimit) {
            Alert.alert(
                t('common.error'),
                language === 'vi'
                    ? `Số tiền rút tối đa là ${currentWithdrawLimit.toLocaleString('vi-VN')} đ (Ví JobFlash phải duy trì tối thiểu 50.000 đ để nhận đơn).`
                    : `Maximum withdrawable amount is ${currentWithdrawLimit.toLocaleString('vi-VN')} đ (minimum 50,000 đ must remain in JobFlash Wallet).`
            );
            return;
        }
        setIsWithdrawing(true);
        try {
            const destTitle = withdrawTarget === 'JOBFLASH_WALLET' ? 'Ví JobFlash' : bankInfo;
            const res = await JobFlashAPI.wallet.withdraw(amountNum, destTitle, '123456');
            setShowWithdrawModal(false);
            loadWallet();
            Alert.alert(
                t('common.success'),
                res?.message || (language === 'vi' ? `Đã gửi yêu cầu rút thành công ${amountNum.toLocaleString('vi-VN')} đ!` : 'Withdrawal successful!')
            );
        } catch (e: any) {
            Alert.alert(t('common.error'), e?.message || (language === 'vi' ? 'Lỗi khi rút tiền, vui lòng thử lại sau.' : 'Withdrawal failed.'));
        } finally {
            setIsWithdrawing(false);
        }
    };

    const MIN_WALLET_BALANCE = 50000;
    // Số tiền thực tế được rút về ví = (Thù lao Online chưa rút) - (Phí dịch vụ 10% tiền mặt cần nộp)
    const actualWithdrawable = Math.max(0, earningsBalance - cashCommissionDebt);
    // Số tiền có thể rút ra ngân hàng từ Ví JobFlash (luôn giữ lại tối thiểu 50.000 đ để nhận đơn)
    const walletWithdrawable = Math.max(0, depositBalance - MIN_WALLET_BALANCE);
    const maxBankWithdrawable = actualWithdrawable + walletWithdrawable;
    const currentWithdrawLimit = withdrawTarget === 'JOBFLASH_WALLET' ? actualWithdrawable : maxBankWithdrawable;

    // Tự động khấu trừ phần thu nhập Online gộp và phí dịch vụ nếu đã rút số tiền tương ứng
    const remainingGross = earningsBalance > 0
        ? (earningsBalance >= netEarnings ? totalEarnings : Math.round(earningsBalance / 0.9))
        : 0;
    const remainingOnlineFee = earningsBalance > 0
        ? (earningsBalance >= netEarnings ? (totalCommission || Math.round(totalEarnings * 0.1)) : (remainingGross - earningsBalance))
        : 0;

    return (
        <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
            <LiquidGlassBackdrop />
            <View style={{ flex: 1, position: 'relative' }}>
                <ScrollView contentContainerStyle={{ paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
                    {/* Top Bar */}
                    <View
                        style={{
                            padding: 16,
                            borderBottomWidth: 1,
                            borderColor: colors.border,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            backgroundColor: colors.surface,
                        }}
                    >
                        <TouchableOpacity
                            onPress={() => {
                                if (router.canGoBack()) {
                                    router.back();
                                } else {
                                    router.replace('/(worker)');
                                }
                            }}
                            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <ArrowLeft size={20} color={colors.text} />
                        </TouchableOpacity>
                        <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                            {t('wallet.title')}
                        </Text>
                        <View style={{ width: 24 }} />
                    </View>

                    <View style={{ padding: 16 }}>
                        {/* Thẻ Thu nhập & Rút tiền */}
                        <LinearGradient
                            colors={gradients.worker}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={[
                                {
                                    padding: 22,
                                    borderRadius: 24,
                                },
                                shadows.electricGlow,
                            ]}
                        >
                            <Text style={{ fontSize: 13, color: '#fce7f3', fontWeight: '600' }}>
                                {language === 'vi'
                                    ? `Tổng thu nhập hôm nay (${todayJobsCount} ca)`
                                    : `Today's Earnings (${todayJobsCount} gigs)`}
                            </Text>
                            <Text style={{ fontSize: 32, fontWeight: '800', color: '#ffffff', marginTop: 3 }}>
                                {todayEarnings.toLocaleString('vi-VN')} {t('common.currency')}
                            </Text>

                            {/* Thẻ Số dư Ví JobFlash đồng bộ 100% với Admin & quy tắc tối thiểu 50k */}
                            <View
                                style={{
                                    backgroundColor: 'rgba(255, 255, 255, 0.18)',
                                    borderRadius: 16,
                                    padding: 13,
                                    marginTop: 12,
                                    borderWidth: 1,
                                    borderColor: depositBalance < MIN_WALLET_BALANCE ? 'rgba(252, 165, 165, 0.7)' : 'rgba(255, 255, 255, 0.25)',
                                }}
                            >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Wallet size={15} color="#ffffff" />
                                        <Text style={{ fontSize: 13, color: '#ffffff', fontWeight: '700' }}>
                                            {language === 'vi' ? 'Số dư Ví JobFlash:' : 'JobFlash Wallet Balance:'}
                                        </Text>
                                    </View>
                                    <Text style={{ fontSize: 18, color: '#86efac', fontWeight: '900' }}>
                                        {depositBalance.toLocaleString('vi-VN')} đ
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 11, color: depositBalance < MIN_WALLET_BALANCE ? '#fecaca' : '#e0f2fe', fontWeight: '600', marginTop: 4 }}>
                                    {depositBalance < MIN_WALLET_BALANCE
                                        ? (language === 'vi'
                                            ? 'Cảnh báo: Số dư dưới 50.000 đ — Tạm khóa nhận đơn mới'
                                            : 'Warning: Below 50,000 đ — Cannot accept new jobs')
                                        : (language === 'vi'
                                            ? `Có thể rút tối đa ${walletWithdrawable.toLocaleString('vi-VN')} đ (giữ tối thiểu 50.000 đ để nhận đơn)`
                                            : `Max withdrawable: ${walletWithdrawable.toLocaleString('vi-VN')} đ (50,000 đ min required)`)}
                                </Text>
                            </View>

                            {/* Bảng chi tiết: Phí 10% Online & Phí 10% Tiền mặt khấu trừ & Số tiền thực tế rút về ví */}
                            <View
                                style={{
                                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                                    borderRadius: 16,
                                    padding: 13,
                                    marginTop: 12,
                                    borderWidth: 1,
                                    borderColor: 'rgba(255, 255, 255, 0.22)',
                                    gap: 8,
                                }}
                            >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, paddingRight: 8 }}>
                                        <AlertCircle size={14} color="#fde68a" />
                                        <Text style={{ fontSize: 12.5, color: '#fce7f3', fontWeight: '600' }} numberOfLines={1}>
                                            {language === 'vi' ? 'Phí dịch vụ 10% đơn Online:' : '10% Online job fee:'}
                                        </Text>
                                    </View>
                                    <Text style={{ fontSize: 14, color: '#fde68a', fontWeight: '800' }}>
                                        {remainingOnlineFee > 0 ? `-${remainingOnlineFee.toLocaleString('vi-VN')} đ` : '0 đ'}
                                    </Text>
                                </View>

                                <View style={{ height: 1, backgroundColor: 'rgba(255, 255, 255, 0.22)' }} />

                                {/* Mục mới: Phí dịch vụ 10% tiền mặt cần nộp (khấu trừ) */}
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, paddingRight: 8 }}>
                                        <AlertCircle size={14} color="#fca5a5" />
                                        <Text style={{ fontSize: 12.5, color: '#fee2e2', fontWeight: '600' }} numberOfLines={1}>
                                            {language === 'vi' ? 'Phí dịch vụ 10% tiền mặt (khấu trừ):' : '10% Cash fee (deduction):'}
                                        </Text>
                                    </View>
                                    <Text style={{ fontSize: 14, color: cashCommissionDebt > 0 ? '#fca5a5' : '#ffffff', fontWeight: '800' }}>
                                        {cashCommissionDebt > 0 ? `-${cashCommissionDebt.toLocaleString('vi-VN')} đ` : '0 đ'}
                                    </Text>
                                </View>

                                <View style={{ height: 1, backgroundColor: 'rgba(255, 255, 255, 0.22)' }} />

                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, paddingRight: 8 }}>
                                        <CheckCircle2 size={16} color="#86efac" />
                                        <Text style={{ fontSize: 13, color: '#ffffff', fontWeight: '700' }} numberOfLines={1}>
                                            {language === 'vi' ? 'Thực tế rút về ví:' : 'Actual Net Payout:'}
                                        </Text>
                                    </View>
                                    <Text style={{ fontSize: 18, color: '#86efac', fontWeight: '900' }} numberOfLines={1}>
                                        {actualWithdrawable.toLocaleString('vi-VN')} đ
                                    </Text>
                                </View>
                            </View>

                            {/* Thông báo cơ chế tự động quyết toán qua ngày mới */}
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    backgroundColor: 'rgba(255,255,255,0.18)',
                                    paddingHorizontal: 10,
                                    paddingVertical: 7,
                                    borderRadius: 12,
                                    marginTop: 10,
                                    gap: 6,
                                }}
                            >
                                <Zap size={14} color="#fde047" />
                                <Text style={{ fontSize: 11, color: '#ffffff', fontWeight: '600', flex: 1, lineHeight: 15 }}>
                                    {language === 'vi'
                                        ? 'Quyết toán tự động qua ngày: Nếu quên rút trong ngày, vào 00:00 hệ thống tự động trừ phí và rút thẳng về ví/ngân hàng cho bạn.'
                                        : 'Daily Auto-Settlement: If you forget to withdraw, balance is auto-settled to your account at 00:00.'}
                                </Text>
                            </View>

                            {/* Nút RÚT TIỀN VỀ VÍ / TÀI KHOẢN NỔI BẬT */}
                            <TouchableOpacity
                                activeOpacity={0.88}
                                onPress={() => {
                                    if (actualWithdrawable <= 0 && walletWithdrawable <= 0) {
                                        Alert.alert(
                                            t('common.notice'),
                                            language === 'vi'
                                                ? (depositBalance > 0
                                                    ? `Ví JobFlash hiện có ${depositBalance.toLocaleString('vi-VN')} đ. Bạn cần giữ lại tối thiểu 50.000 đ để nhận đơn nên chưa thể rút thêm.`
                                                    : 'Hiện tại bạn chưa có số dư khả dụng để rút tiền.')
                                                : 'You currently have no withdrawable balance above the 50,000 đ minimum.'
                                        );
                                        return;
                                    }
                                    if (actualWithdrawable > 0) {
                                        setWithdrawTarget('JOBFLASH_WALLET');
                                        setWithdrawAmount(actualWithdrawable.toString());
                                    } else {
                                        setWithdrawTarget('BANK');
                                        setWithdrawAmount(walletWithdrawable.toString());
                                    }
                                    setShowWithdrawModal(true);
                                }}
                                style={[{
                                    marginTop: 14,
                                    paddingVertical: 13,
                                    borderRadius: 16,
                                    backgroundColor: '#ffffff',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                }, shadows.card]}
                            >
                                <ArrowDownToLine size={20} color={colors.secondary} strokeWidth={2.5} />
                                <Text style={{ color: colors.secondary, fontSize: 15, fontWeight: '800' }}>
                                    {language === 'vi' ? 'Rút tiền về ví' : 'Withdraw to Wallet'}
                                </Text>
                            </TouchableOpacity>

                            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    onPress={() => router.push('/(shared)/payment-methods')}
                                    style={{
                                        flex: 1,
                                        paddingVertical: 11,
                                        borderRadius: 9999,
                                        backgroundColor: 'rgba(255,255,255,0.22)',
                                        borderWidth: 1,
                                        borderColor: 'rgba(255,255,255,0.4)',
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '700' }}>
                                        {language === 'vi' ? 'Ví & TK liên kết' : 'Linked Accounts'}
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    onPress={() => router.push('/(shared)/history')}
                                    style={{
                                        flex: 1,
                                        paddingVertical: 11,
                                        borderRadius: 9999,
                                        backgroundColor: 'rgba(255,255,255,0.22)',
                                        borderWidth: 1,
                                        borderColor: 'rgba(255,255,255,0.4)',
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '700' }}>
                                        {language === 'vi' ? 'Lịch sử ca làm' : 'Gig History'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </LinearGradient>
                    </View>

                    {/* Lịch sử giao dịch & Thu 10% */}
                    <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: 10 }}>
                            {language === 'vi' ? 'Lịch sử ca làm việc & Phí hoa hồng' : 'Job History & Service Fees'}
                        </Text>

                        {/* Bộ lọc loại giao dịch */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 8 }}>
                            {([
                                { key: 'ALL', vi: 'Tất cả', en: 'All' },
                                { key: 'UNPAID', vi: 'Chưa nộp phí', en: 'Unpaid Fee' },
                                { key: 'ONLINE', vi: 'Đơn Online', en: 'Online' },
                                { key: 'PAID', vi: 'Đã tất toán', en: 'Settled' },
                            ] as const).map((f) => {
                                const active = txFilter === f.key;
                                return (
                                    <TouchableOpacity
                                        key={f.key}
                                        onPress={() => {
                                            setTxFilter(f.key);
                                            setVisibleCount(10);
                                        }}
                                        style={{
                                            paddingHorizontal: 12,
                                            paddingVertical: 6,
                                            borderRadius: 9999,
                                            backgroundColor: active ? colors.primary : colors.surface,
                                            borderWidth: 1,
                                            borderColor: active ? colors.primary : colors.border,
                                        }}
                                    >
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#ffffff' : colors.textSecondary }}>
                                            {language === 'vi' ? f.vi : f.en}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>

                        {/* Bộ lọc thời gian */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
                            {([
                                { key: 'ALL', vi: 'Mọi lúc', en: 'All time' },
                                { key: 'TODAY', vi: 'Hôm nay', en: 'Today' },
                                { key: '7D', vi: '7 ngày', en: '7 days' },
                                { key: '30D', vi: '30 ngày', en: '30 days' },
                            ] as const).map((tf) => {
                                const active = timeFilter === tf.key;
                                return (
                                    <TouchableOpacity
                                        key={tf.key}
                                        onPress={() => {
                                            setTimeFilter(tf.key);
                                            setVisibleCount(10);
                                        }}
                                        style={{
                                            paddingHorizontal: 12,
                                            paddingVertical: 5,
                                            borderRadius: 9999,
                                            backgroundColor: active ? colors.secondary : colors.surfaceContainer,
                                            borderWidth: 1,
                                            borderColor: active ? colors.secondary : colors.border,
                                        }}
                                    >
                                        <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#ffffff' : colors.textSecondary }}>
                                            {language === 'vi' ? tf.vi : tf.en}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>

                        <View style={{ gap: 10 }}>
                            {filteredTransactions.length === 0 ? (
                                <View
                                    style={{
                                        padding: 24,
                                        borderRadius: 18,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center' }}>
                                        {language === 'vi'
                                            ? 'Không có giao dịch nào phù hợp bộ lọc.'
                                            : 'No matching transactions.'}
                                    </Text>
                                </View>
                            ) : (
                                filteredTransactions.slice(0, visibleCount).map((item, idx) => (
                                <View
                                    key={idx}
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
                                    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, marginRight: 8 }}>
                                        <View
                                            style={{
                                                width: 40,
                                                height: 40,
                                                borderRadius: 20,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                backgroundColor: item.isPlus ? '#dcfce7' : '#fee2e2',
                                            }}
                                        >
                                            {item.isPlus ? (
                                                <ArrowDownLeft size={18} color="#16a34a" />
                                            ) : (
                                                <ArrowUpRight size={18} color="#dc2626" />
                                            )}
                                        </View>
                                        <View style={{ flex: 1, minWidth: 0 }}>
                                            <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{item.title}</Text>
                                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                                {item.time} {item.commission ? `(Phí 10%: ${item.commission})` : ''}
                                            </Text>
                                        </View>
                                    </View>
                                    <Text
                                        style={{
                                            fontSize: 14,
                                            fontWeight: '800',
                                            color: item.isPlus ? '#16a34a' : '#dc2626',
                                            flexShrink: 0,
                                        }}
                                    >
                                        {item.amount}
                                    </Text>
                                </View>
                            )))}
                            {filteredTransactions.length > visibleCount && (
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => setVisibleCount((prev) => prev + 10)}
                                    style={{
                                        paddingVertical: 12,
                                        borderRadius: 14,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.primary,
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>
                                        {language === 'vi' ? 'Xem thêm giao dịch' : 'Load More'}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                </ScrollView>

                {/* Modal Quét VietQR Nộp 10% Hoa Hồng */}
                <Modal visible={showQrModal} transparent animationType="slide">
                    <View style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.65)', justifyContent: 'flex-end' }}>
                        <View
                            style={{
                                backgroundColor: colors.surface,
                                borderTopLeftRadius: 30,
                                borderTopRightRadius: 30,
                                padding: 24,
                                paddingBottom: 40,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                                    {t('wallet.vietQrTitle')}
                                </Text>
                                <TouchableOpacity onPress={() => setShowQrModal(false)} style={{ padding: 4 }}>
                                    <X size={22} color={colors.textSecondary} />
                                </TouchableOpacity>
                            </View>

                            <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 20, lineHeight: 18 }}>
                                {t('wallet.vietQrSubtitle')}
                            </Text>

                            {/* Mã VietQR Giả lập trực quan */}
                            <View style={{ alignItems: 'center', marginVertical: 12 }}>
                                <View
                                    style={{
                                        padding: 16,
                                        borderRadius: 20,
                                        backgroundColor: '#ffffff',
                                        borderWidth: 1.5,
                                        borderColor: colors.border,
                                        alignItems: 'center',
                                        width: 220,
                                        height: 220,
                                        justifyContent: 'center',
                                    }}
                                >
                                    <QrCode size={180} color="#0f172a" />
                                </View>
                            </View>

                            {/* Chi tiết chuyển khoản */}
                            <View style={{ backgroundColor: colors.surfaceContainer, borderRadius: 16, padding: 14, gap: 8, marginVertical: 14 }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>{t('wallet.bankName')}:</Text>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>MBBank (Quân Đội)</Text>
                                </View>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>{t('wallet.accountNumber')}:</Text>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>0912345678</Text>
                                </View>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>{t('wallet.accountHolder')}:</Text>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>CONG TY JOBFLASH VIET NAM</Text>
                                </View>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>{t('wallet.amount')}:</Text>
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.secondary }}>
                                        {debtBalance.toLocaleString('vi-VN')} {t('common.currency')}
                                    </Text>
                                </View>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>{t('wallet.transferContent')}:</Text>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>JOBFLASH 0912345678</Text>
                                </View>
                            </View>

                            <TouchableOpacity
                                activeOpacity={0.88}
                                disabled={settling}
                                onPress={handleConfirmPayment}
                                style={[
                                    {
                                        borderRadius: 16,
                                        overflow: 'hidden',
                                        marginTop: 10,
                                    },
                                    shadows.electricGlow,
                                ]}
                            >
                                <LinearGradient
                                    colors={gradients.electric}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={{ paddingVertical: 16, alignItems: 'center', borderRadius: 16 }}
                                >
                                    <Text style={{ color: colors.onPrimary, fontWeight: '700', fontSize: 15 }}>
                                        {t('wallet.iHavePaid')}
                                    </Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                {/* Modal Rút Tiền Về Ví / Tài Khoản */}
                <Modal visible={showWithdrawModal} transparent animationType="slide">
                    <View style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.65)', justifyContent: 'flex-end' }}>
                        <View
                            style={{
                                backgroundColor: colors.surface,
                                borderTopLeftRadius: 30,
                                borderTopRightRadius: 30,
                                padding: 24,
                                paddingBottom: 40,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#eef2ff', alignItems: 'center', justifyContent: 'center' }}>
                                        <ArrowDownToLine size={20} color={colors.primary} />
                                    </View>
                                    <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Rút tiền về ví / tài khoản' : 'Withdraw Earnings'}
                                    </Text>
                                </View>
                                <TouchableOpacity onPress={() => setShowWithdrawModal(false)} style={{ padding: 4 }}>
                                    <X size={22} color={colors.textSecondary} />
                                </TouchableOpacity>
                            </View>

                            {/* Thông tin số dư & tài khoản nhận */}
                            <View style={{ backgroundColor: colors.surfaceContainer, borderRadius: 16, padding: 14, gap: 10, marginBottom: 16 }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                                        {language === 'vi' ? 'Thu nhập Online chờ rút:' : 'Available Online earnings:'}
                                    </Text>
                                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                                        {remainingGross.toLocaleString('vi-VN')} đ
                                    </Text>
                                </View>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                                        {language === 'vi' ? 'Phí dịch vụ 10% đơn Online:' : '10% Online job fee:'}
                                    </Text>
                                    <Text style={{ fontSize: 13, fontWeight: '700', color: remainingOnlineFee > 0 ? '#ef4444' : colors.textSecondary }}>
                                        {remainingOnlineFee > 0 ? `-${remainingOnlineFee.toLocaleString('vi-VN')} đ` : '0 đ'}
                                    </Text>
                                </View>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                                        {language === 'vi' ? 'Phí dịch vụ 10% tiền mặt (khấu trừ):' : '10% Cash fee (deduction):'}
                                    </Text>
                                    <Text style={{ fontSize: 13, fontWeight: '700', color: cashCommissionDebt > 0 ? '#ef4444' : colors.textSecondary }}>
                                        {cashCommissionDebt > 0 ? `-${cashCommissionDebt.toLocaleString('vi-VN')} đ` : '0 đ'}
                                    </Text>
                                </View>
                                <View style={{ height: 1, backgroundColor: colors.border }} />
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                                        {language === 'vi' ? 'Ví JobFlash (giữ tối thiểu 50k):' : 'JobFlash Wallet (50k min):'}
                                    </Text>
                                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                                        {depositBalance.toLocaleString('vi-VN')} đ
                                    </Text>
                                </View>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                        {language === 'vi' ? 'Tối đa có thể rút:' : 'Max withdrawable:'}
                                    </Text>
                                    <Text style={{ fontSize: 18, fontWeight: '900', color: colors.primary }} numberOfLines={1}>
                                        {currentWithdrawLimit.toLocaleString('vi-VN')} đ
                                    </Text>
                                </View>
                                <View style={{ height: 1, backgroundColor: colors.border }} />
                                <View>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>
                                        {language === 'vi' ? 'Nơi nhận tiền:' : 'Destination:'}
                                    </Text>
                                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
                                        <TouchableOpacity
                                            onPress={() => setWithdrawTarget('JOBFLASH_WALLET')}
                                            style={{
                                                flex: 1,
                                                padding: 10,
                                                borderRadius: 12,
                                                backgroundColor: withdrawTarget === 'JOBFLASH_WALLET' ? '#eef2ff' : colors.surface,
                                                borderWidth: 1.5,
                                                borderColor: withdrawTarget === 'JOBFLASH_WALLET' ? colors.primary : colors.border,
                                            }}
                                        >
                                            <Text style={{ fontSize: 13, fontWeight: '700', color: withdrawTarget === 'JOBFLASH_WALLET' ? colors.primary : colors.text }}>
                                                {language === 'vi' ? 'Ví JobFlash' : 'JobFlash Wallet'}
                                            </Text>
                                            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                                                {language === 'vi' ? 'Cộng thẳng vào Ví' : 'Instant credit'}
                                            </Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            onPress={() => setWithdrawTarget('BANK')}
                                            style={{
                                                flex: 1,
                                                padding: 10,
                                                borderRadius: 12,
                                                backgroundColor: withdrawTarget === 'BANK' ? '#eef2ff' : colors.surface,
                                                borderWidth: 1.5,
                                                borderColor: withdrawTarget === 'BANK' ? colors.primary : colors.border,
                                            }}
                                        >
                                            <Text style={{ fontSize: 13, fontWeight: '700', color: withdrawTarget === 'BANK' ? colors.primary : colors.text }}>
                                                {language === 'vi' ? 'TK Ngân hàng' : 'Bank Account'}
                                            </Text>
                                            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }} numberOfLines={1}>
                                                {bankInfo.split(' - ')[0] || (language === 'vi' ? 'Liên kết' : 'Linked')}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                    {withdrawTarget === 'BANK' && (
                                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                                            <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1, paddingRight: 8 }} numberOfLines={1}>
                                                {bankInfo}
                                            </Text>
                                            <TouchableOpacity onPress={() => { setShowWithdrawModal(false); router.push('/(shared)/payment-methods'); }}>
                                                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                                                    {language === 'vi' ? 'Thay đổi' : 'Change'}
                                                </Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>
                            </View>

                            {/* Nhập số tiền rút */}
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 8 }}>
                                {language === 'vi' ? 'Nhập số tiền muốn rút:' : 'Enter amount to withdraw:'}
                            </Text>
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    backgroundColor: colors.surfaceContainer,
                                    borderWidth: 1.5,
                                    borderColor: colors.border,
                                    borderRadius: 16,
                                    paddingHorizontal: 16,
                                    paddingVertical: 12,
                                    marginBottom: 12,
                                }}
                            >
                                <TextInput
                                    style={{ flex: 1, fontSize: 20, fontWeight: '800', color: colors.text }}
                                    placeholder="0"
                                    placeholderTextColor={colors.textTertiary}
                                    keyboardType="numeric"
                                    value={withdrawAmount ? Number(withdrawAmount).toLocaleString('vi-VN') : ''}
                                    onChangeText={(txt) => {
                                        const raw = txt.replace(/\D/g, '');
                                        setWithdrawAmount(raw);
                                    }}
                                />
                                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.textSecondary }}>đ</Text>
                            </View>

                            {/* Quick chips */}
                            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
                                {[100000, 200000, 500000].map((amt) => (
                                    <TouchableOpacity
                                        key={amt}
                                        onPress={() => setWithdrawAmount(Math.min(amt, currentWithdrawLimit).toString())}
                                        style={{
                                            flex: 1,
                                            paddingVertical: 8,
                                            borderRadius: 10,
                                            backgroundColor: colors.surfaceContainer,
                                            borderWidth: 1,
                                            borderColor: Number(withdrawAmount) === amt ? colors.primary : colors.border,
                                            alignItems: 'center',
                                        }}
                                    >
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: Number(withdrawAmount) === amt ? colors.primary : colors.textSecondary }}>
                                            {(amt / 1000).toLocaleString('vi-VN')}k
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                                <TouchableOpacity
                                    onPress={() => setWithdrawAmount(currentWithdrawLimit.toString())}
                                    style={{
                                        flex: 1,
                                        paddingVertical: 8,
                                        borderRadius: 10,
                                        backgroundColor: colors.surfaceContainer,
                                        borderWidth: 1,
                                        borderColor: Number(withdrawAmount) === currentWithdrawLimit && currentWithdrawLimit > 0 ? colors.primary : colors.border,
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: Number(withdrawAmount) === currentWithdrawLimit && currentWithdrawLimit > 0 ? colors.primary : colors.textSecondary }}>
                                        {language === 'vi' ? 'Tất cả' : 'All'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* Thực nhận sau khi khấu trừ nợ phí (nếu có) */}
                            {debtBalance > 0 && (
                                <View style={{ backgroundColor: colors.surfaceContainer, borderRadius: 12, padding: 10, marginBottom: 14, borderWidth: 1, borderColor: 'rgba(245, 158, 11, 0.45)' }}>
                                    <Text style={{ fontSize: 12, color: colors.warning, fontWeight: '600' }}>
                                        {language === 'vi'
                                            ? `Khấu trừ nợ phí dịch vụ: -${debtBalance.toLocaleString('vi-VN')} đ`
                                            : `Fee deduction: -${debtBalance.toLocaleString('vi-VN')} đ`}
                                    </Text>
                                    <Text style={{ fontSize: 13, color: colors.text, fontWeight: '800', marginTop: 2 }}>
                                        {language === 'vi'
                                            ? `Thực nhận về ví/TK: ${Math.max(0, (parseInt(withdrawAmount || '0', 10) - debtBalance)).toLocaleString('vi-VN')} đ`
                                            : `Net payout: ${Math.max(0, (parseInt(withdrawAmount || '0', 10) - debtBalance)).toLocaleString('vi-VN')} đ`}
                                    </Text>
                                </View>
                            )}

                            {/* Ghi chú tự động quyết toán */}
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 }}>
                                <Zap size={14} color="#eab308" />
                                <Text style={{ fontSize: 11, color: colors.textSecondary, flex: 1, lineHeight: 15 }}>
                                    {language === 'vi'
                                        ? 'Tiền rút về ví/ngân hàng trong 1-3 phút. Nếu quên rút trong ngày, hệ thống sẽ tự động trừ phí và rút thẳng về ví vào 00:00.'
                                        : 'Transfers arrive in 1-3 mins. Midnight auto-settlement applies at 00:00.'}
                                </Text>
                            </View>

                            {/* Nút xác nhận */}
                            <TouchableOpacity
                                activeOpacity={0.88}
                                disabled={isWithdrawing || !withdrawAmount || parseInt(withdrawAmount, 10) <= 0}
                                onPress={handleConfirmWithdraw}
                                style={[
                                    {
                                        borderRadius: 16,
                                        overflow: 'hidden',
                                        opacity: isWithdrawing || !withdrawAmount || parseInt(withdrawAmount, 10) <= 0 ? 0.6 : 1,
                                    },
                                    shadows.electricGlow,
                                ]}
                            >
                                <LinearGradient
                                    colors={gradients.electric}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={{ paddingVertical: 15, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, borderRadius: 16 }}
                                >
                                    {isWithdrawing ? (
                                        <ActivityIndicator color={colors.onPrimary} size="small" />
                                    ) : (
                                        <>
                                            <ArrowDownToLine size={18} color={colors.onPrimary} />
                                            <Text style={{ color: colors.onPrimary, fontWeight: '700', fontSize: 15 }}>
                                                {language === 'vi' ? 'Xác nhận rút tiền' : 'Confirm Withdrawal'}
                                            </Text>
                                        </>
                                    )}
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                {/* Floating Bottom Bar */}
                <GlassBottomBar />
            </View>
        </SafeAreaView>
    );
}
