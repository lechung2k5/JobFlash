import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert, Linking, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, Headphones, Phone, ChevronDown, ChevronUp, Send } from 'lucide-react-native';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { JobFlashAPI } from '../../services/apiClient';
import GlassBottomBar from '../../components/GlassBottomBar';

export default function SupportScreen() {
    const router = useRouter();
    const { colors, shadows } = useAppTheme();
    const { t, language } = useI18n();

    const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
    const [subject, setSubject] = useState('');
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [tickets, setTickets] = useState<any[]>([]);

    const loadTickets = () => {
        JobFlashAPI.users
            .getMySupportTickets()
            .then((list) => {
                if (Array.isArray(list)) setTickets(list);
            })
            .catch(() => {});
    };

    useEffect(() => {
        loadTickets();
    }, []);

    const faqs = [
        {
            q: language === 'vi' ? 'Phí nền tảng 10% đối với Thợ được tính như thế nào?' : 'How is the 10% worker service fee calculated?',
            a: language === 'vi'
                ? 'Khi hoàn thành mỗi ca việc, hệ thống trích 10% trên tiền công ca việc vào mục Công nợ hoa hồng trong Ví Thợ. Khi vượt hạn mức 200.000đ, thợ cần quét VietQR tất toán để tiếp tục nhận đơn.'
                : 'Upon completing each gig, 10% of the gig wage is logged to your Worker Wallet debt. Once it exceeds 200,000 VND, settle via VietQR to continue accepting gigs.',
        },
        {
            q: language === 'vi' ? 'Quy trình đối soát 2 chiều cho đơn Vận chuyển (A → B) ra sao?' : 'How does two-way verification work for Delivery?',
            a: language === 'vi'
                ? 'Tại Điểm A, tài xế bắt buộc chụp ảnh hàng hóa lúc nhận để Người thuê kiểm tra. Tại Điểm B, tài xế chụp ảnh bàn giao hàng hóa và đơn hàng sẽ tự động hoàn tất ngay lập tức.'
                : 'At Point A, the driver captures a pickup photo for the client. At Point B, capturing the delivery photo automatically completes the order.',
        },
        {
            q: language === 'vi' ? 'Khi nào Người thuê không thể hủy đơn?' : 'When can a client no longer cancel an order?',
            a: language === 'vi'
                ? 'Khi thợ đã báo đến nơi (ARRIVED) hoặc đang thực hiện công việc (IN_PROGRESS), nút hủy đơn phía người thuê sẽ tự động khóa để bảo vệ quyền lợi cho thợ.'
                : 'Once the worker has arrived or started working, cancellation is locked to protect the worker.',
        },
    ];

    const handleSubmitTicket = async () => {
        if (!subject.trim() || message.trim().length < 10) {
            Alert.alert(
                t('common.error'),
                language === 'vi'
                    ? 'Vui lòng nhập tiêu đề và mô tả chi tiết (ít nhất 10 ký tự).'
                    : 'Please enter a subject and detailed message (min 10 chars).'
            );
            return;
        }
        setSubmitting(true);
        try {
            const res = await JobFlashAPI.users.submitSupportTicket({
                subject: subject.trim(),
                message: message.trim(),
            });
            setSubject('');
            setMessage('');
            loadTickets();
            Alert.alert(t('common.success'), `${res.message}\nMã yêu cầu: ${res.ticketId}`);
        } catch (err: any) {
            Alert.alert(t('common.error'), err?.message || (language === 'vi' ? 'Không thể gửi yêu cầu.' : 'Failed to submit.'));
        } finally {
            setSubmitting(false);
        }
    };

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
                        {language === 'vi' ? 'Hỗ trợ khách hàng' : 'Customer Support'}
                    </Text>
                    <View style={{ width: 40 }} />
                </View>

                <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 16 }} showsVerticalScrollIndicator={false}>
                    {/* Hotline Card */}
                    <View
                        style={[
                            {
                                padding: 16,
                                borderRadius: 20,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.border,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 12,
                            },
                            shadows.card,
                        ]}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#dcfce7', alignItems: 'center', justifyContent: 'center' }}>
                                <Headphones size={22} color="#16a34a" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                    {language === 'vi' ? 'Tổng đài hỗ trợ 24/7' : '24/7 Support Hotline'}
                                </Text>
                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                    1900 6868 • support@jobflash.vn
                                </Text>
                            </View>
                        </View>
                        <TouchableOpacity
                            onPress={() => Linking.openURL('tel:19006868')}
                            style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: '#16a34a', flexDirection: 'row', alignItems: 'center', gap: 5 }}
                        >
                            <Phone size={14} color="#ffffff" />
                            <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: '800' }}>
                                {language === 'vi' ? 'Gọi ngay' : 'Call'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* FAQ */}
                    <View style={{ gap: 8 }}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                            {language === 'vi' ? 'Câu hỏi thường gặp' : 'Frequently Asked Questions'}
                        </Text>
                        {faqs.map((faq, idx) => {
                            const isOpen = openFaqIdx === idx;
                            return (
                                <TouchableOpacity
                                    key={idx}
                                    activeOpacity={0.85}
                                    onPress={() => setOpenFaqIdx(isOpen ? null : idx)}
                                    style={{
                                        padding: 14,
                                        borderRadius: 16,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        gap: 8,
                                    }}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, flex: 1 }}>{faq.q}</Text>
                                        {isOpen ? <ChevronUp size={16} color={colors.primary} /> : <ChevronDown size={16} color={colors.textSecondary} />}
                                    </View>
                                    {isOpen && (
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18 }}>
                                            {faq.a}
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* Submit Ticket */}
                    <View
                        style={[
                            {
                                padding: 16,
                                borderRadius: 20,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.border,
                                gap: 10,
                            },
                            shadows.card,
                        ]}
                    >
                        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                            {language === 'vi' ? 'Gửi yêu cầu hỗ trợ / Báo cáo sự cố' : 'Submit Support Request'}
                        </Text>
                        <TextInput
                            value={subject}
                            onChangeText={setSubject}
                            placeholder={language === 'vi' ? 'Tiêu đề (VD: Cần hỗ trợ đối soát đơn...)' : 'Subject'}
                            placeholderTextColor={colors.placeholder}
                            style={{
                                paddingHorizontal: 14,
                                paddingVertical: 11,
                                borderRadius: 12,
                                backgroundColor: colors.surfaceContainer,
                                color: colors.text,
                                fontSize: 13,
                            }}
                        />
                        <TextInput
                            value={message}
                            onChangeText={setMessage}
                            multiline
                            numberOfLines={4}
                            placeholder={language === 'vi' ? 'Mô tả chi tiết vấn đề bạn đang gặp phải...' : 'Describe your issue...'}
                            placeholderTextColor={colors.placeholder}
                            style={{
                                paddingHorizontal: 14,
                                paddingVertical: 11,
                                borderRadius: 12,
                                backgroundColor: colors.surfaceContainer,
                                color: colors.text,
                                fontSize: 13,
                                height: 100,
                                textAlignVertical: 'top',
                            }}
                        />
                        <TouchableOpacity
                            activeOpacity={0.88}
                            disabled={submitting}
                            onPress={handleSubmitTicket}
                            style={{
                                paddingVertical: 13,
                                borderRadius: 14,
                                backgroundColor: colors.primary,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 8,
                            }}
                        >
                            {submitting ? (
                                <ActivityIndicator color="#ffffff" />
                            ) : (
                                <>
                                    <Send size={15} color="#ffffff" />
                                    <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '800' }}>
                                        {language === 'vi' ? 'Gửi yêu cầu' : 'Submit Ticket'}
                                    </Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>

                    {/* Lịch sử yêu cầu hỗ trợ đã gửi */}
                    {tickets.length > 0 && (
                        <View style={{ gap: 8 }}>
                            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                {language === 'vi' ? 'Yêu cầu đã gửi gần đây' : 'Recent Support Tickets'}
                            </Text>
                            {tickets.map((tk) => (
                                <View
                                    key={tk.id}
                                    style={{
                                        padding: 14,
                                        borderRadius: 16,
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        gap: 4,
                                    }}
                                >
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text, flex: 1 }}>{tk.subject}</Text>
                                        <Text style={{ fontSize: 11, fontWeight: '800', color: tk.status === 'RESOLVED' ? '#16a34a' : colors.primary }}>
                                            {tk.status}
                                        </Text>
                                    </View>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>{tk.message}</Text>
                                </View>
                            ))}
                        </View>
                    )}
                </ScrollView>

                <GlassBottomBar />
            </View>
        </SafeAreaView>
    );
}
