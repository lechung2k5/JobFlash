import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Camera, CheckSquare, Square, ImageIcon } from 'lucide-react-native';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { JobFlashAPI } from '../../services/apiClient';
import { useJobTrackingStore } from '../../store/useJobTrackingStore';

const getImagePicker = () => {
    try {
        const pkg = 'expo-image-picker';
        return require(pkg);
    } catch {
        return null;
    }
};

export default function WorkerProofScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{
        jobId?: string;
        assignmentId?: string;
        title?: string;
        category?: string;
        wagePerWorker?: string;
        paymentMethod?: string;
        description?: string;
    }>();

    const storedAssignment = useJobTrackingStore((state) => state.activeWorkerAssignment);
    const isTransport = (params.category || storedAssignment?.category) === 'van-chuyen';
    const rawPaymentMethod = (params.paymentMethod || storedAssignment?.paymentMethod || 'CASH').toUpperCase();
    const isCashPayment =
        rawPaymentMethod === 'CASH' || rawPaymentMethod === 'TIEN_MAT' || rawPaymentMethod === 'DIRECT';

    const { colors, gradients, shadows } = useAppTheme();
    const { t, language } = useI18n();

    const [confirmed, setConfirmed] = useState(true);
    const [cashConfirmed, setCashConfirmed] = useState(false);
    const [proofUrl, setProofUrl] = useState<string>('');
    const [uploading, setUploading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const wage = Number(params.wagePerWorker) || 350000;
    const fee = Math.round(wage * 0.1);
    const netEarnings = wage - fee;

    // Kiểm tra thông tin khuyến mãi khách áp dụng do JobFlash tài trợ
    const desc = params.description || storedAssignment?.description || '';
    const voucherMatch = desc.match(/\[Khuyến mãi\]:\s*([^\(]+)\(-(\d+)đ/);
    const hasVoucher = Boolean(voucherMatch);
    const voucherLabel = voucherMatch ? voucherMatch[1].trim() : '';
    const voucherDiscountAmount = voucherMatch ? parseInt(voucherMatch[2], 10) : 0;
    const customerPayAmount = Math.max(0, wage - voucherDiscountAmount);

    const processPickedAsset = async (asset: any) => {
        setUploading(true);
        try {
            let fileData = '';
            if (asset.base64) {
                fileData = `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;
            } else if (asset.uri) {
                fileData = asset.uri;
            }
            const res = await JobFlashAPI.upload.uploadImage(fileData, 'jobflash/proofs');
            setProofUrl(res?.data?.url || fileData);
        } catch {
            if (asset?.uri) setProofUrl(asset.uri);
        } finally {
            setUploading(false);
        }
    };

    const handlePickPhoto = () => {
        const ImagePicker = getImagePicker();
        if (!ImagePicker) {
            setProofUrl('https://images.unsplash.com/photo-1581578731548-c6464?w=600');
            return;
        }

        Alert.alert(
            language === 'vi' ? 'Ảnh nghiệm thu công việc' : 'Completion Photo',
            language === 'vi' ? 'Chọn nguồn ảnh để tải lên' : 'Choose photo source',
            [
                {
                    text: language === 'vi' ? 'Chụp bằng Camera' : 'Take Photo',
                    onPress: async () => {
                        try {
                            const { status } = await ImagePicker.requestCameraPermissionsAsync();
                            if (status !== 'granted') {
                                Alert.alert(
                                    t('common.error'),
                                    language === 'vi' ? 'Vui lòng cấp quyền Camera để chụp ảnh.' : 'Please grant Camera permission.'
                                );
                                return;
                            }
                            const result = await ImagePicker.launchCameraAsync({
                                mediaTypes: ['images'],
                                quality: 0.65,
                                base64: true,
                            });
                            if (!result.canceled && result.assets?.[0]) {
                                await processPickedAsset(result.assets[0]);
                            }
                        } catch (err: any) {
                            Alert.alert(
                                t('common.error'),
                                err?.message || (language === 'vi' ? 'Không thể mở Camera. Bạn hãy thử chọn từ Thư viện.' : 'Cannot open Camera. Try Photo Library.')
                            );
                        }
                    },
                },
                {
                    text: language === 'vi' ? 'Chọn từ Thư viện' : 'Photo Library',
                    onPress: async () => {
                        try {
                            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                            if (status !== 'granted') {
                                Alert.alert(
                                    t('common.error'),
                                    language === 'vi' ? 'Vui lòng cấp quyền Thư viện ảnh.' : 'Please grant Photo Library permission.'
                                );
                                return;
                            }
                            const result = await ImagePicker.launchImageLibraryAsync({
                                mediaTypes: ['images'],
                                quality: 0.65,
                                base64: true,
                            });
                            if (!result.canceled && result.assets?.[0]) {
                                await processPickedAsset(result.assets[0]);
                            }
                        } catch (err: any) {
                            Alert.alert(
                                t('common.error'),
                                err?.message || (language === 'vi' ? 'Không thể mở Thư viện ảnh.' : 'Cannot open Photo Library.')
                            );
                        }
                    },
                },
                { text: t('common.cancel'), style: 'cancel' },
            ]
        );
    };

    const handleSubmit = async () => {
        if (!proofUrl) {
            Alert.alert(
                t('common.error'),
                language === 'vi' ? 'Vui lòng chụp hoặc tải lên ảnh kết quả công việc.' : 'Please upload a completion photo.'
            );
            return;
        }
        if (!confirmed) {
            Alert.alert(
                t('common.error'),
                isTransport
                    ? (language === 'vi' ? 'Vui lòng xác nhận đã giao hàng thành công tại Điểm B.' : 'Please confirm delivery at Point B.')
                    : (language === 'vi' ? 'Vui lòng xác nhận người thuê đã kiểm tra và đồng ý hoàn thành.' : 'Please confirm client approval.')
            );
            return;
        }

        if (isCashPayment && !cashConfirmed) {
            Alert.alert(
                t('common.error'),
                language === 'vi'
                    ? `Vui lòng xác nhận bạn đã nhận đủ ${customerPayAmount.toLocaleString('vi-VN')}đ tiền mặt từ người thuê.`
                    : 'Please confirm you received the full cash payment from the client.'
            );
            return;
        }

        setSubmitting(true);
        try {
            let result: any = null;
            if (params.assignmentId) {
                result = await JobFlashAPI.jobs.completeAssignment(
                    params.assignmentId,
                    proofUrl,
                    isCashPayment ? cashConfirmed : true
                );
            }
            useJobTrackingStore.getState().setActiveWorkerAssignment(null);

            if (result?.isOnlinePayment) {
                const credited = Number(result.netCredited ?? netEarnings);
                const newBal = Number(result.newBalance ?? credited);
                Alert.alert(
                    t('common.success'),
                    language === 'vi'
                        ? `Hoàn tất! Bạn đã được cộng ${credited.toLocaleString('vi-VN')}đ (sau 10% phí) vào Ví JobFlash.\n\nSố dư hiện tại: ${newBal.toLocaleString('vi-VN')}đ. Bạn có thể rút tiền bất cứ lúc nào.`
                        : `Completed! ${credited.toLocaleString('vi-VN')} VND credited to your JobFlash Wallet.\n\nCurrent balance: ${newBal.toLocaleString('vi-VN')} VND.`,
                    [
                        {
                            text: language === 'vi' ? 'Rút tiền ngay' : 'Withdraw Now',
                            onPress: () => router.replace('/(worker)/wallet'),
                        },
                        {
                            text: language === 'vi' ? 'Tiếp tục' : 'Continue',
                            onPress: () => router.replace('/(worker)?justCompleted=1'),
                        },
                    ]
                );
                return;
            }

            Alert.alert(
                t('common.success'),
                isTransport
                    ? (language === 'vi'
                        ? `Giao hàng hoàn tất! Bạn đã nhận ${customerPayAmount.toLocaleString('vi-VN')}đ tiền mặt từ khách${voucherDiscountAmount > 0 ? ` + ${voucherDiscountAmount.toLocaleString('vi-VN')}đ JobFlash bù vào ví` : ''}. Thù lao nhận đủ ${wage.toLocaleString('vi-VN')}đ và hệ thống ghi nhận 10% phí dịch vụ (${fee.toLocaleString('vi-VN')}đ).`
                        : `Delivery completed! ${customerPayAmount.toLocaleString('vi-VN')} VND cash received, 10% fee (${fee.toLocaleString('vi-VN')} VND) logged.`)
                    : (language === 'vi'
                        ? `Nghiệm thu hoàn tất! Bạn đã nhận ${customerPayAmount.toLocaleString('vi-VN')}đ tiền mặt từ khách${voucherDiscountAmount > 0 ? ` + ${voucherDiscountAmount.toLocaleString('vi-VN')}đ JobFlash bù vào ví` : ''}. Thù lao nhận đủ ${wage.toLocaleString('vi-VN')}đ và trích 10% phí dịch vụ (${fee.toLocaleString('vi-VN')}đ) vào mục công nợ.`
                        : `Job completed! Cash received, 10% platform fee (${fee.toLocaleString('vi-VN')} VND) logged to debt.`),
                [{ text: 'OK', onPress: () => router.replace('/(worker)?justCompleted=1') }]
            );
        } catch (err: any) {
            Alert.alert(
                t('common.error'),
                err?.message || (language === 'vi' ? 'Không thể hoàn tất nghiệm thu, vui lòng thử lại.' : 'Failed to complete.')
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', padding: 24, paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
            >
                <View>
                    <TouchableOpacity
                        onPress={() => {
                            if (router.canGoBack()) {
                                router.back();
                            } else {
                                router.replace('/(worker)');
                            }
                        }}
                        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <ArrowLeft size={20} color={colors.text} />
                    </TouchableOpacity>

                    <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text }}>
                        {t('worker.proofTitle')}
                    </Text>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 4, lineHeight: 18 }}>
                        {t('worker.proofSubtitle')}
                    </Text>

                    {/* Khung chụp ảnh nghiệm thu */}
                    <TouchableOpacity
                        activeOpacity={0.85}
                        disabled={uploading}
                        onPress={handlePickPhoto}
                        style={[
                            {
                                marginTop: 24,
                                padding: proofUrl ? 12 : 28,
                                borderRadius: 24,
                                borderWidth: 2,
                                borderStyle: proofUrl ? 'solid' : 'dashed',
                                borderColor: proofUrl ? '#10b981' : colors.secondary,
                                backgroundColor: colors.surface,
                                alignItems: 'center',
                                justifyContent: 'center',
                                overflow: 'hidden',
                            },
                            shadows.card,
                        ]}
                    >
                        {uploading ? (
                            <View style={{ paddingVertical: 30, alignItems: 'center', gap: 10 }}>
                                <ActivityIndicator size="large" color={colors.secondary} />
                                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary }}>
                                    {language === 'vi' ? 'Đang tải ảnh nghiệm thu lên...' : 'Uploading photo...'}
                                </Text>
                            </View>
                        ) : proofUrl ? (
                            <View style={{ width: '100%', gap: 10, alignItems: 'center' }}>
                                <Image
                                    source={{ uri: proofUrl }}
                                    style={{ width: '100%', height: 200, borderRadius: 16 }}
                                    contentFit="cover"
                                />
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <ImageIcon size={14} color="#16a34a" />
                                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#16a34a' }}>
                                        {language === 'vi' ? '✓ Đã tải ảnh hiện trường (Bấm để đổi ảnh)' : '✓ Photo uploaded (Tap to change)'}
                                    </Text>
                                </View>
                            </View>
                        ) : (
                            <>
                                <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                                    <Camera size={32} color={colors.secondary} />
                                </View>
                                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                                    {language === 'vi' ? 'Chạm để chụp hoặc tải ảnh lên' : 'Tap to take or upload photo'}
                                </Text>
                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4, textAlign: 'center' }}>
                                    {language === 'vi' ? 'Ảnh rõ nét không gian sau khi hoàn thành công việc' : 'Clear photo of the completed workspace'}
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>

                    {/* Checkbox xác nhận */}
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => setConfirmed(!confirmed)}
                        style={[
                            {
                                marginTop: 20,
                                padding: 16,
                                borderRadius: 18,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.border,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 12,
                            },
                            shadows.card,
                        ]}
                    >
                        {confirmed ? (
                            <CheckSquare size={20} color={colors.secondary} />
                        ) : (
                            <Square size={20} color={colors.textSecondary} />
                        )}
                        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, flex: 1, lineHeight: 18 }}>
                            {isTransport
                                ? (language === 'vi'
                                    ? 'Tôi xác nhận đã bàn giao đủ hàng hóa cho người nhận tại Điểm B.'
                                    : 'I confirm all items have been delivered to the recipient at Point B.')
                                : (language === 'vi'
                                    ? 'Người thuê đã kiểm tra và đồng ý hoàn thành tại hiện trường.'
                                    : 'The client has inspected and approved completion on site.')}
                        </Text>
                    </TouchableOpacity>

                    {/* HÓA ĐƠN & CHI TIẾT THÙ LAO DÀNH CHO THỢ */}
                    <View
                        style={[
                            {
                                marginTop: 14,
                                padding: 14,
                                borderRadius: 18,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.border,
                                gap: 8,
                            },
                            shadows.card,
                        ]}
                    >
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>
                            {language === 'vi' ? 'Hóa đơn thù lao ca làm việc' : 'Earnings Invoice'}
                        </Text>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <Text style={{ flex: 1, fontSize: 12, color: colors.textSecondary }}>
                                {language === 'vi' ? 'Giá gốc dịch vụ / Tiền công:' : 'Base Service Wage:'}
                            </Text>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, flexShrink: 0 }}>
                                {wage.toLocaleString('vi-VN')} đ
                            </Text>
                        </View>
                        {hasVoucher && voucherDiscountAmount > 0 && (
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <View style={{ flex: 1, paddingRight: 8 }}>
                                    <Text style={{ fontSize: 12, color: '#10b981', fontWeight: '600' }}>
                                        {language === 'vi' ? 'Khuyến mãi khách (JobFlash tài trợ):' : 'Promo discount (JobFlash funded):'}
                                    </Text>
                                    <Text style={{ fontSize: 10, color: '#059669', fontStyle: 'italic' }}>
                                        {voucherLabel}
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#10b981' }}>
                                    -{voucherDiscountAmount.toLocaleString('vi-VN')} đ
                                </Text>
                            </View>
                        )}
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 6, borderTopWidth: 1, borderColor: colors.border }}>
                            <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                                {language === 'vi' ? 'Khách hàng thanh toán:' : 'Client payment:'}
                            </Text>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, flexShrink: 0 }}>
                                {customerPayAmount.toLocaleString('vi-VN')} đ
                            </Text>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: 'rgba(16, 185, 129, 0.45)', gap: 10 }}>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.success }}>
                                    {language === 'vi' ? 'Thù lao thợ nhận (Giá gốc ban đầu):' : 'Worker Total Earnings:'}
                                </Text>
                                <Text style={{ fontSize: 10.5, color: colors.textSecondary, marginTop: 2 }}>
                                    {language === 'vi' ? '✓ Giữ nguyên 100% không bị trừ theo voucher của khách' : '✓ Untouched by client voucher'}
                                </Text>
                            </View>
                            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.success, flexShrink: 0 }}>
                                {wage.toLocaleString('vi-VN')} đ
                            </Text>
                        </View>
                    </View>

                    {/* Checkbox xác nhận tiền mặt (chỉ hiện với đơn trả Tiền mặt) hoặc thông báo tiền về Ví JobFlash */}
                    {isCashPayment ? (
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => setCashConfirmed(!cashConfirmed)}
                            style={[
                                {
                                    marginTop: 12,
                                    padding: 16,
                                    borderRadius: 18,
                                    backgroundColor: colors.surface,
                                    borderWidth: 1.5,
                                    borderColor: cashConfirmed ? '#10b981' : '#f59e0b',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 12,
                                },
                                shadows.card,
                            ]}
                        >
                            {cashConfirmed ? (
                                <CheckSquare size={22} color="#10b981" />
                            ) : (
                                <Square size={22} color="#d97706" />
                            )}
                            <View style={{ flex: 1, gap: 2 }}>
                                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, lineHeight: 19 }}>
                                    {language === 'vi'
                                        ? `Tôi xác nhận đã nhận đủ ${customerPayAmount.toLocaleString('vi-VN')}đ tiền mặt từ người thuê.`
                                        : `I confirm I have received ${customerPayAmount.toLocaleString('vi-VN')} VND in cash from the client.`}
                                </Text>
                                {hasVoucher && voucherDiscountAmount > 0 && (
                                    <Text style={{ fontSize: 11, color: '#047857', fontWeight: '600' }}>
                                        (Phần {voucherDiscountAmount.toLocaleString('vi-VN')}đ khuyến mãi được hệ thống JobFlash tài trợ bù vào Ví của bạn).
                                    </Text>
                                )}
                            </View>
                        </TouchableOpacity>
                    ) : (
                        <View
                            style={{
                                marginTop: 12,
                                padding: 14,
                                borderRadius: 16,
                                backgroundColor: colors.primaryFixed,
                                borderWidth: 1,
                                borderColor: colors.border,
                            }}
                        >
                            <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.primary, lineHeight: 18 }}>
                                {language === 'vi'
                                    ? `Đơn thanh toán Online: Tiền công thực nhận ${netEarnings.toLocaleString('vi-VN')}đ (tính trên giá gốc ${wage.toLocaleString('vi-VN')}đ, trừ 10% phí) sẽ được cộng vào Ví JobFlash để bạn rút bất cứ lúc nào.`
                                    : `Online Payment: Net earnings of ${netEarnings.toLocaleString('vi-VN')} VND will be credited to your JobFlash Wallet for withdrawal anytime.`}
                            </Text>
                        </View>
                    )}
                </View>

                {/* Nút gửi & hoàn thành */}
                <TouchableOpacity
                    activeOpacity={0.88}
                    disabled={submitting || uploading}
                    onPress={handleSubmit}
                    style={[
                        {
                            width: '100%',
                            borderRadius: 16,
                            overflow: 'hidden',
                            marginBottom: 16,
                        },
                        shadows.electricGlow,
                    ]}
                >
                    <LinearGradient
                        colors={gradients.worker}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{ paddingVertical: 16, alignItems: 'center', borderRadius: 16 }}
                    >
                        {submitting ? (
                            <ActivityIndicator color="#ffffff" />
                        ) : (
                            <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800' }}>
                                {t('worker.confirmCompleteBtn')}
                            </Text>
                        )}
                    </LinearGradient>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}
