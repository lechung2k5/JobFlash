import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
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
    }>();

    const storedAssignment = useJobTrackingStore((state) => state.activeWorkerAssignment);
    const isTransport = (params.category || storedAssignment?.category) === 'van-chuyen';

    const { colors, gradients, shadows } = useAppTheme();
    const { t, language } = useI18n();

    const [confirmed, setConfirmed] = useState(true);
    const [proofUrl, setProofUrl] = useState<string>('');
    const [uploading, setUploading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const wage = Number(params.wagePerWorker) || 350000;
    const fee = Math.round(wage * 0.1);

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

        setSubmitting(true);
        try {
            if (params.assignmentId) {
                await JobFlashAPI.jobs.completeAssignment(params.assignmentId, proofUrl);
            }
            useJobTrackingStore.getState().setActiveWorkerAssignment(null);
            Alert.alert(
                t('common.success'),
                isTransport
                    ? (language === 'vi'
                        ? `Giao hàng hoàn tất! Đã ghi nhận thu nhập ${wage.toLocaleString('vi-VN')}đ và trích 10% phí dịch vụ (${fee.toLocaleString('vi-VN')}đ).`
                        : `Delivery completed! ${wage.toLocaleString('vi-VN')} VND earned, 10% fee (${fee.toLocaleString('vi-VN')} VND) logged.`)
                    : (language === 'vi'
                        ? `Nghiệm thu hoàn tất! Đã ghi nhận thu nhập ${wage.toLocaleString('vi-VN')}đ và trích 10% phí dịch vụ (${fee.toLocaleString('vi-VN')}đ) vào mục công nợ.`
                        : `Job completed! ${wage.toLocaleString('vi-VN')} VND earned, 10% platform fee (${fee.toLocaleString('vi-VN')} VND) logged to debt.`),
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
            <View style={{ flex: 1, justifyContent: 'space-between', padding: 24 }}>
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
            </View>
        </SafeAreaView>
    );
}
