import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Modal, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowLeft, Wallet, AlertCircle, ArrowUpRight, ArrowDownLeft, QrCode, CheckCircle2, X } from 'lucide-react-native';
import GlassBottomBar from '../../components/GlassBottomBar';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { JobFlashAPI } from '../../services/apiClient';

export default function WorkerWalletScreen() {
    const router = useRouter();
    const { colors, gradients, shadows, isDark } = useAppTheme();
    const { t, language } = useI18n();

    const [debtBalance, setDebtBalance] = useState(0);
    const [debtLimit, setDebtLimit] = useState(200000);
    const [depositBalance, setDepositBalance] = useState(0);
    const [totalEarnings, setTotalEarnings] = useState(0);
    const [completedJobsCount, setCompletedJobsCount] = useState(0);
    const [isDebtLocked, setIsDebtLocked] = useState(false);
    const [showQrModal, setShowQrModal] = useState(false);
    const [settling, setSettling] = useState(false);
    const [visibleCount, setVisibleCount] = useState(10);

    const [transactions, setTransactions] = useState<Array<{
        title: string;
        time: string;
        amount: string;
        isPlus: boolean;
        commission: string;
        status: string;
    }>>([]);

    const loadWallet = () => {
        JobFlashAPI.wallet
            .getMyWallet()
            .then((data) => {
                if (!data) return;
                const debt = Number(data.debtBalance || 0);
                const limit = Number(data.debtLimit || 200000);
                setDebtBalance(debt);
                setDebtLimit(limit);
                setDepositBalance(Number(data.depositBalance || 0));
                setTotalEarnings(Number(data.totalEarnings || 0));
                setCompletedJobsCount(Number(data.completedJobsCount || 0));
                setIsDebtLocked(debt > limit || data.userStatus === 'DEBT_LOCKED');

                if (Array.isArray(data.debtLogs)) {
                    setTransactions(
                        data.debtLogs.map((log: any) => ({
                            title: log.job?.title || (language === 'vi' ? 'Ca làm việc hoàn thành' : 'Completed Gig'),
                            time: new Date(log.createdAt).toLocaleString('vi-VN'),
                            amount: `+${Number(log.jobTotalWage || 0).toLocaleString('vi-VN')} đ`,
                            isPlus: log.status !== 'PAID',
                            commission: `-${Number(log.commissionAmount || 0).toLocaleString('vi-VN')} đ`,
                            status: log.status,
                        }))
                    );
                }
            })
            .catch(() => {});
    };

    useEffect(() => {
        loadWallet();
    }, []);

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

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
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

                    {/* Cảnh báo nợ hoa hồng 10% */}
                    <View style={{ padding: 16 }}>
                        <View
                            style={{
                                padding: 16,
                                borderRadius: 20,
                                backgroundColor: isDebtLocked ? '#fef2f2' : colors.surfaceContainer,
                                borderWidth: 1.5,
                                borderColor: isDebtLocked ? colors.error : colors.border,
                                marginBottom: 16,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                <View style={{ flex: 1, paddingRight: 12 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                        <AlertCircle size={16} color={isDebtLocked ? colors.error : colors.primary} />
                                        <Text style={{ marginLeft: 6, fontSize: 13, fontWeight: '700', color: isDebtLocked ? colors.error : colors.primary }}>
                                            {t('wallet.debtBalanceLabel')}
                                        </Text>
                                    </View>
                                    <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text }}>
                                        {debtBalance.toLocaleString('vi-VN')} {t('common.currency')}
                                    </Text>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>
                                        {t('wallet.debtLimitLabel')}: {debtLimit.toLocaleString('vi-VN')} {t('common.currency')}
                                    </Text>
                                </View>

                                {debtBalance > 0 && (
                                    <TouchableOpacity
                                        activeOpacity={0.88}
                                        onPress={() => setShowQrModal(true)}
                                        style={[
                                            {
                                                paddingHorizontal: 14,
                                                paddingVertical: 10,
                                                borderRadius: 14,
                                                backgroundColor: colors.primary,
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                            },
                                            shadows.card,
                                        ]}
                                    >
                                        <QrCode size={16} color={colors.onPrimary} />
                                        <Text style={{ color: colors.onPrimary, fontSize: 12, fontWeight: '700', marginLeft: 6 }}>
                                            {t('wallet.payNowBtn')}
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            </View>

                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 12, lineHeight: 18 }}>
                                {t('wallet.platformFeeNotice')}
                            </Text>
                        </View>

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
                                    ? `Tổng thu nhập (${completedJobsCount} ca hoàn thành)`
                                    : `Total Earnings (${completedJobsCount} completed)`}
                            </Text>
                            <Text style={{ fontSize: 32, fontWeight: '800', color: '#ffffff', marginTop: 4 }}>
                                {totalEarnings.toLocaleString('vi-VN')} {t('common.currency')}
                            </Text>
                            <Text style={{ fontSize: 12, color: '#fce7f3', fontWeight: '700', marginTop: 4 }}>
                                {language === 'vi'
                                    ? `Số dư ví khả dụng (rút được): ${depositBalance.toLocaleString('vi-VN')} đ`
                                    : `Withdrawable Wallet Balance: ${depositBalance.toLocaleString('vi-VN')} đ`}
                            </Text>

                            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    onPress={() => router.push('/(shared)/payment-methods')}
                                    style={{
                                        flex: 1,
                                        paddingVertical: 12,
                                        borderRadius: 9999,
                                        backgroundColor: '#ffffff',
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ color: colors.secondary, fontSize: 13, fontWeight: '700' }}>
                                        {language === 'vi' ? 'Ví & Tài khoản liên kết' : 'Wallet & Linked Accounts'}
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    activeOpacity={0.88}
                                    onPress={() => router.push('/(shared)/history')}
                                    style={{
                                        flex: 1,
                                        paddingVertical: 12,
                                        borderRadius: 9999,
                                        backgroundColor: 'rgba(255,255,255,0.2)',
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
                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: 12 }}>
                            {language === 'vi' ? 'Lịch sử ca làm việc & Phí hoa hồng' : 'Job History & Service Fees'}
                        </Text>
                        <View style={{ gap: 10 }}>
                            {transactions.length === 0 ? (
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
                                            ? 'Chưa có giao dịch hoa hồng nào. Hoàn thành ca làm để xem chi tiết tại đây.'
                                            : 'No commission transactions yet.'}
                                    </Text>
                                </View>
                            ) : (
                                transactions.slice(0, visibleCount).map((item, idx) => (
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
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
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
                                        <View style={{ flex: 1, flexShrink: 1, paddingRight: 8 }}>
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
                            {transactions.length > visibleCount && (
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

                {/* Floating Bottom Bar */}
                <GlassBottomBar />
            </View>
        </SafeAreaView>
    );
}
