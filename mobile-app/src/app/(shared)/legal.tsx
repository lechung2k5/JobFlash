import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react-native';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import GlassBottomBar from '../../components/GlassBottomBar';

export default function LegalScreen() {
    const router = useRouter();
    const { colors, shadows } = useAppTheme();
    const { language } = useI18n();
    const [tab, setTab] = useState<'terms' | 'privacy'>('terms');

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <View style={{ flex: 1 }}>
                {/* Header */}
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
                        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(shared)/profile'))}
                        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                    >
                        <ArrowLeft size={20} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                        {language === 'vi' ? 'Điều khoản & Chính sách' : 'Terms & Policies'}
                    </Text>
                    <View style={{ width: 40 }} />
                </View>

                <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }} showsVerticalScrollIndicator={false}>
                    {/* Tab Switcher */}
                    <View style={{ flexDirection: 'row', backgroundColor: colors.surfaceContainer, borderRadius: 14, padding: 4, gap: 4 }}>
                        <TouchableOpacity
                            onPress={() => setTab('terms')}
                            style={{
                                flex: 1,
                                paddingVertical: 10,
                                borderRadius: 10,
                                backgroundColor: tab === 'terms' ? colors.surface : 'transparent',
                                alignItems: 'center',
                                flexDirection: 'row',
                                justifyContent: 'center',
                                gap: 6,
                            }}
                        >
                            <FileText size={14} color={tab === 'terms' ? colors.primary : colors.textSecondary} />
                            <Text style={{ fontSize: 12, fontWeight: '800', color: tab === 'terms' ? colors.primary : colors.textSecondary }}>
                                {language === 'vi' ? 'Điều khoản dịch vụ' : 'Terms of Service'}
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => setTab('privacy')}
                            style={{
                                flex: 1,
                                paddingVertical: 10,
                                borderRadius: 10,
                                backgroundColor: tab === 'privacy' ? colors.surface : 'transparent',
                                alignItems: 'center',
                                flexDirection: 'row',
                                justifyContent: 'center',
                                gap: 6,
                            }}
                        >
                            <ShieldCheck size={14} color={tab === 'privacy' ? colors.primary : colors.textSecondary} />
                            <Text style={{ fontSize: 12, fontWeight: '800', color: tab === 'privacy' ? colors.primary : colors.textSecondary }}>
                                {language === 'vi' ? 'Chính sách bảo mật' : 'Privacy Policy'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    <View
                        style={[
                            {
                                padding: 18,
                                borderRadius: 20,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.border,
                                gap: 12,
                            },
                            shadows.card,
                        ]}
                    >
                        {tab === 'terms' ? (
                            <>
                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                    1. Quy tắc kết nối Người thuê & Đối tác Thợ
                                </Text>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
                                    Mỗi tài khoản Người thuê được phép thực hiện tối đa 1 đơn hoạt động tại một thời điểm để bảo đảm chất lượng điều phối. Khi thợ đã đến điểm hẹn hoặc bắt đầu công việc, đơn hàng không thể hủy ngang từ phía người thuê.
                                </Text>
                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                    2. Quy trình đối soát Giao hàng / Vận chuyển (A → B)
                                </Text>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
                                    Tài xế có trách nhiệm chụp ảnh tình trạng hàng hóa lúc nhận tại Điểm A và ảnh bàn giao tại Điểm B. Ảnh bàn giao tại Điểm B là căn cứ tự động hoàn tất đơn vận chuyển.
                                </Text>
                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                    3. Phí dịch vụ nền tảng 10%
                                </Text>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
                                    JobFlash thu phí kết nối 10% trên mỗi ca hoàn thành của Đối tác Thợ. Hạn mức công nợ tối đa là 200.000đ.
                                </Text>
                            </>
                        ) : (
                            <>
                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                    1. Thu thập & Bảo vệ dữ liệu định danh (eKYC)
                                </Text>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
                                    Thông tin CCCD, giấy phép lái xe và ảnh chân dung của Đối tác Thợ được mã hóa lưu trữ an toàn, chỉ phục vụ mục đích xác minh danh tính và bảo đảm an toàn cho giao dịch giữa hai bên.
                                </Text>
                                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                                    2. Dữ liệu vị trí (GPS)
                                </Text>
                                <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
                                    Vị trí GPS của thợ chỉ được cập nhật khi bật trạng thái Sẵn sàng hoặc trong thời gian di chuyển thực hiện đơn hàng. Khi tắt ứng dụng hoặc chuyển sang Tạm nghỉ, hệ thống ngừng ghi nhận vị trí nhận đơn.
                                </Text>
                            </>
                        )}
                    </View>
                </ScrollView>

                <GlassBottomBar />
            </View>
        </SafeAreaView>
    );
}
