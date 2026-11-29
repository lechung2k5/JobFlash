import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { useAppTheme } from '../constants/theme';

/**
 * Nền lưới ánh sáng khuếch tán (Liquid Mesh) giúp các thẻ kính mờ phản chiếu màu sắc tự nhiên.
 */
export default function LiquidGlassBackdrop() {
    const { isDark } = useAppTheme();

    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <View
                style={[
                    styles.orb,
                    styles.orbTopLeft,
                    {
                        backgroundColor: isDark
                            ? 'rgba(56, 189, 248, 0.16)'
                            : 'rgba(56, 189, 248, 0.24)',
                    },
                ]}
            />
            <View
                style={[
                    styles.orb,
                    styles.orbTopRight,
                    {
                        backgroundColor: isDark
                            ? 'rgba(99, 102, 241, 0.16)'
                            : 'rgba(129, 140, 248, 0.2)',
                    },
                ]}
            />
            <View
                style={[
                    styles.orb,
                    styles.orbBottom,
                    {
                        backgroundColor: isDark
                            ? 'rgba(14, 165, 233, 0.12)'
                            : 'rgba(14, 165, 233, 0.16)',
                    },
                ]}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    orb: {
        position: 'absolute',
        borderRadius: 9999,
        ...(Platform.OS === 'web' ? ({ filter: 'blur(90px)' } as any) : {}),
    },
    orbTopLeft: {
        width: 280,
        height: 280,
        top: -80,
        left: -70,
    },
    orbTopRight: {
        width: 260,
        height: 260,
        top: 180,
        right: -80,
    },
    orbBottom: {
        width: 260,
        height: 260,
        bottom: -70,
        left: 40,
    },
});
