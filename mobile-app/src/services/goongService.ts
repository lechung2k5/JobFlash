// ==============================================================================
// GOONG.IO MAP & PLACES AUTOCOMPLETE SERVICE
// Keys được quản lý qua biến môi trường EXPO_PUBLIC_* (.env)
// ==============================================================================

import { Platform } from 'react-native';
import * as Location from 'expo-location';

export const GOONG_API_KEY = process.env.EXPO_PUBLIC_GOONG_API_KEY || '';
export const GOONG_MAPTILES_KEY = process.env.EXPO_PUBLIC_GOONG_MAPTILES_KEY || '';

if (__DEV__ && !GOONG_MAPTILES_KEY) {
    console.warn('[GoongService] Chưa nạp được EXPO_PUBLIC_GOONG_MAPTILES_KEY từ file .env. Vui lòng dừng terminal và khởi động lại với: npx expo start -c');
}

export interface GoongPlacePrediction {
    placeId: string;
    description: string;
    mainText: string;
    secondaryText: string;
}

export interface GoongPlaceDetail {
    formattedAddress: string;
    latitude: number;
    longitude: number;
}

// Bộ nhớ đệm (Cache) & Chống gọi trùng để giảm tối đa request tới Goong API
const MAX_CACHE_ENTRIES = 200;
const searchCache = new Map<string, GoongPlacePrediction[]>();
const detailCache = new Map<string, GoongPlaceDetail>();
const reverseCache = new Map<string, string>();
const directionCache = new Map<string, { distanceKm: number; durationMin: number; polyline?: string }>();

const pendingSearchMap = new Map<string, Promise<GoongPlacePrediction[]>>();
const pendingReverseMap = new Map<string, Promise<string | null>>();
let pendingLocationPromise: Promise<{ latitude: number; longitude: number; address: string }> | null = null;
let lastLocationCache: { data: { latitude: number; longitude: number; address: string }; ts: number } | null = null;

// Tách riêng cooldown cho Place v2 và Geocode v2 để Geocode hết quota không khóa nhầm Place Autocomplete v2
let goongPlaceCooldownUntil = 0;
let goongGeocodeCooldownUntil = 0;
function isGoongPlaceReady(): boolean {
    return Boolean(GOONG_API_KEY) && Date.now() > goongPlaceCooldownUntil;
}
function isGoongGeocodeReady(): boolean {
    return Boolean(GOONG_API_KEY) && Date.now() > goongGeocodeCooldownUntil;
}
function markGoongPlaceRateLimited(res?: Response, data?: any) {
    if (res?.status === 429 || data?.error?.code === 'OVER_RATE_LIMIT') {
        goongPlaceCooldownUntil = Date.now() + 10 * 60 * 1000;
    }
}
function markGoongGeocodeRateLimited(res?: Response, data?: any) {
    if (res?.status === 429 || data?.error?.code === 'OVER_RATE_LIMIT') {
        goongGeocodeCooldownUntil = Date.now() + 10 * 60 * 1000;
    }
}
function formatOsmDisplay(raw: string): string {
    return (raw || '')
        .replace(/,\s*\d{5,6}(,\s*Việt Nam)?$/i, '')
        .replace(/,\s*Việt Nam$/i, '')
        .trim();
}

function setBoundedCache<K, V>(map: Map<K, V>, key: K, val: V) {
    if (map.size >= MAX_CACHE_ENTRIES) {
        const firstKey = map.keys().next().value;
        if (firstKey !== undefined) map.delete(firstKey);
    }
    map.set(key, val);
}

export const GoongService = {
    /**
     * Gợi ý địa chỉ tự động (Places Autocomplete) theo thời gian thực
     */
    async searchPlaces(input: string): Promise<GoongPlacePrediction[]> {
        const query = input.trim();
        if (!query || query.length < 3) return [];

        const cacheKey = query.toLowerCase();
        const cached = searchCache.get(cacheKey);
        if (cached) return cached;

        const existingReq = pendingSearchMap.get(cacheKey);
        if (existingReq) return existingReq;

        const reqPromise = (async () => {
            try {
                if (isGoongPlaceReady()) {
                    const url = `https://rsapi.goong.io/v2/place/autocomplete?api_key=${GOONG_API_KEY}&input=${encodeURIComponent(
                        query
                    )}&limit=5`;

                    const res = await fetch(url);
                    const data = await res.json();
                    markGoongPlaceRateLimited(res, data);

                    if (data?.status === 'OK' && Array.isArray(data.predictions) && data.predictions.length > 0) {
                        const mapped = data.predictions.map((p: any) => ({
                            placeId: p.place_id,
                            description: p.description,
                            mainText: p.structured_formatting?.main_text || p.description,
                            secondaryText: p.structured_formatting?.secondary_text || '',
                        }));
                        setBoundedCache(searchCache, cacheKey, mapped);
                        return mapped;
                    }
                }
            } catch (error) {
                console.warn('[GoongService] Lỗi tìm kiếm địa chỉ Goong v2:', error);
            }

            // Fallback 1: Photon Autocomplete (tìm mờ tiếng Việt thông minh, ưu tiên quanh TP.HCM, không dính mã ZIP)
            try {
                const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
                    query
                )}&limit=5&lat=10.7769&lon=106.7009`;
                const photonRes = await fetch(photonUrl);
                const photonData = await photonRes.json();
                if (Array.isArray(photonData?.features) && photonData.features.length > 0) {
                    const mapped = photonData.features
                        .filter((f: any) => !f?.properties?.countrycode || f.properties.countrycode === 'VN')
                        .map((f: any) => {
                            const p = f.properties || {};
                            const [lon, lat] = f.geometry?.coordinates || [0, 0];
                            const streetFull = [p.housenumber, p.street].filter(Boolean).join(' ');
                            const parts = Array.from(
                                new Set(
                                    [p.name, streetFull, p.district || p.locality, p.city || p.state]
                                        .filter(Boolean)
                                        .map((s: string) => s.trim())
                                )
                            );
                            const desc = parts.join(', ') || query;
                            return {
                                placeId: `osm:${lat},${lon}|${desc}`,
                                description: desc,
                                mainText: parts[0] || desc,
                                secondaryText: parts.slice(1).join(', '),
                            };
                        });
                    if (mapped.length > 0) {
                        setBoundedCache(searchCache, cacheKey, mapped);
                        return mapped;
                    }
                }
            } catch (photonErr) {
                console.warn('[GoongService] Lỗi Photon fallback:', photonErr);
            }

            // Fallback 2: OpenStreetMap Nominatim
            try {
                const osmUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=vn&limit=5&accept-language=vi&q=${encodeURIComponent(query)}`;
                const osmRes = await fetch(osmUrl, {
                    headers: { 'User-Agent': 'JobFlashApp/1.0' },
                });
                const osmData = await osmRes.json();
                if (Array.isArray(osmData)) {
                    const mapped = osmData.map((item: any) => {
                        const desc = formatOsmDisplay(item.display_name || query);
                        const parts = desc.split(',').map((s: string) => s.trim());
                        return {
                            placeId: `osm:${item.lat},${item.lon}|${desc}`,
                            description: desc,
                            mainText: parts[0] || desc,
                            secondaryText: parts.slice(1).join(', '),
                        };
                    });
                    setBoundedCache(searchCache, cacheKey, mapped);
                    return mapped;
                }
            } catch (osmErr) {
                console.warn('[GoongService] Lỗi tìm kiếm địa chỉ OSM fallback:', osmErr);
            }

            return [];
        })();

        pendingSearchMap.set(cacheKey, reqPromise);
        try {
            return await reqPromise;
        } finally {
            pendingSearchMap.delete(cacheKey);
        }
    },

    /**
     * Lấy tọa độ kinh độ/vĩ độ chi tiết từ place_id
     */
    async getPlaceDetail(placeId: string): Promise<GoongPlaceDetail | null> {
        if (!placeId) return null;

        const cached = detailCache.get(placeId);
        if (cached) return cached;

        // Xử lý nhanh placeId từ OSM fallback ("osm:lat,lng|address")
        if (placeId.startsWith('osm:')) {
            const rest = placeId.slice(4);
            const pipeIdx = rest.indexOf('|');
            const coordsStr = pipeIdx !== -1 ? rest.slice(0, pipeIdx) : rest;
            const addr = pipeIdx !== -1 ? rest.slice(pipeIdx + 1) : '';
            const [latStr, lngStr] = coordsStr.split(',');
            const latitude = parseFloat(latStr);
            const longitude = parseFloat(lngStr);
            if (!isNaN(latitude) && !isNaN(longitude)) {
                const detail = { formattedAddress: addr, latitude, longitude };
                setBoundedCache(detailCache, placeId, detail);
                return detail;
            }
        }

        if (!isGoongPlaceReady()) return null;

        try {
            const url = `https://rsapi.goong.io/v2/place/detail?api_key=${GOONG_API_KEY}&place_id=${placeId}`;
            const res = await fetch(url);
            const data = await res.json();
            markGoongPlaceRateLimited(res, data);

            if (data?.status === 'OK' && data.result) {
                const result = data.result;
                const detail = {
                    formattedAddress: result.formatted_address || '',
                    latitude: result.geometry?.location?.lat || 0,
                    longitude: result.geometry?.location?.lng || 0,
                };
                setBoundedCache(detailCache, placeId, detail);
                return detail;
            }
            return null;
        } catch (error) {
            console.warn('[GoongService] Lỗi lấy chi tiết địa điểm:', error);
            return null;
        }
    },

    /**
     * Chuyển địa chỉ dạng text thành tọa độ GPS (Geocoding)
     */
    async geocode(address: string): Promise<GoongPlaceDetail | null> {
        const query = address.trim();
        if (!query) return null;

        try {
            if (isGoongGeocodeReady()) {
                const url = `https://rsapi.goong.io/v2/geocode?address=${encodeURIComponent(query)}&api_key=${GOONG_API_KEY}`;
                const res = await fetch(url);
                const data = await res.json();
                markGoongGeocodeRateLimited(res, data);

                if (data?.status === 'OK' && Array.isArray(data.results) && data.results.length > 0) {
                    const first = data.results[0];
                    return {
                        formattedAddress: first.formatted_address || query,
                        latitude: first.geometry?.location?.lat || 0,
                        longitude: first.geometry?.location?.lng || 0,
                    };
                }
            }

            // Fallback qua Places Autocomplete
            const predictions = await this.searchPlaces(query);
            if (predictions.length > 0) {
                return await this.getPlaceDetail(predictions[0].placeId);
            }
            return null;
        } catch (error) {
            console.warn('[GoongService] Lỗi Geocoding address:', error);
            return null;
        }
    },

    /**
     * Chuyển tọa độ GPS thành địa chỉ văn bản thực tế (Reverse Geocoding)
     */
    async reverseGeocode(lat: number, lng: number): Promise<string | null> {
        const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
        const cached = reverseCache.get(cacheKey);
        if (cached) return cached;

        const existingReq = pendingReverseMap.get(cacheKey);
        if (existingReq) return existingReq;

        const reqPromise = (async () => {
            try {
                if (isGoongGeocodeReady()) {
                    const url = `https://rsapi.goong.io/v2/geocode?latlng=${lat},${lng}&api_key=${GOONG_API_KEY}`;
                    const res = await fetch(url);
                    const data = await res.json();
                    markGoongGeocodeRateLimited(res, data);
                    if (data?.status === 'OK' && Array.isArray(data.results) && data.results.length > 0) {
                        const addr = data.results[0].formatted_address || null;
                        if (addr) setBoundedCache(reverseCache, cacheKey, addr);
                        return addr;
                    }
                }
            } catch (error) {
                console.warn('[GoongService] Lỗi Geocoding Goong:', error);
            }

            // Fallback miễn phí qua OpenStreetMap Nominatim
            try {
                const osmUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=vi`;
                const osmRes = await fetch(osmUrl, {
                    headers: { 'User-Agent': 'JobFlashApp/1.0' },
                });
                const osmData = await osmRes.json();
                if (osmData?.display_name) {
                    const cleanAddr = formatOsmDisplay(osmData.display_name);
                    setBoundedCache(reverseCache, cacheKey, cleanAddr);
                    return cleanAddr;
                }
            } catch {
                // ignore
            }
            return null;
        })();

        pendingReverseMap.set(cacheKey, reqPromise);
        try {
            return await reqPromise;
        } finally {
            pendingReverseMap.delete(cacheKey);
        }
    },

    /**
     * Lấy URL ảnh bản đồ tuyến đường Goong Static Map (chuẩn API Goong)
     */
    getStaticRouteMapUrl(
        originLat: number,
        originLng: number,
        destLat: number,
        destLng: number,
        vehicle: string = 'car',
        width: number = 600,
        height: number = 280
    ): string {
        return `https://rsapi.goong.io/staticmap/route?origin=${originLat},${originLng}&destination=${destLat},${destLng}&vehicle=${vehicle}&width=${width}&height=${height}&api_key=${GOONG_API_KEY}`;
    },

    /**
     * Lấy URL ảnh bản đồ tĩnh tại 1 điểm tọa độ (Static Map)
     */
    getStaticMapUrl(
        latitude: number,
        longitude: number,
        zoom: number = 15,
        width: number = 600,
        height: number = 360
    ): string {
        return `https://rsapi.goong.io/staticmap/route?origin=${latitude},${longitude}&destination=${latitude},${longitude}&vehicle=car&width=${width}&height=${height}&api_key=${GOONG_API_KEY}`;
    },

    /**
     * Lấy URL Goong Map Tiles
     */
    getTileUrl(): string {
        return `https://tiles.goong.io/assets/tiles/{z}/{x}/{y}.png?api_key=${GOONG_MAPTILES_KEY}`;
    },

    getMapStyleUrl(): string {
        return `https://tiles.goong.io/assets/goong_map_web.json?api_key=${GOONG_MAPTILES_KEY}`;
    },

    /**
     * Tìm đường đi và khoảng cách lộ trình thực tế giữa 2 điểm (Goong Direction API V2 / V1 & OSRM)
     * Đảm bảo tính theo mạng lưới đường xe chạy thực tế (không phải đường chim bay)
     */
    async getDirection(
        originLat: number,
        originLng: number,
        destLat: number,
        destLng: number,
        vehicle: 'bike' | 'car' | 'taxi' | 'truck' = 'car'
    ): Promise<{ distanceKm: number; durationMin: number; polyline?: string } | null> {
        const dirKey = `${originLat.toFixed(4)},${originLng.toFixed(4)}->${destLat.toFixed(4)},${destLng.toFixed(4)}:${vehicle}`;
        const cachedDir = directionCache.get(dirKey);
        if (cachedDir) return cachedDir;

        const fetchGoong = async (veh: string) => {
            if (!isGoongGeocodeReady()) return null;
            // 1.1 Goong V2
            try {
                const v2Url = `https://rsapi.goong.io/v2/direction?origin=${originLat},${originLng}&destination=${destLat},${destLng}&vehicle=${veh}&api_key=${GOONG_API_KEY}`;
                const res = await fetch(v2Url);
                const data = await res.json();
                if (data?.status === 'OK' && Array.isArray(data.routes) && data.routes.length > 0) {
                    const leg = data.routes[0].legs?.[0];
                    if (leg && typeof leg.distance?.value === 'number') {
                        const distanceKm = Math.round((leg.distance.value / 1000) * 10) / 10;
                        const durationMin = leg.duration?.value ? Math.ceil(leg.duration.value / 60) : Math.ceil(distanceKm * 2.5);
                        return { distanceKm, durationMin, polyline: data.routes[0].overview_polyline?.points };
                    }
                }
            } catch (error) {
                console.warn('[GoongService] V2 error for vehicle', veh, error);
            }

            // 1.2 Goong V1
            try {
                const v1Url = `https://rsapi.goong.io/direction?origin=${originLat},${originLng}&destination=${destLat},${destLng}&vehicle=${veh}&api_key=${GOONG_API_KEY}`;
                const res = await fetch(v1Url);
                const data = await res.json();
                if (data?.status === 'OK' && Array.isArray(data.routes) && data.routes.length > 0) {
                    const leg = data.routes[0].legs?.[0];
                    if (leg && typeof leg.distance?.value === 'number') {
                        const distanceKm = Math.round((leg.distance.value / 1000) * 10) / 10;
                        const durationMin = leg.duration?.value ? Math.ceil(leg.duration.value / 60) : Math.ceil(distanceKm * 2.5);
                        return { distanceKm, durationMin, polyline: data.routes[0].overview_polyline?.points };
                    }
                }
            } catch (error) {
                console.warn('[GoongService] V1 error for vehicle', veh, error);
            }

            return null;
        };

        // Bước 1: Thử phương tiện yêu cầu qua Goong
        let result = await fetchGoong(vehicle);
        if (result && result.distanceKm > 0) return result;

        // Bước 2: Nếu xe tải hoặc taxi không ra lộ trình trên Goong, thử lại với ô tô ('car') trên Goong
        if (vehicle !== 'car') {
            result = await fetchGoong('car');
            if (result && result.distanceKm > 0) return result;
        }

        // Bước 3: Dự phòng mạng lưới đường bộ thực tế qua OSRM Driving Router (Đường bộ ô tô xe máy thực tế)
        try {
            const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=false`;
            const osrmRes = await fetch(osrmUrl);
            const osrmData = await osrmRes.json();
            if (osrmData?.code === 'Ok' && Array.isArray(osrmData.routes) && osrmData.routes.length > 0) {
                const r = osrmData.routes[0];
                const distanceKm = Math.round((r.distance / 1000) * 10) / 10;
                const durationMin = Math.ceil(r.duration / 60);
                return { distanceKm, durationMin };
            }
        } catch (error) {
            console.warn('[GoongService] OSRM fallback error:', error);
        }

        return null;
    },

    /**
     * Lấy vị trí thiết bị chuẩn xác qua expo-location (Hỗ trợ xin quyền GPS + Fallback IP + Goong Reverse Geocode)
     */
    async getCurrentLocation(): Promise<{ latitude: number; longitude: number; address: string }> {
        // Dùng cache 60 giây để tránh gọi lại GPS + Geocode liên tục khi chuyển màn hình
        if (lastLocationCache && Date.now() - lastLocationCache.ts < 60_000) {
            return lastLocationCache.data;
        }
        if (pendingLocationPromise) {
            return pendingLocationPromise;
        }

        pendingLocationPromise = (async () => {
            // 0. Trên Web: ưu tiên dùng navigator.geolocation trực tiếp của trình duyệt (tránh treo expo-location)
            if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
                try {
                    const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
                        navigator.geolocation.getCurrentPosition(resolve, reject, {
                            enableHighAccuracy: false,
                            timeout: 4500,
                            maximumAge: 60000,
                        });
                    });
                    const lat = pos.coords.latitude;
                    const lng = pos.coords.longitude;
                    const address = await this.reverseGeocode(lat, lng);
                    return {
                        latitude: lat,
                        longitude: lng,
                        address: address || `Vị trí hiện tại (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
                    };
                } catch {
                    // Tiếp tục fallback IP hoặc vị trí mặc định
                }
            }

            // 1. Trên Mobile: xin quyền & lấy GPS chuẩn xác từ expo-location (có fallback getLastKnownPositionAsync)
            if (Platform.OS !== 'web') {
                try {
                    const { status } = await Location.requestForegroundPermissionsAsync();
                    if (status === 'granted') {
                        let loc: Location.LocationObject | null = null;
                        try {
                            loc = await Location.getCurrentPositionAsync({
                                accuracy: Location.Accuracy.Balanced,
                            });
                        } catch {
                            loc = await Location.getLastKnownPositionAsync();
                        }
                        if (!loc) {
                            loc = await Location.getLastKnownPositionAsync();
                        }
                        if (loc) {
                            const lat = loc.coords.latitude;
                            const lng = loc.coords.longitude;
                            const address = await this.reverseGeocode(lat, lng);
                            return {
                                latitude: lat,
                                longitude: lng,
                                address: address || `Vị trí GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
                            };
                        }
                    }
                } catch (error) {
                    console.warn('[GoongService] Không thể lấy GPS từ expo-location:', error);
                }
            }

            // 2. Dự phòng bằng IP Geolocation (khi người dùng tắt GPS)
            try {
                const ipRes = await fetch('https://ipapi.co/json/');
                const ipData = await ipRes.json();
                if (ipData && typeof ipData.latitude === 'number' && typeof ipData.longitude === 'number') {
                    const lat = ipData.latitude;
                    const lng = ipData.longitude;
                    const address = await this.reverseGeocode(lat, lng);
                    return {
                        latitude: lat,
                        longitude: lng,
                        address: address || `${ipData.city || 'TP. Hồ Chí Minh'}, Việt Nam`,
                    };
                }
            } catch {
                // Tiếp tục fallback
            }

            // 3. Fallback mặc định trung tâm Sài Gòn (Chợ Bến Thành, Quận 1)
            const defaultLat = 10.7725;
            const defaultLng = 106.6980;
            const address = await this.reverseGeocode(defaultLat, defaultLng);
            return {
                latitude: defaultLat,
                longitude: defaultLng,
                address: address || 'Chợ Bến Thành, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
            };
        })();

        try {
            const result = await pendingLocationPromise;
            lastLocationCache = { data: result, ts: Date.now() };
            return result;
        } finally {
            pendingLocationPromise = null;
        }
    },
};
