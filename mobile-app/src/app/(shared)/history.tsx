import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Modal, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
    ArrowLeft,
    Calendar,
    MapPin,
    CheckCircle2,
    XCircle,
    Clock,
    X,
    User,
    Phone,
    Briefcase,
} from 'lucide-react-native';
import { useAppTheme } from '../../constants/theme';
import { useI18n } from '../../i18n';
import { useAuthStore } from '../../store/useAuthStore';
import { JobFlashAPI } from '../../services/apiClient';
import GlassBottomBar from '../../components/GlassBottomBar';

type RoleTab = 'requester' | 'worker';
type StatusFilter = 'ALL' | 'COMPLETED' | 'ACTIVE';

export default function JobHistoryScreen() {
    const router = useRouter();
    const userRole = useAuthStore((state) => state.userRole);
    const { colors, shadows } = useAppTheme();
    const { language } = useI18n();

    const [roleTab, setRoleTab] = useState<RoleTab>(userRole === 'worker' ? 'worker' : 'requester');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMoreRequester, setHasMoreRequester] = useState(false);
    const [hasMoreWorker, setHasMoreWorker] = useState(false);
    const [requesterJobs, setRequesterJobs] = useState<any[]>([]);
    const [workerAssignments, setWorkerAssignments] = useState<any[]>([]);
    const [selectedItem, setSelectedItem] = useState<any | null>(null);

    const fetchPage = (targetPage: number, append: boolean) => {
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        JobFlashAPI.jobs
            .getHistory(targetPage, 10)
            .then((res) => {
                if (!res) return;
                const reqList = Array.isArray(res.requesterJobs) ? res.requesterJobs : [];
                const wrkList = Array.isArray(res.workerAssignments) ? res.workerAssignments : [];
                setRequesterJobs((prev) => (append ? [...prev, ...reqList] : reqList));
                setWorkerAssignments((prev) => (append ? [...prev, ...wrkList] : wrkList));
                setHasMoreRequester(Boolean(res.hasMoreRequester));
                setHasMoreWorker(Boolean(res.hasMoreWorker));
                setPage(targetPage);
            })
            .catch(() => {})
            .finally(() => {
                setLoading(false);
                setLoadingMore(false);
            });
    };

    useEffect(() => {
        fetchPage(1, false);
    }, []);

    const normalizedList = useMemo(() => {
        if (roleTab === 'requester') {
            return requesterJobs.map((job) => {
                const firstAssign = job.assignments?.[0];
                const worker = firstAssign?.worker;
                const statusGroup: StatusFilter =
                    job.status === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE';
                return {
                    id: job.id,
                    title: job.title,
                    category: job.category,
                    address: job.address,
                    description: job.description || '',
                    amount: Number(job.totalWage || 0),
                    status: job.status,
                    statusGroup,
                    createdAt: job.createdAt,
                    partnerName: worker?.fullName || (language === 'vi' ? 'Chưa có thợ' : 'Unassigned'),
                    partnerPhone: worker?.phone || '',
                    pickupImageUrl: firstAssign?.pickupImageUrl || '',
                    proofImageUrl: firstAssign?.proofImageUrl || '',
                };
            });
        }

        return workerAssignments.map((a) => {
            const job = a.job || {};
            const reqUser = job.requester;
            const statusGroup: StatusFilter =
                a.status === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE';
            return {
                id: a.id,
                title: job.title || 'Công việc',
                category: job.category || 'khac',
                address: job.address || '',
                description: job.description || '',
                amount: Number(job.wagePerWorker || 0),
                status: a.status,
                statusGroup,
                createdAt: a.createdAt,
                partnerName: reqUser?.fullName || (language === 'vi' ? 'Người thuê' : 'Client'),
                partnerPhone: reqUser?.phone || '',
                pickupImageUrl: a.pickupImageUrl || '',
                proofImageUrl: a.proofImageUrl || '',
            };
        });
    }, [roleTab, requesterJobs, workerAssignments, language]);

    const filteredList = useMemo(() => {
        if (statusFilter === 'ALL') return normalizedList;
        return normalizedList.filter((item) => item.statusGroup === statusFilter);
    }, [normalizedList, statusFilter]);

    const stats = useMemo(() => {
        const completed = normalizedList.filter((i) => i.statusGroup === 'COMPLETED');
        const totalAmount = completed.reduce((sum, i) => sum + i.amount, 0);
        return {
            total: normalizedList.length,
            completed: completed.length,
            totalAmount,
        };
    }, [normalizedList]);

    const getStatusBadge = (group: StatusFilter, rawStatus: string) => {
        if (group === 'COMPLETED') {
            return { bg: '#dcfce7', text: '#16a34a', label: language === 'vi' ? 'Hoàn thành' : 'Completed', Icon: CheckCircle2 };
        }
        if (group === 'CANCELLED') {
            return { bg: '#fee2e2', text: '#ef4444', label: language === 'vi' ? 'Đã hủy' : 'Cancelled', Icon: XCircle };
        }
        return {
            bg: '#fef3c7',
            text: '#d97706',
            label: rawStatus === 'FINDING_WORKERS' ? (language === 'vi' ? 'Đang tìm thợ' : 'Finding') : (language === 'vi' ? 'Đang thực hiện' : 'In Progress'),
            Icon: Clock,
        };
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <View style={{ flex: 1 }}>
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
                        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(shared)/profile'))}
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
                    >
                        <ArrowLeft size={20} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                        {language === 'vi' ? 'Lịch sử công việc' : 'Job History'}
                    </Text>
                    <View style={{ width: 40 }} />
                </View>

                <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }} showsVerticalScrollIndicator={false}>
                    {/* Chuyển vai trò xem lịch sử */}
                    <View style={{ flexDirection: 'row', backgroundColor: colors.surfaceContainer, borderRadius: 14, padding: 4, gap: 4 }}>
                        {(['requester', 'worker'] as RoleTab[]).map((r) => {
                            const active = roleTab === r;
                            return (
                                <TouchableOpacity
                                    key={r}
                                    onPress={() => setRoleTab(r)}
                                    style={{
                                        flex: 1,
                                        paddingVertical: 10,
                                        borderRadius: 10,
                                        backgroundColor: active ? colors.surface : 'transparent',
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: active ? colors.primary : colors.textSecondary }}>
                                        {r === 'requester'
                                            ? (language === 'vi' ? 'Đơn đã thuê' : 'Client Orders')
                                            : (language === 'vi' ? 'Ca đã nhận' : 'Worker Gigs')}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* Thẻ thống kê tổng quan */}
                    <View
                        style={[
                            {
                                padding: 16,
                                borderRadius: 20,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.border,
                                flexDirection: 'row',
                                justifyContent: 'space-between',
                            },
                            shadows.card,
                        ]}
                    >
                        <View style={{ alignItems: 'center', flex: 1 }}>
                            <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '600' }}>
                                {language === 'vi' ? 'Tổng đơn' : 'Total'}
                            </Text>
                            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 2 }}>{stats.total}</Text>
                        </View>
                        <View style={{ width: 1, backgroundColor: colors.border }} />
                        <View style={{ alignItems: 'center', flex: 1 }}>
                            <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '600' }}>
                                {language === 'vi' ? 'Hoàn thành' : 'Completed'}
                            </Text>
                            <Text style={{ fontSize: 18, fontWeight: '800', color: '#16a34a', marginTop: 2 }}>{stats.completed}</Text>
                        </View>
                        <View style={{ width: 1, backgroundColor: colors.border }} />
                        <View style={{ alignItems: 'center', flex: 1.4 }}>
                            <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '600' }}>
                                {roleTab === 'worker'
                                    ? (language === 'vi' ? 'Thu nhập' : 'Earnings')
                                    : (language === 'vi' ? 'Tổng chi' : 'Spent')}
                            </Text>
                            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.primary, marginTop: 2 }}>
                                {stats.totalAmount.toLocaleString('vi-VN')}đ
                            </Text>
                        </View>
                    </View>

                    {/* Bộ lọc trạng thái */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                        {([
                            { key: 'ALL', vi: 'Tất cả', en: 'All' },
                            { key: 'COMPLETED', vi: 'Hoàn thành', en: 'Completed' },
                            { key: 'ACTIVE', vi: 'Đang chạy', en: 'Active' },
                        ] as const).map((f) => {
                            const active = statusFilter === f.key;
                            return (
                                <TouchableOpacity
                                    key={f.key}
                                    onPress={() => setStatusFilter(f.key)}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 8,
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

                    {/* Danh sách đơn */}
                    {loading ? (
                        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
                    ) : filteredList.length === 0 ? (
                        <View
                            style={{
                                padding: 36,
                                borderRadius: 20,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.border,
                                alignItems: 'center',
                                gap: 8,
                            }}
                        >
                            <Briefcase size={34} color={colors.textSecondary} />
                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                                {language === 'vi' ? 'Chưa có lịch sử công việc' : 'No job history yet'}
                            </Text>
                        </View>
                    ) : (
                        filteredList.map((item) => {
                            const badge = getStatusBadge(item.statusGroup, item.status);
                            const BadgeIcon = badge.Icon;
                            return (
                                <TouchableOpacity
                                    key={item.id}
                                    activeOpacity={0.85}
                                    onPress={() => setSelectedItem(item)}
                                    style={[
                                        {
                                            padding: 16,
                                            borderRadius: 20,
                                            backgroundColor: colors.surface,
                                            borderWidth: 1,
                                            borderColor: colors.border,
                                            gap: 8,
                                        },
                                        shadows.card,
                                    ]}
                                >
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                        <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '800', color: colors.text, flex: 1 }}>
                                            {item.title}
                                        </Text>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: badge.bg }}>
                                            <BadgeIcon size={12} color={badge.text} />
                                            <Text style={{ fontSize: 11, fontWeight: '700', color: badge.text }}>{badge.label}</Text>
                                        </View>
                                    </View>

                                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
                                        <MapPin size={13} color={colors.textSecondary} style={{ marginTop: 2 }} />
                                        <Text numberOfLines={2} style={{ fontSize: 12, color: colors.textSecondary, flex: 1 }}>
                                            {item.address}
                                        </Text>
                                    </View>

                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6, borderTopWidth: 1, borderColor: colors.border }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                            <Calendar size={12} color={colors.textSecondary} />
                                            <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                                                {new Date(item.createdAt).toLocaleString('vi-VN')}
                                            </Text>
                                        </View>
                                        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.primary }}>
                                            {item.amount.toLocaleString('vi-VN')} đ
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })
                    )}

                    {/* Nút phân trang Tải thêm */}
                    {(roleTab === 'requester' ? hasMoreRequester : hasMoreWorker) && !loading && (
                        <TouchableOpacity
                            activeOpacity={0.85}
                            disabled={loadingMore}
                            onPress={() => fetchPage(page + 1, true)}
                            style={{
                                paddingVertical: 13,
                                borderRadius: 16,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.primary,
                                alignItems: 'center',
                            }}
                        >
                            {loadingMore ? (
                                <ActivityIndicator size="small" color={colors.primary} />
                            ) : (
                                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>
                                    {language === 'vi' ? 'Tải thêm lịch sử' : 'Load More'}
                                </Text>
                            )}
                        </TouchableOpacity>
                    )}
                </ScrollView>

                {/* Modal Chi tiết lịch sử công việc */}
                <Modal visible={!!selectedItem} transparent animationType="slide" onRequestClose={() => setSelectedItem(null)}>
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
                        <View
                            style={{
                                backgroundColor: colors.surface,
                                borderTopLeftRadius: 28,
                                borderTopRightRadius: 28,
                                padding: 20,
                                maxHeight: '82%',
                                overflow: 'hidden',
                                gap: 12,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text, flex: 1 }}>
                                    {selectedItem?.title}
                                </Text>
                                <TouchableOpacity
                                    onPress={() => setSelectedItem(null)}
                                    style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                                >
                                    <X size={18} color={colors.text} />
                                </TouchableOpacity>
                            </View>

                            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator={false}>
                                {selectedItem && (
                                    <View style={{ gap: 12, paddingBottom: 10 }}>
                                        <View style={{ padding: 12, borderRadius: 14, backgroundColor: colors.surfaceContainer, gap: 6 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                <User size={14} color={colors.primary} />
                                                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                                                    {roleTab === 'requester' ? 'Thợ thực hiện:' : 'Người thuê:'} {selectedItem.partnerName}
                                                </Text>
                                            </View>
                                            {!!selectedItem.partnerPhone && (
                                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                    <Phone size={14} color="#16a34a" />
                                                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#16a34a' }}>{selectedItem.partnerPhone}</Text>
                                                </View>
                                            )}
                                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
                                                <MapPin size={14} color={colors.textSecondary} style={{ marginTop: 2 }} />
                                                <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1 }}>{selectedItem.address}</Text>
                                            </View>
                                        </View>

                                        {!!selectedItem.description && (
                                            <View style={{ padding: 12, borderRadius: 14, backgroundColor: colors.surfaceContainer, gap: 4 }}>
                                                <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text, marginBottom: 4 }}>
                                                    {language === 'vi' ? 'Chi tiết công việc' : 'Job Details'}
                                                </Text>
                                                {selectedItem.description
                                                    .split('|')
                                                    .map((s: string) => s.trim())
                                                    .filter(Boolean)
                                                    .map((line: string, idx: number) => (
                                                        <Text key={idx} style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18 }}>
                                                            • {line}
                                                        </Text>
                                                    ))}
                                            </View>
                                        )}

                                        {(selectedItem.pickupImageUrl || selectedItem.proofImageUrl) && (
                                            <View style={{ flexDirection: 'row', gap: 10 }}>
                                                {!!selectedItem.pickupImageUrl && (
                                                    <View style={{ flex: 1, gap: 4 }}>
                                                        <Image
                                                            source={{ uri: selectedItem.pickupImageUrl }}
                                                            style={{ width: '100%', height: 110, borderRadius: 12, backgroundColor: colors.surfaceContainer }}
                                                        />
                                                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary, textAlign: 'center' }}>
                                                            Ảnh nhận hàng (A)
                                                        </Text>
                                                    </View>
                                                )}
                                                {!!selectedItem.proofImageUrl && (
                                                    <View style={{ flex: 1, gap: 4 }}>
                                                        <Image
                                                            source={{ uri: selectedItem.proofImageUrl }}
                                                            style={{ width: '100%', height: 110, borderRadius: 12, backgroundColor: colors.surfaceContainer }}
                                                        />
                                                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#16a34a', textAlign: 'center' }}>
                                                            Ảnh hoàn thành
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                        )}
                                    </View>
                                )}
                            </ScrollView>
                        </View>
                    </View>
                </Modal>

                <GlassBottomBar />
            </View>
        </SafeAreaView>
    );
}
