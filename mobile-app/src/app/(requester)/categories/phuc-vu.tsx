import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert,
    Modal,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { WebView } from 'react-native-webview';
import { useLocationStore } from '../../../store/useLocationStore';
import { usePromotionStore, VoucherItem, filterVouchersForCategory } from '../../../store/usePromotionStore';
import {
    ArrowLeft,
    MapPin,
    Navigation,
    Sparkles,
    Clock,
    Users,
    X,
    Search,
    Plus,
    Minus,
    ChevronRight,
    ZoomIn,
    ZoomOut,
    Crosshair,
    Ticket,
    Tag,
    Check,
    Shirt,
    Utensils,
    Zap,
    AlertCircle,
    UserCheck,
} from 'lucide-react-native';
import { GoongService, GoongPlacePrediction, GOONG_MAPTILES_KEY } from '../../../services/goongService';
import { JobFlashAPI } from '../../../services/apiClient';
import { useAppTheme } from '../../../constants/theme';
import { useI18n } from '../../../i18n';
import ServicePaymentMethodCard, { SelectedPaymentMethod } from '../../../components/ServicePaymentMethodCard';
import GlassBottomBar from '../../../components/GlassBottomBar';

const CATE_ICON = require('../../../../assets/icon-cate/phuc-vu.png');

interface Coords {
    lat: number;
    lng: number;
}



export const AVAILABLE_VOUCHERS: VoucherItem[] = [
    {
        code: 'FLASH20K',
        title: 'Giảm 20.000đ đơn đầu',
        description: 'Áp dụng cho mọi yêu cầu từ 100.000đ',
        discountType: 'fixed',
        discountValue: 20000,
        minOrderValue: 100000,
        expiryText: 'HSD: 30/11/2026',
    },
    {
        code: 'PHUCVU30K',
        title: 'Ưu đãi tiệc cưới & sự kiện 30.000đ',
        description: 'Áp dụng cho đơn thuê phục vụ từ 200.000đ',
        discountType: 'fixed',
        discountValue: 30000,
        minOrderValue: 200000,
        expiryText: 'HSD: 25/11/2026',
    },
    {
        code: 'GIAM10',
        title: 'Giảm 10% tổng hóa đơn',
        description: 'Giảm 10% tối đa 50.000đ cho đơn từ 150.000đ',
        discountType: 'percent',
        discountValue: 10,
        maxDiscount: 50000,
        minOrderValue: 150000,
        expiryText: 'HSD: 31/12/2026',
    },
    {
        code: 'VIP50K',
        title: 'Trợ giá tiệc lớn 50.000đ',
        description: 'Áp dụng cho đơn thuê từ 400.000đ',
        discountType: 'fixed',
        discountValue: 50000,
        minOrderValue: 400000,
        expiryText: 'HSD: 31/12/2026',
    },
];

export function calculateVoucherDiscount(voucher: VoucherItem, subtotal: number): number {
    if (subtotal < voucher.minOrderValue) return 0;
    if (voucher.discountType === 'fixed') {
        return Math.min(subtotal, voucher.discountValue);
    }
    const percentAmount = Math.round((subtotal * voucher.discountValue) / 100);
    return voucher.maxDiscount ? Math.min(voucher.maxDiscount, percentAmount) : percentAmount;
}

// 4 Loại hình tiệc (Ngắn gọn)
export const EVENT_TYPES = [
    { id: 'wedding', label: 'Tiệc cưới / Gala' },
    { id: 'restaurant', label: 'Nhà hàng / Quán' },
    { id: 'cafe', label: 'Cafe / Trà sữa' },
    { id: 'home', label: 'Tiệc tại gia' },
];

// Quy mô bàn tiệc & Ràng buộc số lượng nhân sự tối thiểu (Hard Validation theo FormPhucVu.md)
export interface ScaleTier {
    id: string;
    label: string;
    minWorkers: number;
    minTables: number;
    maxTables: number;
    defaultTables: number;
    rangeText: string;
}

export const SCALE_TIERS: ScaleTier[] = [
    { id: 'small', label: '1 - 5 bàn', minWorkers: 1, minTables: 1, maxTables: 5, defaultTables: 4, rangeText: 'từ 1 đến 5 bàn' },
    { id: 'medium', label: '6 - 15 bàn', minWorkers: 2, minTables: 6, maxTables: 15, defaultTables: 10, rangeText: 'từ 6 đến 15 bàn' },
    { id: 'large', label: '16 - 30 bàn', minWorkers: 4, minTables: 16, maxTables: 30, defaultTables: 20, rangeText: 'từ 16 đến 30 bàn' },
    { id: 'huge', label: '31 - 100 bàn', minWorkers: 6, minTables: 31, maxTables: 100, defaultTables: 35, rangeText: 'từ 31 đến 100 bàn' },
];

// Ưu tiên giới tính (Theo FormPhucVu.md)
export const GENDER_PREFERENCES = [
    { id: 'any', label: 'Bất kỳ' },
    { id: 'male', label: 'Nam' },
    { id: 'female', label: 'Nữ' },
];

// 5 Đầu việc phục vụ (Gọn gàng, full width, 1 dòng)
export const SERVICE_TASKS = [
    { id: 'runner', label: 'Bưng bê tiếp thực, chạy bàn lên món' },
    { id: 'waiter', label: 'Tiếp đá, rót bia, phục vụ tại bàn' },
    { id: 'clearing', label: 'Thu dọn chén dĩa & lau dọn bàn tiệc' },
    { id: 'kitchen', label: 'Phụ bếp, sơ chế nguyên liệu & rửa chén' },
    { id: 'setup', label: 'Setup bài trí bàn ghế, chuẩn bị sảnh' },
];

// Yêu cầu trang phục
export const UNIFORM_OPTIONS = [
    { id: 'white_shirt', label: 'Sơ mi trắng, quần đen' },
    { id: 'dark_shirt', label: 'Áo thun tối màu' },
    { id: 'provided', label: 'Quán tự cấp đồng phục' },
];

export default function PhucVuJobScreen() {
    const router = useRouter();
    const allVouchers = usePromotionStore((state) => state.bookingVouchers);
    const availableVouchers = useMemo(
        () => filterVouchersForCategory(allVouchers, 'phuc-vu'),
        [allVouchers]
    );
    const localParams = useLocalSearchParams<{ address?: string; lat?: string; lng?: string }>();
    const savedLocation = useLocationStore((state) => state);
    const setStoreLocation = useLocationStore((state) => state.setLocation);
    const insets = useSafeAreaInsets();
    const { colors, gradients, shadows, isDark } = useAppTheme();
    const { t } = useI18n();

    // 1. Địa điểm làm việc (Chỉ tự động điền khi bật định vị isAutoLocationEnabled hoặc nhận từ params)
    const [address, setAddress] = useState(
        localParams.address || (savedLocation.isAutoLocationEnabled ? savedLocation.address : '')
    );
    const [coords, setCoords] = useState<Coords | null>(
        (localParams.lat && localParams.lng)
            ? { lat: parseFloat(localParams.lat), lng: parseFloat(localParams.lng) }
            : (savedLocation.isAutoLocationEnabled && savedLocation.lat && savedLocation.lng ? { lat: savedLocation.lat, lng: savedLocation.lng } : null)
    );
    const [addressPredictions, setAddressPredictions] = useState<GoongPlacePrediction[]>([]);
    const [isSearchingAddress, setIsSearchingAddress] = useState(false);
    const [isLocatingAddress, setIsLocatingAddress] = useState(false);
    const [venueDetail, setVenueDetail] = useState('');

    // Modal Goong Maps
    const [isMapPickerOpen, setIsMapPickerOpen] = useState(false);
    const [pickerCoords, setPickerCoords] = useState<Coords>({
        lat: parseFloat(localParams.lat || '') || (savedLocation.isAutoLocationEnabled ? savedLocation.lat : 10.7769),
        lng: parseFloat(localParams.lng || '') || (savedLocation.isAutoLocationEnabled ? savedLocation.lng : 106.7009),
    });
    const initialMapCoordsRef = useRef<Coords>({
        lat: parseFloat(localParams.lat || '') || (savedLocation.isAutoLocationEnabled ? savedLocation.lat : 10.7769),
        lng: parseFloat(localParams.lng || '') || (savedLocation.isAutoLocationEnabled ? savedLocation.lng : 106.7009),
    });

    useEffect(() => {
        // Chỉ tự động điền nếu có params cụ thể hoặc khi bật định vị
        const initialAddr = localParams.address || (savedLocation.isAutoLocationEnabled ? savedLocation.address : '');
        const initialLat = parseFloat(localParams.lat || '') || (savedLocation.isAutoLocationEnabled ? savedLocation.lat : 0);
        const initialLng = parseFloat(localParams.lng || '') || (savedLocation.isAutoLocationEnabled ? savedLocation.lng : 0);

        if (initialAddr && !address) {
            setAddress(initialAddr);
        }
        if (initialLat && initialLng && !coords) {
            setCoords({ lat: initialLat, lng: initialLng });
            setPickerCoords({ lat: initialLat, lng: initialLng });
            initialMapCoordsRef.current = { lat: initialLat, lng: initialLng };
        }
    }, [localParams.address, localParams.lat, localParams.lng, savedLocation.isAutoLocationEnabled]);
    const [isMapLoading, setIsMapLoading] = useState(false);
    const [pickerAddress, setPickerAddress] = useState('');
    const [isPickerResolving, setIsPickerResolving] = useState(false);
    const [pickerSearchText, setPickerSearchText] = useState('');
    const [pickerPredictions, setPickerPredictions] = useState<GoongPlacePrediction[]>([]);

    const webViewRef = useRef<any>(null);
    const userLocationCacheRef = useRef<Coords | null>(null);
    const searchTimerRef = useRef<any>(null);
    const modalSearchTimerRef = useRef<any>(null);

    // 2. Loại hình & Quy mô
    const [selectedEvent, setSelectedEvent] = useState('wedding');
    const [selectedScale, setSelectedScale] = useState('medium');
    const [exactTables, setExactTables] = useState('10');

    const currentScaleTier = useMemo(() => {
        return SCALE_TIERS.find((s) => s.id === selectedScale) || SCALE_TIERS[1];
    }, [selectedScale]);

    const parsedExactTables = useMemo(() => {
        return parseInt(exactTables.replace(/\D/g, ''), 10) || 0;
    }, [exactTables]);

    const exactTablesFormatted = useMemo(() => {
        if (!exactTables) return '';
        const num = parseInt(exactTables.replace(/\D/g, ''), 10) || 0;
        return num > 0 ? num.toLocaleString('vi-VN') : '';
    }, [exactTables]);

    const isExactTablesValid = useMemo(() => {
        if (!exactTables.trim()) return false;
        const num = parseInt(exactTables.replace(/\D/g, ''), 10) || 0;
        return num >= currentScaleTier.minTables && num <= currentScaleTier.maxTables;
    }, [exactTables, currentScaleTier]);

    // 3. Danh mục đầu việc (Mặc định không chọn trước)
    const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
    const [customTaskDetail, setCustomTaskDetail] = useState('');

    const toggleTask = (taskId: string) => {
        setSelectedTasks((prev) =>
            prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
        );
    };

    // Giới hạn số lượng nhân sự tối thiểu theo quy mô số bàn (Hard Validation theo FormPhucVu.md)
    const minWorkersRequired = useMemo(() => {
        const found = SCALE_TIERS.find((s) => s.id === selectedScale);
        return found?.minWorkers || 1;
    }, [selectedScale]);

    // 4. Hình thức thuê & Mức thù lao (Mặc định số lượng 2 người cho quy mô 5-15 bàn)
    const [pricingMode, setPricingMode] = useState<'hourly' | 'fixed'>('hourly');
    const [hours, setHours] = useState(1);
    const [workersCount, setWorkersCount] = useState(2);
    const [hourlyWage, setHourlyWage] = useState('50.000');
    const [fixedPrice, setFixedPrice] = useState('200.000');

    // Đổi quy mô bàn tiệc tự động nâng số lượng người lên mức tối thiểu nếu chưa đủ
    const handleSelectScale = (scaleId: string) => {
        setSelectedScale(scaleId);
        const target = SCALE_TIERS.find((s) => s.id === scaleId);
        const minW = target?.minWorkers || 1;
        if (workersCount < minW) {
            setWorkersCount(minW);
        }
        if (target) {
            const num = parseInt(exactTables.replace(/\D/g, ''), 10) || 0;
            if (num < target.minTables || num > target.maxTables) {
                setExactTables(target.defaultTables.toString());
            }
        }
    };

    const handleExactTablesChange = (text: string) => {
        const raw = text.replace(/\D/g, '');
        setExactTables(raw);
    };

    // 5. Tiêu chuẩn nhân sự & Trang phục & Ghi chú (Bổ sung Ưu tiên giới tính theo FormPhucVu.md)
    const [genderPref, setGenderPref] = useState<'any' | 'male' | 'female'>('any');
    const [uniformType, setUniformType] = useState('white_shirt');
    const [specialNotes, setSpecialNotes] = useState('');

    // 6. Voucher
    const [selectedVoucher, setSelectedVoucher] = useState<VoucherItem | null>(null);
    const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
    const [voucherInputCode, setVoucherInputCode] = useState('');

    // 7. Phương thức thanh toán (Theo đặc tả PhuongThucThanhToanTrenFormDichVu.md)
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<SelectedPaymentMethod | null>(null);

    // Pre-cache tọa độ người dùng
    useEffect(() => {
        (async () => {
            try {
                const loc = await GoongService.getCurrentLocation();
                if (loc && loc.latitude && loc.longitude) {
                    userLocationCacheRef.current = { lat: loc.latitude, lng: loc.longitude };
                    if (!coords) {
                        setPickerCoords({ lat: loc.latitude, lng: loc.longitude });
                        initialMapCoordsRef.current = { lat: loc.latitude, lng: loc.longitude };
                    }
                }
            } catch {
                // Tiếp tục
            }
        })();
    }, []);

    // THUẬT TOÁN GỢI Ý MỨC TIỀN HỢP LÝ THEO QUY MÔ VÀ ĐẦU VIỆC (Đảm bảo nhân 3 biến số)
    const suggestedRecommendation = useMemo(() => {
        let baseWagePerHour = 50000;
        if (selectedEvent === 'wedding') baseWagePerHour = 55000;
        else if (selectedEvent === 'restaurant') baseWagePerHour = 48000;
        else if (selectedEvent === 'cafe') baseWagePerHour = 45000;
        else if (selectedEvent === 'home') baseWagePerHour = 50000;

        // Ước tính giờ theo quy mô tiệc
        let recH = 4;
        if (selectedScale === 'small') recH = 3;
        else if (selectedScale === 'medium') recH = 4;
        else if (selectedScale === 'large') recH = 5;
        else if (selectedScale === 'huge') recH = 6;

        const recHourlyWageFormatted = baseWagePerHour.toLocaleString('vi-VN');
        const recHourlyTotal = recH * baseWagePerHour * workersCount;
        const recFixedPerPerson = Math.round((recH * baseWagePerHour) / 10000) * 10000;
        const recFixedTotal = recFixedPerPerson * workersCount;

        return {
            hours: recH,
            hourlyWage: baseWagePerHour,
            hourlyWageFormatted: recHourlyWageFormatted,
            hourlyTotalFormatted: recHourlyTotal.toLocaleString('vi-VN'),
            fixedPrice: recFixedPerPerson,
            fixedPriceFormatted: recFixedPerPerson.toLocaleString('vi-VN'),
            fixedTotalFormatted: recFixedTotal.toLocaleString('vi-VN'),
        };
    }, [selectedEvent, selectedScale, selectedTasks, workersCount]);

    // Các chip giá khoán gợi ý linh hoạt
    const dynamicFixedChips = useMemo(() => {
        const center = suggestedRecommendation.fixedPrice;
        const c1 = Math.max(120000, center - 50000);
        const c2 = center;
        const c3 = center + 50000;
        const c4 = center + 100000;
        return [c1, c2, c3, c4].map((v) => v.toLocaleString('vi-VN'));
    }, [suggestedRecommendation.fixedPrice]);

    // Các chip gợi ý thù lao theo giờ tự động cập nhật
    const dynamicHourlyChips = useMemo(() => {
        const center = suggestedRecommendation.hourlyWage;
        const c1 = Math.max(35000, center - 10000);
        const c2 = center;
        const c3 = center + 10000;
        const c4 = center + 20000;
        return [c1, c2, c3, c4].map((v) => v.toLocaleString('vi-VN'));
    }, [suggestedRecommendation.hourlyWage]);

    const handleApplySuggestedPrice = () => {
        if (pricingMode === 'hourly') {
            setHours(suggestedRecommendation.hours);
            setHourlyWage(suggestedRecommendation.hourlyWageFormatted);
        } else {
            setFixedPrice(suggestedRecommendation.fixedPriceFormatted);
        }
    };

    const handleHourlyWageChange = (text: string) => {
        const raw = text.replace(/\D/g, '');
        const num = parseInt(raw, 10) || 0;
        setHourlyWage(num > 0 ? num.toLocaleString('vi-VN') : '');
    };

    const handleFixedPriceChange = (text: string) => {
        const raw = text.replace(/\D/g, '');
        const num = parseInt(raw, 10) || 0;
        setFixedPrice(num > 0 ? num.toLocaleString('vi-VN') : '');
    };

    // Tìm kiếm địa chỉ với gợi ý Goong
    const handleSearchLocation = (text: string) => {
        setAddress(text);
        if (text.trim().length >= 2) {
            setIsSearchingAddress(true);
            if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
            searchTimerRef.current = setTimeout(async () => {
                const results = await GoongService.searchPlaces(text);
                setAddressPredictions(results);
                setIsSearchingAddress(false);
            }, 450);
        } else {
            setAddressPredictions([]);
            setIsSearchingAddress(false);
        }
    };

    const handleSelectPrediction = async (item: GoongPlacePrediction) => {
        setAddress(item.description);
        setAddressPredictions([]);
        const detail = await GoongService.getPlaceDetail(item.placeId);
        if (detail && detail.latitude && detail.longitude) {
            setCoords({ lat: detail.latitude, lng: detail.longitude });
        }
    };

    // GPS 1 chạm
    const handleUseCurrentLocation = async () => {
        setIsLocatingAddress(true);
        try {
            const loc = await GoongService.getCurrentLocation();
            if (loc) {
                setAddress(loc.address);
                setCoords({ lat: loc.latitude, lng: loc.longitude });
                setAddressPredictions([]);
            }
        } catch {
            Alert.alert(t('common.error'), 'Không thể lấy vị trí hiện tại.');
        } finally {
            setIsLocatingAddress(false);
        }
    };

    // Modal bản đồ Goong
    const handleOpenMapPicker = () => {
        setIsMapPickerOpen(true);
        if (coords) {
            setPickerCoords(coords);
            initialMapCoordsRef.current = coords;
            setPickerAddress(address || 'Đang tải địa chỉ...');
        } else if (userLocationCacheRef.current) {
            setPickerCoords(userLocationCacheRef.current);
            initialMapCoordsRef.current = userLocationCacheRef.current;
        }
        setIsMapLoading(true);
    };

    const resolvePickerAddress = async (lat: number, lng: number) => {
        setIsPickerResolving(true);
        try {
            const addr = await GoongService.reverseGeocode(lat, lng);
            if (addr) setPickerAddress(addr);
        } catch {
            setPickerAddress(`Vị trí đã chọn (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        } finally {
            setIsPickerResolving(false);
        }
    };

    const flyToLocation = (lat: number, lng: number) => {
        setPickerCoords({ lat, lng });
        resolvePickerAddress(lat, lng);
        if (webViewRef.current) {
            webViewRef.current.injectJavaScript(`if (window.moveTo) { window.moveTo(${lat}, ${lng}, 16); } true;`);
        }
    };

    const handleLocateOnMap = async () => {
        try {
            const loc = await GoongService.getCurrentLocation();
            if (loc) flyToLocation(loc.latitude, loc.longitude);
        } catch { }
    };

    const zoomInMap = () => {
        if (webViewRef.current) webViewRef.current.injectJavaScript(`if (window.map) { window.map.zoomIn(); } true;`);
    };

    const zoomOutMap = () => {
        if (webViewRef.current) webViewRef.current.injectJavaScript(`if (window.map) { window.map.zoomOut(); } true;`);
    };

    const handlePickerSearchText = (text: string) => {
        setPickerSearchText(text);
        if (modalSearchTimerRef.current) clearTimeout(modalSearchTimerRef.current);
        if (text.trim().length >= 2) {
            modalSearchTimerRef.current = setTimeout(async () => {
                const results = await GoongService.searchPlaces(text);
                setPickerPredictions(results);
            }, 400);
        } else {
            setPickerPredictions([]);
        }
    };

    const handleConfirmMapPicker = () => {
        setCoords(pickerCoords);
        setAddress(pickerAddress || 'Vị trí đã chọn trên bản đồ');
        setAddressPredictions([]);
        setIsMapPickerOpen(false);
    };

    // Memoize HTML bản đồ Goong
    const goongMapHtml = useMemo(() => {
        const initLat = initialMapCoordsRef.current.lat;
        const initLng = initialMapCoordsRef.current.lng;
        return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
    <link rel="preconnect" href="https://tiles.goong.io" crossorigin />
    <script src="https://cdn.jsdelivr.net/npm/maplibre-gl@2.4.0/dist/maplibre-gl.js"></script>
    <link href="https://cdn.jsdelivr.net/npm/maplibre-gl@2.4.0/dist/maplibre-gl.css" rel="stylesheet" />
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
        body, html { width: 100%; height: 100%; overflow: hidden; background-color: ${isDark ? '#0f172a' : '#f1f5f9'}; }
        #map { position: absolute; top: 0; bottom: 0; left: 0; right: 0; width: 100%; height: 100%; }
        .center-pin { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -100%); z-index: 100; pointer-events: none; display: flex; flex-direction: column; align-items: center; }
        .pin-shadow { width: 14px; height: 6px; background: rgba(0,0,0,0.28); border-radius: 50%; margin-top: -3px; }
    </style>
</head>
<body>
    <div id="map"></div>
    <div class="center-pin" id="pin">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="#0284c7" stroke="#ffffff" stroke-width="1.8">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
            <circle cx="12" cy="9" r="2.8" fill="#ffffff"/>
        </svg>
        <div class="pin-shadow"></div>
    </div>
    <script>
        const styleUrl = '${isDark ? 'https://tiles.goong.io/assets/goong_map_dark.json' : 'https://tiles.goong.io/assets/goong_map_web.json'}?api_key=${GOONG_MAPTILES_KEY}';
        const map = new maplibregl.Map({ container: 'map', style: styleUrl, center: [${initLng}, ${initLat}], zoom: 15, attributionControl: false });
        window.map = map;
        var debounceTimer = null;
        window.moveTo = function(lat, lng, zoom) { if (map) { map.flyTo({ center: [lng, lat], zoom: zoom || 16, essential: true }); } };
        map.on('moveend', function() {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(function() {
                var center = map.getCenter();
                if (window.ReactNativeWebView) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'LOCATION_CHANGED', lat: center.lat, lng: center.lng }));
                }
            }, 600);
        });
        map.on('load', function() { if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MAP_LOADED' })); } });
    </script>
</body>
</html>`;
    }, [isDark]);

    // Tính toán chi phí
    const parsedHourlyWage = parseInt(hourlyWage.replace(/\D/g, ''), 10) || 0;
    const parsedFixedPrice = parseInt(fixedPrice.replace(/\D/g, ''), 10) || 0;

    const baseWage =
        pricingMode === 'hourly'
            ? Math.round(hours * workersCount * parsedHourlyWage)
            : parsedFixedPrice * workersCount;

    const subtotal = baseWage;
    const voucherDiscount = selectedVoucher ? calculateVoucherDiscount(selectedVoucher, subtotal) : 0;
    const grandTotal = Math.max(0, subtotal - voucherDiscount);

    // Kiểm tra xem đã điền đầy đủ các mục cần nhập và chọn hay chưa
    const isFormComplete = useMemo(() => {
        if (!address.trim()) return false;
        if (selectedTasks.length === 0 && !customTaskDetail.trim() && !specialNotes.trim()) return false;
        if (!exactTables.trim() || !isExactTablesValid) return false;
        if (workersCount < minWorkersRequired) return false;
        if (pricingMode === 'hourly' && parsedHourlyWage <= 0) return false;
        if (pricingMode === 'fixed' && parsedFixedPrice <= 0) return false;
        return true;
    }, [address, selectedTasks, customTaskDetail, specialNotes, exactTables, isExactTablesValid, workersCount, minWorkersRequired, pricingMode, parsedHourlyWage, parsedFixedPrice]);

    // Voucher Handlers
    const handleApplyVoucherCode = () => {
        const code = voucherInputCode.trim().toUpperCase();
        if (!code) {
            Alert.alert('Chưa nhập mã', 'Vui lòng nhập mã ưu đãi để áp dụng.');
            return;
        }
        const found = allVouchers.find((v) => v.code.toUpperCase() === code);
        if (!found) {
            Alert.alert('Mã không hợp lệ', `Mã "${code}" không tồn tại hoặc đã hết hạn.`);
            return;
        }
        const target = (found.targetCategory || 'ALL').toUpperCase().trim();
        if (target !== 'ALL' && target.toLowerCase() !== 'phuc-vu') {
            Alert.alert('Không thể áp dụng', 'Mã ưu đãi này chỉ áp dụng cho nhóm ngành khác.');
            return;
        }
        const userUsage = usePromotionStore.getState().getUserVoucherUsage(found.code);
        const maxPerUser = found.maxUsesPerUser || 1;
        if (userUsage >= maxPerUser) {
            Alert.alert(
                'Đã hết lượt sử dụng',
                `Mã "${found.code}" chỉ cho phép sử dụng tối đa ${maxPerUser} lần trên mỗi tài khoản.`
            );
            return;
        }
        if (subtotal > 0 && subtotal < found.minOrderValue) {
            Alert.alert(
                'Chưa đủ điều kiện',
                `Mã ${found.code} yêu cầu giá trị đơn từ ${found.minOrderValue.toLocaleString('vi-VN')} đ.`
            );
            return;
        }
        setSelectedVoucher(found);
        setIsVoucherModalOpen(false);
        setVoucherInputCode('');
        Alert.alert('Áp dụng thành công', `Đã áp dụng mã "${found.code}": ${found.title}`);
    };

    const handleSelectVoucherItem = (voucher: VoucherItem) => {
        const userUsage = usePromotionStore.getState().getUserVoucherUsage(voucher.code);
        const maxPerUser = voucher.maxUsesPerUser || 1;
        if (userUsage >= maxPerUser) {
            Alert.alert(
                'Đã hết lượt sử dụng',
                `Mã "${voucher.code}" chỉ cho phép sử dụng tối đa ${maxPerUser} lần trên mỗi tài khoản.`
            );
            return;
        }
        if (subtotal > 0 && subtotal < voucher.minOrderValue) {
            Alert.alert('Chưa đủ điều kiện', `Mã ${voucher.code} yêu cầu đơn từ ${voucher.minOrderValue.toLocaleString('vi-VN')} đ.`);
            return;
        }
        setSelectedVoucher(voucher);
        setIsVoucherModalOpen(false);
    };

    const handleRemoveVoucher = () => {
        setSelectedVoucher(null);
    };

    // Đăng việc phục vụ hỏa tốc (Tự động gán booking_time & chuyển sang Radar tìm thợ)
    const handleSubmit = async () => {
        if (!address.trim()) {
            Alert.alert(t('common.error'), 'Vui lòng nhập hoặc chọn địa chỉ nhà hàng, sảnh tiệc.');
            return;
        }

        // RÀNG BUỘC SỐ DƯ VÍ JOBFLASH KHI TÌM THỢ
        if (selectedPaymentMethod?.type === 'WALLET' || selectedPaymentMethod?.id === 'WALLET') {
            const isInsufficient = selectedPaymentMethod.isInsufficient ||
                (selectedPaymentMethod.walletBalance !== undefined && selectedPaymentMethod.walletBalance < grandTotal);
            if (isInsufficient) {
                const bal = selectedPaymentMethod.walletBalance ?? 0;
                const deficit = Math.max(0, grandTotal - bal);
                Alert.alert(
                    'Số dư Ví JobFlash không đủ',
                    `Số dư Ví JobFlash hiện tại (${bal.toLocaleString('vi-VN')} đ) không đủ để thanh toán cho đơn dịch vụ này (${grandTotal.toLocaleString('vi-VN')} đ). Còn thiếu ${deficit.toLocaleString('vi-VN')} đ.\n\nVui lòng nạp thêm tiền vào ví hoặc chọn phương thức thanh toán khác trước khi tìm thợ.`,
                    [
                        { text: 'Đổi phương thức', style: 'cancel' },
                        {
                            text: '+ Nạp tiền ngay',
                            onPress: () => router.push('/(shared)/payment-methods'),
                        },
                    ]
                );
                return;
            }
        }
        if (selectedTasks.length === 0 && !customTaskDetail.trim() && !specialNotes.trim()) {
            Alert.alert(t('common.error'), 'Vui lòng chọn ít nhất 1 đầu việc hoặc viết ghi chú mô tả công việc.');
            return;
        }
        if (!exactTables.trim() || !isExactTablesValid) {
            Alert.alert(
                t('common.error'),
                `Vui lòng nhập số lượng bàn cụ thể hợp lệ (${currentScaleTier.rangeText}).`
            );
            return;
        }
        if (workersCount < minWorkersRequired) {
            Alert.alert(t('common.error'), `Quy mô tiệc này yêu cầu tối thiểu ${minWorkersRequired} nhân sự phục vụ.`);
            return;
        }
        if (pricingMode === 'hourly' && parsedHourlyWage <= 0) {
            Alert.alert(t('common.error'), 'Vui lòng nhập mức thù lao/giờ cho nhân sự.');
            return;
        }
        if (pricingMode === 'fixed' && parsedFixedPrice <= 0) {
            Alert.alert(t('common.error'), 'Vui lòng nhập mức thù lao trọn gói theo ca.');
            return;
        }

        const eventObj = EVENT_TYPES.find((e) => e.id === selectedEvent);
        const scaleObj = SCALE_TIERS.find((s) => s.id === selectedScale);
        const uniformObj = UNIFORM_OPTIONS.find((u) => u.id === uniformType);
        const genderLabel = GENDER_PREFERENCES.find((g) => g.id === genderPref)?.label;

        const currentBookingTime = new Date().toISOString();

        const jobPayload = {
            category: 'phuc-vu',
            title: `Thuê nhân sự phục vụ (${eventObj?.label || 'Nhà hàng, tiệc'})`,
            address,
            venueDetail,
            latitude: coords?.lat || 10.7769,
            longitude: coords?.lng || 106.7009,
            eventType: selectedEvent,
            eventLabel: eventObj?.label,
            scaleTier: selectedScale,
            scaleLabel: scaleObj?.label,
            exactTablesCount: parsedExactTables,
            minWorkersRequired,
            genderPref,
            genderPrefLabel: genderLabel,
            selectedTasks,
            selectedTaskLabels: selectedTasks
                .map((id) => SERVICE_TASKS.find((t) => t.id === id)?.label)
                .filter(Boolean),
            customTaskDetail,
            uniformType,
            uniformLabel: uniformObj?.label,
            pricingMode,
            hours: pricingMode === 'hourly' ? hours : undefined,
            workersCount,
            hourlyWage: parsedHourlyWage,
            fixedPrice: parsedFixedPrice,
            specialNotes,
            voucherCode: selectedVoucher?.code,
            discountAmount: voucherDiscount,
            totalAmount: grandTotal,
            paymentMethod: selectedPaymentMethod?.type || 'CASH',
            paymentMethodTitle: selectedPaymentMethod?.title || 'Tiền mặt',
            booking_time: currentBookingTime,
        };

        const fullJobNote = [
            `Sự kiện: ${eventObj?.label || 'Phục vụ'}${scaleObj?.label ? ` (${scaleObj.label})` : ''}`,
            jobPayload.selectedTaskLabels.length > 0 ? `Nhiệm vụ: ${jobPayload.selectedTaskLabels.join(', ')}` : '',
            customTaskDetail.trim() ? `Mô tả thêm: ${customTaskDetail.trim()}` : '',
            uniformObj?.label ? `Trang phục: ${uniformObj.label}` : '',
            pricingMode === 'hourly' ? `Thời lượng: ${hours} giờ` : 'Hình thức: Trọn gói',
            venueDetail.trim() ? `Chi tiết địa điểm: ${venueDetail.trim()}` : '',
            specialNotes.trim() ? `Ghi chú: ${specialNotes.trim()}` : '',
        ].filter(Boolean).join(' | ');

        // Chuyển thẳng giao diện sang màn hình Radar Tìm thợ
        const finalLat = coords?.lat || pickerCoords.lat || savedLocation.lat;
        const finalLng = coords?.lng || pickerCoords.lng || savedLocation.lng;
        const finalAddress = address.trim() || savedLocation.address;
        setStoreLocation(finalAddress, finalLat, finalLng);

        router.push({
            pathname: '/(requester)/radar',
            params: {
                address: finalAddress,
                lat: String(finalLat),
                lng: String(finalLng),
                workersCount: String(workersCount || 1),
                category: 'phuc-vu',
                isScanning: 'true',
                totalPrice: String(subtotal),
                originalPrice: String(subtotal),
                discountAmount: String(voucherDiscount),
                voucherCode: selectedVoucher?.code || '',
                customerPaid: String(grandTotal),
                paymentMethod: selectedPaymentMethod?.type || 'CASH',
                paymentMethodTitle: selectedPaymentMethod?.title || 'Tiền mặt',
                jobNote: fullJobNote,
            },
        });
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
            <View style={{ flex: 1 }}>
                {/* Header Top Bar */}
                <View
                    style={{
                        paddingHorizontal: 16,
                        paddingVertical: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderBottomWidth: 1,
                        borderColor: isDark ? colors.border : '#e2e8f0',
                        backgroundColor: colors.surface,
                    }}
                >
                    <TouchableOpacity
                        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(requester)'))}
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

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Image source={CATE_ICON} style={{ width: 28, height: 28 }} contentFit="contain" />
                        <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                            Thuê Phục Vụ & Chạy Bàn
                        </Text>
                    </View>

                    <View style={{ width: 40 }} />
                </View>

                <ScrollView
                    contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* KHỐI 1: ĐỊA ĐIỂM LÀM VIỆC */}
                    <View
                        style={[
                            {
                                padding: 16,
                                borderRadius: 20,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: isDark ? colors.border : '#e2e8f0',
                                marginBottom: 16,
                            },
                            shadows.card,
                        ]}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                            <MapPin size={16} color={colors.primary} />
                            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                Địa điểm nhà hàng, sự kiện
                            </Text>
                        </View>

                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                paddingHorizontal: 12,
                                paddingVertical: 10,
                                borderRadius: 12,
                                backgroundColor: colors.surfaceContainerLow,
                                borderWidth: 1,
                                borderColor: isDark ? colors.border : '#e2e8f0',
                                marginBottom: 8,
                            }}
                        >
                            <TextInput
                                value={address}
                                onChangeText={handleSearchLocation}
                                placeholder="Nhập địa chỉ sảnh tiệc, nhà hàng, quán cafe..."
                                placeholderTextColor={colors.placeholder}
                                style={{ flex: 1, fontSize: 13, color: colors.text }}
                            />
                            {isSearchingAddress && <ActivityIndicator size="small" color={colors.primary} style={{ marginLeft: 6 }} />}
                            {address.length > 0 && !isSearchingAddress && (
                                <TouchableOpacity onPress={() => { setAddress(''); setCoords(null); setAddressPredictions([]); }}>
                                    <X size={16} color={colors.textSecondary} />
                                </TouchableOpacity>
                            )}
                        </View>

                        {/* Gợi ý địa chỉ */}
                        {addressPredictions.length > 0 && (
                            <View style={{ marginBottom: 10, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
                                {addressPredictions.slice(0, 4).map((item, i) => (
                                    <TouchableOpacity
                                        key={i}
                                        onPress={() => handleSelectPrediction(item)}
                                        style={{
                                            padding: 12,
                                            borderBottomWidth: i < addressPredictions.length - 1 ? 1 : 0,
                                            borderColor: colors.border,
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 8,
                                        }}
                                    >
                                        <MapPin size={14} color={colors.primary} />
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{item.mainText}</Text>
                                            <Text style={{ fontSize: 11, color: colors.textSecondary }} numberOfLines={1}>{item.secondaryText}</Text>
                                        </View>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}

                        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                            <TouchableOpacity
                                onPress={handleUseCurrentLocation}
                                activeOpacity={0.75}
                                style={{
                                    flex: 1,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    paddingVertical: 9,
                                    paddingHorizontal: 8,
                                    borderRadius: 10,
                                    backgroundColor: isDark ? colors.surfaceContainer : '#eff6ff',
                                    borderWidth: 1,
                                    borderColor: isDark ? colors.border : '#e9d5ff',
                                    gap: 6,
                                }}
                            >
                                {isLocatingAddress ? (
                                    <ActivityIndicator size="small" color={colors.primary} />
                                ) : (
                                    <>
                                        <Navigation size={14} color={colors.primary} />
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                                            Vị trí hiện tại
                                        </Text>
                                    </>
                                )}
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={handleOpenMapPicker}
                                activeOpacity={0.75}
                                style={{
                                    flex: 1,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    paddingVertical: 9,
                                    paddingHorizontal: 8,
                                    borderRadius: 10,
                                    backgroundColor: isDark ? colors.surfaceContainer : '#fdf2f8',
                                    borderWidth: 1,
                                    borderColor: isDark ? colors.border : '#fbcfe8',
                                    gap: 6,
                                }}
                            >
                                <MapPin size={14} color={colors.secondary} />
                                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.secondary }}>
                                    Chọn trên bản đồ
                                </Text>
                            </TouchableOpacity>
                        </View>

                        <View style={{ paddingTop: 10, borderTopWidth: 1, borderColor: colors.border }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 4 }}>
                                Tên quán, số sảnh, phòng tiệc (nếu có)
                            </Text>
                            <TextInput
                                value={venueDetail}
                                onChangeText={setVenueDetail}
                                placeholder="Ví dụ: Sảnh Ruby, Lầu 2, Quán Ốc 88..."
                                placeholderTextColor={colors.placeholder}
                                style={{
                                    backgroundColor: colors.surfaceContainerLow,
                                    borderRadius: 10,
                                    paddingHorizontal: 12,
                                    paddingVertical: 8,
                                    fontSize: 12.5,
                                    color: colors.text,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                }}
                            />
                        </View>
                    </View>

                    {/* THÔNG BÁO THỜI GIAN LÀM VIỆC: NGAY BÂY GIỜ */}
                    <View
                        style={[
                            {
                                padding: 14,
                                borderRadius: 16,
                                backgroundColor: isDark ? colors.surfaceContainer : '#eff6ff',
                                borderWidth: 1.5,
                                borderColor: colors.primary,
                                marginBottom: 16,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 12,
                            },
                            shadows.card,
                        ]}
                    >
                        <View
                            style={{
                                width: 38,
                                height: 38,
                                borderRadius: 12,
                                backgroundColor: colors.primary,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Zap size={20} color="#ffffff" fill="#ffffff" />
                        </View>
                        <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={{ fontSize: 14, fontWeight: '900', color: colors.primary }}>
                                    Thời gian làm việc: Ngay bây giờ
                                </Text>
                                <View
                                    style={{
                                        backgroundColor: '#dcfce7',
                                        paddingHorizontal: 6,
                                        paddingVertical: 2,
                                        borderRadius: 6,
                                    }}
                                >
                                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#16a34a' }}>HỎA TỐC</Text>
                                </View>
                            </View>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                Tìm nhân sự phục vụ đến ngay lập tức • Có mặt trong 30 - 60 phút
                            </Text>
                        </View>
                    </View>

                    {/* KHỐI 2: LOẠI HÌNH & QUY MÔ SỰ KIỆN */}
                    <View
                        style={[
                            {
                                padding: 16,
                                borderRadius: 20,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: isDark ? colors.border : '#e2e8f0',
                                marginBottom: 16,
                            },
                            shadows.card,
                        ]}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                            <Utensils size={16} color={colors.primary} />
                            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                Loại hình tiệc & Quy mô
                            </Text>
                        </View>

                        {/* 4 Nhóm loại hình */}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                            {EVENT_TYPES.map((evt) => {
                                const isSelected = selectedEvent === evt.id;
                                return (
                                    <TouchableOpacity
                                        key={evt.id}
                                        onPress={() => setSelectedEvent(evt.id)}
                                        style={{
                                            width: '48.5%',
                                            paddingVertical: 10,
                                            paddingHorizontal: 6,
                                            borderRadius: 12,
                                            borderWidth: 1.5,
                                            borderColor: isSelected ? colors.primary : colors.border,
                                            backgroundColor: isSelected ? colors.primary + '12' : colors.surfaceContainerLow,
                                            alignItems: 'center',
                                        }}
                                    >
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: isSelected ? colors.primary : colors.text }}>
                                            {evt.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Quy mô số lượng bàn */}
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                                Quy mô số bàn tiệc / khách
                            </Text>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                                Tối thiểu {minWorkersRequired} người
                            </Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                            {SCALE_TIERS.map((s) => {
                                const isSelected = selectedScale === s.id;
                                return (
                                    <TouchableOpacity
                                        key={s.id}
                                        onPress={() => handleSelectScale(s.id)}
                                        style={{
                                            flex: 1,
                                            paddingVertical: 9,
                                            paddingHorizontal: 2,
                                            borderRadius: 10,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            borderWidth: 1.5,
                                            borderColor: isSelected ? colors.primary : colors.border,
                                            backgroundColor: isSelected ? colors.primary + '15' : colors.surfaceContainerLow,
                                        }}
                                    >
                                        <Text
                                            style={{ fontSize: 11.5, fontWeight: '800', color: isSelected ? colors.primary : colors.text }}
                                            numberOfLines={1}
                                            adjustsFontSizeToFit
                                        >
                                            {s.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Input cụ thể số lượng bàn */}
                        <View style={{ marginBottom: 4 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                                    Số lượng bàn cụ thể ({currentScaleTier.rangeText})
                                </Text>
                                {isExactTablesValid && (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: isDark ? '#064e3b30' : '#dcfce7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                                        <Check size={12} color="#10b981" strokeWidth={3} />
                                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#059669' }}>Hợp lệ</Text>
                                    </View>
                                )}
                            </View>

                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    borderWidth: 1.5,
                                    borderColor: !isExactTablesValid && exactTables.length > 0
                                        ? '#ef4444'
                                        : isExactTablesValid
                                            ? '#10b981'
                                            : colors.border,
                                    borderRadius: 12,
                                    backgroundColor: colors.surfaceContainerLow,
                                    paddingHorizontal: 12,
                                    height: 48,
                                }}
                            >
                                <Utensils size={18} color={isExactTablesValid ? '#10b981' : colors.textSecondary} style={{ marginRight: 8 }} />
                                <TextInput
                                    style={{
                                        flex: 1,
                                        fontSize: 15,
                                        fontWeight: '700',
                                        color: colors.text,
                                        paddingVertical: 0,
                                    }}
                                    keyboardType="numeric"
                                    value={exactTablesFormatted}
                                    onChangeText={handleExactTablesChange}
                                    placeholder={`Ví dụ: ${currentScaleTier.defaultTables}`}
                                    placeholderTextColor={colors.textSecondary}
                                />
                                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginLeft: 8 }}>
                                    bàn
                                </Text>
                            </View>

                            {!isExactTablesValid && exactTables.length > 0 && (
                                <Text style={{ fontSize: 11.5, color: '#ef4444', fontWeight: '600', marginTop: 4 }}>
                                    ⚠️ Số lượng bàn phải nằm trong khoảng {currentScaleTier.rangeText}.
                                </Text>
                            )}
                            {exactTables.length === 0 && (
                                <Text style={{ fontSize: 11.5, color: '#ef4444', fontWeight: '600', marginTop: 4 }}>
                                    ⚠️ Vui lòng nhập số lượng bàn cụ thể ({currentScaleTier.rangeText}).
                                </Text>
                            )}
                        </View>
                    </View>

                    {/* KHỐI 3: DANH MỤC ĐẦU VIỆC PHỤC VỤ */}
                    <View
                        style={[
                            {
                                padding: 16,
                                borderRadius: 20,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: isDark ? colors.border : '#e2e8f0',
                                marginBottom: 16,
                            },
                            shadows.card,
                        ]}
                    >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                Đầu việc cần hỗ trợ ({selectedTasks.length})
                            </Text>
                            <TouchableOpacity
                                onPress={() => {
                                    if (selectedTasks.length === SERVICE_TASKS.length) setSelectedTasks([]);
                                    else setSelectedTasks(SERVICE_TASKS.map((t) => t.id));
                                }}
                            >
                                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                                    {selectedTasks.length === SERVICE_TASKS.length ? 'Bỏ chọn hết' : 'Chọn tất cả'}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        <View style={{ gap: 7, marginTop: 4 }}>
                            {SERVICE_TASKS.map((item) => {
                                const isChecked = selectedTasks.includes(item.id);
                                return (
                                    <TouchableOpacity
                                        key={item.id}
                                        onPress={() => toggleTask(item.id)}
                                        activeOpacity={0.7}
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            paddingVertical: 10,
                                            paddingHorizontal: 12,
                                            borderRadius: 12,
                                            backgroundColor: isChecked ? (isDark ? '#064e3b20' : '#f0fdf4') : colors.surfaceContainerLow,
                                            borderWidth: 1,
                                            borderColor: isChecked ? '#10b981' : colors.border,
                                            gap: 10,
                                        }}
                                    >
                                        <View
                                            style={{
                                                width: 18,
                                                height: 18,
                                                borderRadius: 5,
                                                backgroundColor: isChecked ? '#10b981' : colors.surface,
                                                borderWidth: 1.5,
                                                borderColor: isChecked ? '#10b981' : colors.border,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {isChecked && <Check size={12} color="#ffffff" strokeWidth={3} />}
                                        </View>
                                        <Text
                                            style={{ fontSize: 13, fontWeight: isChecked ? '700' : '600', color: colors.text, flex: 1 }}
                                            numberOfLines={1}
                                        >
                                            {item.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: colors.border }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 5 }}>
                                Mô tả thêm yêu cầu công việc:
                            </Text>
                            <TextInput
                                value={customTaskDetail}
                                onChangeText={setCustomTaskDetail}
                                placeholder="Ví dụ: Cần bưng mâm tiệc cưới 10 món, biết chia phần..."
                                placeholderTextColor={colors.placeholder}
                                style={{
                                    backgroundColor: colors.surfaceContainerLow,
                                    borderRadius: 10,
                                    paddingHorizontal: 12,
                                    paddingVertical: 8,
                                    fontSize: 12,
                                    color: colors.text,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                }}
                            />
                        </View>
                    </View>

                    {/* KHỐI 4: HÌNH THỨC THUÊ & GỢI Ý MỨC TIỀN HỢP LÝ */}
                    <View
                        style={[
                            {
                                padding: 16,
                                borderRadius: 20,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: isDark ? colors.border : '#e2e8f0',
                                marginBottom: 16,
                            },
                            shadows.card,
                        ]}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                            <Tag size={16} color={colors.primary} />
                            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                Thù lao & Tiền công đề xuất
                            </Text>
                        </View>

                        {/* 2 Tab: Theo giờ vs Khoán trọn ca */}
                        <View
                            style={{
                                flexDirection: 'row',
                                backgroundColor: colors.surfaceContainerLow,
                                borderRadius: 12,
                                padding: 4,
                                marginBottom: 12,
                                borderWidth: 1,
                                borderColor: colors.border,
                            }}
                        >
                            <TouchableOpacity
                                onPress={() => setPricingMode('hourly')}
                                style={{
                                    flex: 1,
                                    paddingVertical: 8,
                                    borderRadius: 10,
                                    alignItems: 'center',
                                    backgroundColor: pricingMode === 'hourly' ? colors.surface : 'transparent',
                                    borderWidth: pricingMode === 'hourly' ? 1 : 0,
                                    borderColor: colors.border,
                                }}
                            >
                                <Text style={{ fontSize: 13, fontWeight: '800', color: pricingMode === 'hourly' ? colors.primary : colors.textSecondary }}>
                                    Thuê theo giờ
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => setPricingMode('fixed')}
                                style={{
                                    flex: 1,
                                    paddingVertical: 8,
                                    borderRadius: 10,
                                    alignItems: 'center',
                                    backgroundColor: pricingMode === 'fixed' ? colors.surface : 'transparent',
                                    borderWidth: pricingMode === 'fixed' ? 1 : 0,
                                    borderColor: colors.border,
                                }}
                            >
                                <Text style={{ fontSize: 13, fontWeight: '800', color: pricingMode === 'fixed' ? colors.primary : colors.textSecondary }}>
                                    Thuê trọn gói
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* KHUNG GỢI Ý TIỀN HỢP LÝ */}
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                backgroundColor: isDark ? '#064e3b22' : '#ecfdf5',
                                paddingHorizontal: 12,
                                paddingVertical: 10,
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: '#10b981',
                                marginBottom: 14,
                            }}
                        >
                            <View style={{ flex: 1, marginRight: 8 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                    <Sparkles size={14} color="#059669" />
                                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#059669' }}>
                                        Gợi ý theo quy mô tiệc:
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text, marginTop: 2 }}>
                                    {pricingMode === 'hourly'
                                        ? `Nên thuê ${suggestedRecommendation.hours}h (${suggestedRecommendation.hourlyWageFormatted} đ/h × ${workersCount} người ~${suggestedRecommendation.hourlyTotalFormatted} đ)`
                                        : `Khoán trọn ca ~${suggestedRecommendation.fixedPriceFormatted} đ/người (~${suggestedRecommendation.fixedTotalFormatted} đ)`}
                                </Text>
                            </View>

                            <TouchableOpacity
                                onPress={handleApplySuggestedPrice}
                                style={{ backgroundColor: '#10b981', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
                            >
                                <Text style={{ fontSize: 11, fontWeight: '800', color: '#ffffff' }}>Áp dụng</Text>
                            </TouchableOpacity>
                        </View>

                        {pricingMode === 'hourly' ? (
                            <View style={{ gap: 14 }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <View>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>Thời lượng làm việc</Text>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>Mặc định 1 giờ</Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                        <TouchableOpacity
                                            onPress={() => setHours((prev) => Math.max(1, prev - 1))}
                                            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                                        >
                                            <Minus size={16} color={colors.text} />
                                        </TouchableOpacity>
                                        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.primary, minWidth: 36, textAlign: 'center' }}>
                                            {hours}h
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => setHours((prev) => Math.min(12, prev + 1))}
                                            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                                        >
                                            <Plus size={16} color={colors.text} />
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <View>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>Số lượng nhân sự</Text>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                                            Quy mô {SCALE_TIERS.find((s) => s.id === selectedScale)?.label}: Tối thiểu {minWorkersRequired} người
                                        </Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                        <TouchableOpacity
                                            disabled={workersCount <= minWorkersRequired}
                                            onPress={() => setWorkersCount((prev) => Math.max(minWorkersRequired, prev - 1))}
                                            style={{
                                                width: 36,
                                                height: 36,
                                                borderRadius: 18,
                                                backgroundColor: colors.surfaceContainer,
                                                borderWidth: 1,
                                                borderColor: colors.border,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                opacity: workersCount <= minWorkersRequired ? 0.35 : 1,
                                            }}
                                        >
                                            <Minus size={16} color={colors.text} />
                                        </TouchableOpacity>
                                        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.primary, minWidth: 26, textAlign: 'center' }}>
                                            {workersCount}
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => setWorkersCount((prev) => Math.min(25, prev + 1))}
                                            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                                        >
                                            <Plus size={16} color={colors.text} />
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                <View style={{ paddingTop: 10, borderTopWidth: 1, borderColor: colors.border }}>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                                        Mức thù lao theo giờ (VNĐ / giờ / người)
                                    </Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, backgroundColor: colors.surfaceContainerLow, borderWidth: 1, borderColor: colors.border, marginBottom: 8 }}>
                                        <TextInput
                                            value={hourlyWage}
                                            onChangeText={handleHourlyWageChange}
                                            keyboardType="numeric"
                                            placeholder="50.000"
                                            placeholderTextColor={colors.placeholder}
                                            style={{ flex: 1, fontSize: 16, fontWeight: '800', color: colors.primary }}
                                        />
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary }}>VNĐ / người / h</Text>
                                    </View>

                                    <View style={{ flexDirection: 'row', gap: 6 }}>
                                        {dynamicHourlyChips.map((val) => (
                                            <TouchableOpacity
                                                key={val}
                                                onPress={() => setHourlyWage(val)}
                                                style={{
                                                    flex: 1,
                                                    paddingVertical: 6,
                                                    borderRadius: 8,
                                                    backgroundColor: hourlyWage === val ? colors.primary + '18' : colors.surfaceContainer,
                                                    borderWidth: 1,
                                                    borderColor: hourlyWage === val ? colors.primary : colors.border,
                                                    alignItems: 'center',
                                                }}
                                            >
                                                <Text style={{ fontSize: 11, fontWeight: '700', color: hourlyWage === val ? colors.primary : colors.textSecondary }}>
                                                    {val} đ
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </View>
                            </View>
                        ) : (
                            <View style={{ gap: 10 }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <View>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>Số lượng nhân sự</Text>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                                            Quy mô {SCALE_TIERS.find((s) => s.id === selectedScale)?.label}: Tối thiểu {minWorkersRequired} người
                                        </Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                        <TouchableOpacity
                                            disabled={workersCount <= minWorkersRequired}
                                            onPress={() => setWorkersCount((prev) => Math.max(minWorkersRequired, prev - 1))}
                                            style={{
                                                width: 36,
                                                height: 36,
                                                borderRadius: 18,
                                                backgroundColor: colors.surfaceContainer,
                                                borderWidth: 1,
                                                borderColor: colors.border,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                opacity: workersCount <= minWorkersRequired ? 0.35 : 1,
                                            }}
                                        >
                                            <Minus size={16} color={colors.text} />
                                        </TouchableOpacity>
                                        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.primary, minWidth: 26, textAlign: 'center' }}>
                                            {workersCount}
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => setWorkersCount((prev) => Math.min(25, prev + 1))}
                                            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                                        >
                                            <Plus size={16} color={colors.text} />
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginTop: 4 }}>
                                    Thù lao khoán trọn ca (VNĐ / người):
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.surfaceContainerLow, borderWidth: 1, borderColor: colors.border }}>
                                    <TextInput
                                        value={fixedPrice}
                                        onChangeText={handleFixedPriceChange}
                                        keyboardType="numeric"
                                        placeholder="200.000"
                                        placeholderTextColor={colors.placeholder}
                                        style={{ flex: 1, fontSize: 18, fontWeight: '900', color: colors.primary }}
                                    />
                                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textSecondary }}>VNĐ / người</Text>
                                </View>

                                {/* Các chip giá khoán gợi ý linh hoạt */}
                                <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                                    {dynamicFixedChips.map((val, idx) => (
                                        <TouchableOpacity
                                            key={`${val}-${idx}`}
                                            onPress={() => setFixedPrice(val)}
                                            style={{
                                                flex: 1,
                                                paddingVertical: 7,
                                                borderRadius: 8,
                                                backgroundColor: fixedPrice === val ? colors.primary + '18' : colors.surfaceContainer,
                                                borderWidth: 1,
                                                borderColor: fixedPrice === val ? colors.primary : colors.border,
                                                alignItems: 'center',
                                            }}
                                        >
                                            <Text style={{ fontSize: 11, fontWeight: '700', color: fixedPrice === val ? colors.primary : colors.textSecondary }}>
                                                {val} đ
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        )}
                    </View>

                    {/* KHỐI 5: TIÊU CHUẨN NHÂN SỰ & TRANG PHỤC */}
                    <View
                        style={[
                            {
                                padding: 16,
                                borderRadius: 20,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: isDark ? colors.border : '#e2e8f0',
                                marginBottom: 16,
                            },
                            shadows.card,
                        ]}
                    >
                        {/* 1. ƯU TIÊN GIỚI TÍNH (THEO FORMPHUCVU.MD) */}
                        <View style={{ marginBottom: 14 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                                <UserCheck size={16} color={colors.primary} />
                                <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>
                                    Ưu tiên giới tính
                                </Text>
                            </View>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                                {GENDER_PREFERENCES.map((g) => {
                                    const isSelected = genderPref === g.id;
                                    return (
                                        <TouchableOpacity
                                            key={g.id}
                                            onPress={() => setGenderPref(g.id as any)}
                                            style={{
                                                flex: 1,
                                                paddingVertical: 9,
                                                paddingHorizontal: 6,
                                                borderRadius: 10,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                borderWidth: 1.5,
                                                borderColor: isSelected ? colors.primary : colors.border,
                                                backgroundColor: isSelected ? colors.primary + '15' : colors.surfaceContainerLow,
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: 12.5,
                                                    fontWeight: '800',
                                                    color: isSelected ? colors.primary : colors.text,
                                                }}
                                            >
                                                {g.label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>

                        {/* 2. YÊU CẦU TRANG PHỤC */}
                        <View style={{ paddingTop: 12, borderTopWidth: 1, borderColor: colors.border, marginBottom: 12 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                                <Shirt size={16} color={colors.primary} />
                                <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>
                                    Yêu cầu trang phục
                                </Text>
                            </View>

                            <View style={{ flexDirection: 'row', gap: 6 }}>
                                {UNIFORM_OPTIONS.map((u) => {
                                    const isSelected = uniformType === u.id;
                                    return (
                                        <TouchableOpacity
                                            key={u.id}
                                            onPress={() => setUniformType(u.id)}
                                            style={{
                                                flex: 1,
                                                paddingVertical: 9,
                                                paddingHorizontal: 4,
                                                borderRadius: 10,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                borderWidth: 1.5,
                                                borderColor: isSelected ? colors.primary : colors.border,
                                                backgroundColor: isSelected ? colors.primary + '15' : colors.surfaceContainerLow,
                                            }}
                                        >
                                            <Text style={{ fontSize: 11.5, fontWeight: '800', color: isSelected ? colors.primary : colors.text, textAlign: 'center' }}>
                                                {u.label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>

                        {/* 3. GHI CHÚ THÊM CHO NHÂN SỰ (THEO FORMPHUCVU.MD) */}
                        <View style={{ paddingTop: 10, borderTopWidth: 1, borderColor: colors.border }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 5 }}>
                                Ghi chú thêm cho nhân sự:
                            </Text>
                            <TextInput
                                value={specialNotes}
                                onChangeText={setSpecialNotes}
                                placeholder="Ví dụ: Đi cổng bảo vệ hẻm 22, mang theo CCCD để vào sảnh, vào thẳng khu vực bếp..."
                                placeholderTextColor={colors.placeholder}
                                multiline
                                numberOfLines={2}
                                style={{
                                    backgroundColor: colors.surfaceContainerLow,
                                    borderRadius: 10,
                                    padding: 10,
                                    fontSize: 12,
                                    color: colors.text,
                                    minHeight: 55,
                                    textAlignVertical: 'top',
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                }}
                            />
                        </View>
                    </View>

                    {/* KHỐI ƯU ĐÃI VOUCHER */}
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setIsVoucherModalOpen(true)}
                        style={[
                            {
                                padding: 14,
                                borderRadius: 18,
                                backgroundColor: selectedVoucher ? (isDark ? '#064e3b25' : '#ecfdf5') : colors.surface,
                                borderWidth: 1,
                                borderColor: selectedVoucher ? '#10b981' : (isDark ? colors.border : '#e2e8f0'),
                                marginBottom: 16,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                            },
                            shadows.card,
                        ]}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                            <View
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 12,
                                    backgroundColor: selectedVoucher ? '#10b98120' : colors.primary + '15',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Ticket size={20} color={selectedVoucher ? '#10b981' : colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                                        {selectedVoucher ? `Mã: ${selectedVoucher.code}` : 'Mã giảm giá & Khuyến mãi'}
                                    </Text>
                                    {selectedVoucher && (
                                        <View style={{ backgroundColor: '#10b981', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                                            <Text style={{ fontSize: 10, fontWeight: '800', color: '#ffffff' }}>ĐÃ ÁP DỤNG</Text>
                                        </View>
                                    )}
                                </View>
                                <Text style={{ fontSize: 12, color: selectedVoucher ? '#059669' : colors.textSecondary, marginTop: 2 }} numberOfLines={1}>
                                    {selectedVoucher
                                        ? `${selectedVoucher.title} (Giảm ${voucherDiscount.toLocaleString('vi-VN')} đ)`
                                        : 'Chọn mã có sẵn hoặc nhập mã voucher'}
                                </Text>
                            </View>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            {selectedVoucher ? (
                                <TouchableOpacity
                                    onPress={(e) => {
                                        e.stopPropagation();
                                        handleRemoveVoucher();
                                    }}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                    style={{ paddingHorizontal: 6, paddingVertical: 4 }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#ef4444' }}>Bỏ chọn</Text>
                                </TouchableOpacity>
                            ) : (
                                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>
                                    Chọn mã
                                </Text>
                            )}
                            <ChevronRight size={18} color={selectedVoucher ? '#10b981' : colors.textSecondary} />
                        </View>
                    </TouchableOpacity>

                    {/* KHỐI CHỌN PHƯƠNG THỨC THANH TOÁN (THEO ĐẶC TẢ PhuongThucThanhToanTrenFormDichVu.md) */}
                    <ServicePaymentMethodCard
                        totalAmount={grandTotal}
                        categoryKey="phuc-vu"
                        selectedMethod={selectedPaymentMethod}
                        onSelectMethod={setSelectedPaymentMethod}
                    />

                    {/* KHỐI 6: TỔNG TIỀN & ĐĂNG VIỆC */}
                    <View
                        style={[
                            {
                                padding: 16,
                                borderRadius: 20,
                                backgroundColor: colors.surfaceContainerLow,
                                borderWidth: 1,
                                borderColor: isDark ? colors.border : '#eaddfb',
                                marginBottom: 16,
                            },
                            shadows.card,
                        ]}
                    >
                        <View style={{ marginBottom: isFormComplete ? 10 : 0 }}>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: '600' }}>
                                {isFormComplete ? 'Tổng thù lao nhân sự dự kiến' : 'Vui lòng hoàn tất thông tin'}
                            </Text>
                            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 3 }}>
                                <Text style={{ fontSize: isFormComplete ? 24 : 18, fontWeight: '900', color: isFormComplete ? colors.primary : colors.textSecondary }}>
                                    {isFormComplete ? `${grandTotal.toLocaleString('vi-VN')} đ` : 'Chờ điền đủ thông tin'}
                                </Text>
                                {isFormComplete && selectedVoucher && voucherDiscount > 0 && (
                                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.textSecondary, textDecorationLine: 'line-through' }}>
                                        {subtotal.toLocaleString('vi-VN')} đ
                                    </Text>
                                )}
                            </View>
                        </View>

                        {isFormComplete ? (
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 10, borderTopWidth: 1, borderColor: isDark ? colors.border : '#e9d5ff' }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: colors.border, gap: 6 }}>
                                    <Users size={13} color={colors.primary} />
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                                        {pricingMode === 'fixed'
                                            ? `Thuê trọn gói: ${baseWage.toLocaleString('vi-VN')} đ (${workersCount} người)`
                                            : `Công giờ: ${baseWage.toLocaleString('vi-VN')} đ (${hours}h × ${workersCount} người)`}
                                    </Text>
                                </View>

                                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: colors.border, gap: 6 }}>
                                    <Utensils size={13} color={colors.primary} />
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                                        Quy mô: {parsedExactTables > 0 ? parsedExactTables.toLocaleString('vi-VN') : '0'} bàn
                                    </Text>
                                </View>

                                {selectedVoucher && voucherDiscount > 0 && (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? '#064e3b30' : '#dcfce7', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: '#10b981', gap: 6 }}>
                                        <Tag size={13} color="#10b981" />
                                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#059669' }}>
                                            Mã {selectedVoucher.code}: -{voucherDiscount.toLocaleString('vi-VN')} đ
                                        </Text>
                                    </View>
                                )}
                            </View>
                        ) : (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10, borderTopWidth: 1, borderColor: isDark ? colors.border : '#e9d5ff' }}>
                                <AlertCircle size={14} color={colors.textSecondary} />
                                <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1 }}>
                                    Vui lòng nhập địa chỉ, số lượng bàn và chọn đầu việc để tính giá
                                </Text>
                            </View>
                        )}

                        {/* Cảnh báo số dư ví JobFlash không đủ */}
                        {selectedPaymentMethod?.isInsufficient && (
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                    backgroundColor: '#fef2f2',
                                    padding: 10,
                                    borderRadius: 12,
                                    borderWidth: 1,
                                    borderColor: '#fca5a5',
                                    marginTop: 10,
                                }}
                            >
                                <AlertCircle size={15} color="#ef4444" />
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#991b1b', flex: 1 }}>
                                    Số dư Ví JobFlash không đủ để tìm thợ. Vui lòng nạp thêm tiền.
                                </Text>
                            </View>
                        )}

                        <TouchableOpacity
                            activeOpacity={0.88}
                            onPress={handleSubmit}
                            style={{ borderRadius: 14, overflow: 'hidden', marginTop: 14 }}
                        >
                            <LinearGradient
                                colors={gradients.electric}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={{ paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <Text style={{ fontSize: 15, fontWeight: '800', color: '#ffffff' }}>
                                    Tìm người phục vụ ngay
                                </Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </ScrollView>

                <GlassBottomBar />
            </View>

            {/* MODAL BẢN ĐỒ GOONG */}
            <Modal
                visible={isMapPickerOpen}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setIsMapPickerOpen(false)}
                statusBarTranslucent={false}
            >
                <View style={{ flex: 1, backgroundColor: colors.surface, paddingTop: insets.top }}>
                    <View style={{ height: 54, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
                        <TouchableOpacity
                            onPress={() => setIsMapPickerOpen(false)}
                            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <ArrowLeft size={20} color={colors.text} />
                        </TouchableOpacity>
                        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>Chọn địa điểm nhà hàng, sự kiện</Text>
                        <View style={{ width: 40 }} />
                    </View>

                    <View style={{ padding: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderColor: colors.border }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceContainerLow, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: colors.border }}>
                            <Search size={16} color={colors.textSecondary} style={{ marginRight: 8 }} />
                            <TextInput
                                value={pickerSearchText}
                                onChangeText={handlePickerSearchText}
                                placeholder="Gõ tên đường, nhà hàng để nhảy tới..."
                                placeholderTextColor={colors.placeholder}
                                style={{ flex: 1, fontSize: 13, color: colors.text }}
                            />
                            {pickerSearchText.length > 0 && (
                                <TouchableOpacity onPress={() => { setPickerSearchText(''); setPickerPredictions([]); }}>
                                    <X size={16} color={colors.textSecondary} />
                                </TouchableOpacity>
                            )}
                        </View>

                        {pickerPredictions.length > 0 && (
                            <View style={{ marginTop: 6, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
                                {pickerPredictions.slice(0, 3).map((item, i) => (
                                    <TouchableOpacity
                                        key={i}
                                        onPress={async () => {
                                            setPickerSearchText(item.description);
                                            setPickerPredictions([]);
                                            const detail = await GoongService.getPlaceDetail(item.placeId);
                                            if (detail && detail.latitude && detail.longitude) {
                                                flyToLocation(detail.latitude, detail.longitude);
                                            }
                                        }}
                                        style={{ padding: 10, borderBottomWidth: i < 2 ? 1 : 0, borderColor: colors.border }}
                                    >
                                        <Text style={{ fontSize: 12, color: colors.text }}>{item.description}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}

                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 8 }}>
                            {[
                                { name: 'Chợ Bến Thành', lat: 10.7725, lng: 106.6980 },
                                { name: 'Landmark 81', lat: 10.7950, lng: 106.7219 },
                                { name: 'Hồ Con Rùa', lat: 10.7827, lng: 106.6958 },
                                { name: 'Ngã Sáu Dân Chủ', lat: 10.7766, lng: 106.6797 },
                            ].map((lm) => (
                                <TouchableOpacity
                                    key={lm.name}
                                    onPress={() => flyToLocation(lm.lat, lm.lng)}
                                    style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border }}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                        <MapPin size={11} color={colors.primary} />
                                        <Text style={{ fontSize: 11, fontWeight: '600', color: colors.text }}>{lm.name}</Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>

                    <View style={{ flex: 1, position: 'relative', backgroundColor: isDark ? '#0f172a' : '#f8fafc', overflow: 'hidden' }}>
                        <WebView
                            ref={webViewRef}
                            originWhitelist={['*']}
                            source={{ html: goongMapHtml }}
                            style={{ flex: 1, backgroundColor: 'transparent' }}
                            javaScriptEnabled={true}
                            domStorageEnabled={true}
                            scrollEnabled={false}
                            onMessage={(event) => {
                                try {
                                    const data = JSON.parse(event.nativeEvent.data);
                                    if (data.type === 'LOCATION_CHANGED') {
                                        setPickerCoords({ lat: data.lat, lng: data.lng });
                                        resolvePickerAddress(data.lat, data.lng);
                                    } else if (data.type === 'MAP_LOADED') {
                                        setIsMapLoading(false);
                                        const target = coords || userLocationCacheRef.current || pickerCoords;
                                        if (target && webViewRef.current) {
                                            webViewRef.current.injectJavaScript(`if (window.moveTo) { window.moveTo(${target.lat}, ${target.lng}, 16); } true;`);
                                        }
                                    }
                                } catch (e) {
                                    console.warn('WebView parse error:', e);
                                }
                            }}
                        />

                        {isMapLoading && (
                            <View style={{ position: 'absolute', top: 14, left: 14, flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.95)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1, borderColor: colors.border, gap: 6, zIndex: 10 }}>
                                <ActivityIndicator size="small" color={colors.primary} />
                                <Text style={{ fontSize: 10, fontWeight: '700', color: colors.text }}>Đang tải bản đồ...</Text>
                            </View>
                        )}

                        <TouchableOpacity
                            onPress={handleLocateOnMap}
                            style={{ position: 'absolute', bottom: 20, right: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', zIndex: 10, ...shadows.soft }}
                        >
                            <Crosshair size={22} color={colors.primary} />
                        </TouchableOpacity>

                        <View style={{ position: 'absolute', bottom: 76, right: 16, backgroundColor: isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.95)', borderRadius: 12, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', zIndex: 10, ...shadows.soft }}>
                            <TouchableOpacity onPress={zoomInMap} style={{ padding: 10, borderBottomWidth: 1, borderColor: colors.border }}>
                                <ZoomIn size={18} color={colors.text} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={zoomOutMap} style={{ padding: 10 }}>
                                <ZoomOut size={18} color={colors.text} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View style={{ padding: 16, paddingBottom: (insets.bottom > 0 ? insets.bottom : 12) + 8, backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border, ...shadows.floating }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                            <MapPin size={18} color={colors.primary} />
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary }}>Địa chỉ tại vị trí ghim</Text>
                            {isPickerResolving && <ActivityIndicator size="small" color={colors.primary} />}
                        </View>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 12 }} numberOfLines={2}>
                            {pickerAddress || 'Đang xác định địa chỉ...'}
                        </Text>
                        <TouchableOpacity activeOpacity={0.88} onPress={handleConfirmMapPicker} style={{ borderRadius: 14, overflow: 'hidden' }}>
                            <LinearGradient colors={gradients.electric} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ fontSize: 15, fontWeight: '800', color: '#ffffff' }}>Xác nhận vị trí này</Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* MODAL VOUCHER */}
            <Modal
                visible={isVoucherModalOpen}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setIsVoucherModalOpen(false)}
                statusBarTranslucent={false}
            >
                <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
                    <View style={{ height: 54, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
                        <TouchableOpacity
                            onPress={() => setIsVoucherModalOpen(false)}
                            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <ArrowLeft size={20} color={colors.text} />
                        </TouchableOpacity>
                        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>Mã ưu đãi & Khuyến mãi</Text>
                        <View style={{ width: 40 }} />
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: (insets.bottom > 0 ? insets.bottom : 16) + 20 }}>
                        <View style={[{ padding: 14, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: isDark ? colors.border : '#e2e8f0', marginBottom: 20 }, shadows.card]}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 8 }}>Nhập mã ưu đãi của bạn</Text>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.surfaceContainerLow, borderWidth: 1, borderColor: colors.border }}>
                                    <Tag size={16} color={colors.textSecondary} style={{ marginRight: 8 }} />
                                    <TextInput
                                        value={voucherInputCode}
                                        onChangeText={setVoucherInputCode}
                                        placeholder="Ví dụ: FLASH20K, PHUCVU30K..."
                                        placeholderTextColor={colors.placeholder}
                                        autoCapitalize="characters"
                                        style={{ flex: 1, fontSize: 13, fontWeight: '700', color: colors.text }}
                                    />
                                    {voucherInputCode.length > 0 && (
                                        <TouchableOpacity onPress={() => setVoucherInputCode('')}>
                                            <X size={16} color={colors.textSecondary} />
                                        </TouchableOpacity>
                                    )}
                                </View>
                                <TouchableOpacity onPress={handleApplyVoucherCode} style={{ backgroundColor: colors.primary, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#ffffff' }}>Áp dụng</Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        <View style={{ marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>Mã khuyến mãi dành cho bạn</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary }}>{availableVouchers.length} mã khả dụng</Text>
                        </View>

                        <View style={{ gap: 12 }}>
                            {availableVouchers.map((v) => {
                                const isCurrentSelected = selectedVoucher?.code === v.code;
                                const userUsage = usePromotionStore.getState().getUserVoucherUsage(v.code);
                                const maxPerUser = v.maxUsesPerUser || 1;
                                const isLimitReached = userUsage >= maxPerUser;
                                const isEligible = (subtotal === 0 || subtotal >= v.minOrderValue) && !isLimitReached;
                                return (
                                    <View
                                        key={v.code}
                                        style={[{ borderRadius: 16, backgroundColor: isCurrentSelected ? (isDark ? '#064e3b20' : '#f0fdf4') : colors.surface, borderWidth: 1.5, borderColor: isCurrentSelected ? '#10b981' : (isDark ? colors.border : '#e2e8f0'), padding: 14, opacity: isEligible ? 1 : 0.65 }, shadows.card]}
                                    >
                                        <View style={{ flexDirection: 'row', gap: 12 }}>
                                            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: isCurrentSelected ? '#10b98125' : (isDark ? colors.surfaceContainer : '#eff6ff'), alignItems: 'center', justifyContent: 'center' }}>
                                                <Ticket size={22} color={isCurrentSelected ? '#10b981' : colors.primary} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                                    <View style={{ backgroundColor: colors.primary + '18', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                                                        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.primary }}>{v.code}</Text>
                                                    </View>
                                                    {isCurrentSelected && (
                                                        <View style={{ backgroundColor: '#10b981', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                                                            <Text style={{ fontSize: 10, fontWeight: '800', color: '#ffffff' }}>ĐANG CHỌN</Text>
                                                        </View>
                                                    )}
                                                </View>
                                                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 2 }}>{v.title}</Text>
                                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>{v.description}</Text>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
                                                    <Text style={{ flex: 1, flexShrink: 1, fontSize: 11, color: colors.textSecondary }}>{v.expiryText}</Text>
                                                    {isCurrentSelected ? (
                                                        <TouchableOpacity onPress={handleRemoveVoucher} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#fca5a5' }}>
                                                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#dc2626' }}>Bỏ chọn</Text>
                                                        </TouchableOpacity>
                                                    ) : isLimitReached ? (
                                                        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.surfaceContainer }}>
                                                            <Text style={{ fontSize: 10, fontWeight: '600', color: colors.textSecondary }}>Hết lượt/TK</Text>
                                                        </View>
                                                    ) : isEligible ? (
                                                        <TouchableOpacity onPress={() => handleSelectVoucherItem(v)} style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.primary }}>
                                                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#ffffff' }}>Dùng ngay</Text>
                                                        </TouchableOpacity>
                                                    ) : (
                                                        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.surfaceContainer }}>
                                                            <Text style={{ fontSize: 10, fontWeight: '600', color: colors.textSecondary }}>Đơn từ {v.minOrderValue.toLocaleString('vi-VN')} đ</Text>
                                                        </View>
                                                    )}
                                                </View>
                                                {isLimitReached && (
                                                    <Text style={{ fontSize: 11, color: '#ef4444', marginTop: 6, fontWeight: '600' }}>
                                                        Bạn đã dùng hết {maxPerUser}/{maxPerUser} lượt mã này trên tài khoản
                                                    </Text>
                                                )}
                                                {!isLimitReached && !isEligible && subtotal > 0 && (
                                                    <Text style={{ fontSize: 11, color: '#f59e0b', marginTop: 6, fontWeight: '600' }}>
                                                        Cần thêm {(v.minOrderValue - subtotal).toLocaleString('vi-VN')} đ để dùng mã này
                                                    </Text>
                                                )}
                                            </View>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    </ScrollView>

                    <View style={{ padding: 16, paddingBottom: (insets.bottom > 0 ? insets.bottom : 12) + 8, backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border }}>
                        <TouchableOpacity
                            onPress={() => setIsVoucherModalOpen(false)}
                            style={{ paddingVertical: 12, borderRadius: 12, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}
                        >
                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                                {selectedVoucher ? 'Hoàn tất & Áp dụng' : 'Đóng'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}
