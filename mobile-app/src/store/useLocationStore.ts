import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface LocationState {
    address: string;
    lat: number;
    lng: number;
    isAutoLocationEnabled: boolean; // Mặc định là TẮT (chỉ khi bật mới tự động điền vị trí hiện tại)

    // Actions
    setLocation: (address: string, lat: number, lng: number) => void;
    setAutoLocationEnabled: (enabled: boolean) => void;
    clearLocation: () => void;
}

export const useLocationStore = create<LocationState>()(
    persist(
        (set) => ({
            address: '',
            lat: 10.7769,
            lng: 106.7009,
            isAutoLocationEnabled: false, // Mặc định TẮT và không điền vị trí hiện tại

            setLocation: (address: string, lat: number, lng: number) =>
                set({ address, lat, lng }),

            setAutoLocationEnabled: (isAutoLocationEnabled: boolean) =>
                set({ isAutoLocationEnabled }),

            clearLocation: () =>
                set({ address: '', lat: 10.7769, lng: 106.7009 }),
        }),
        {
            name: 'jobflash-location-storage',
            storage: createJSONStorage(() => AsyncStorage),
        }
    )
);
