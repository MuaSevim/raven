import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Clock, CheckCircle, Package, XCircle, Plane, HandHeart, Send } from 'lucide-react-native';
import { typography, spacing, borderRadius } from '../../theme';
import { statusTone } from '../../theme/status';

// =============================================================================
// TYPES
// =============================================================================

interface StatusBadgeProps {
    status: string;
    size?: 'small' | 'medium';
}

// =============================================================================
// STATUS CONFIG
// =============================================================================

interface StatusConfig {
  label: string;
  Icon: React.ComponentType<{ size: number; color: string }>;
}

const STATUS_CONFIG: Record<string, StatusConfig> = {
    OPEN: { label: 'OPEN', Icon: Clock },
    MATCHED: { label: 'MATCHED', Icon: CheckCircle },
    HANDED_OVER: { label: 'HANDED', Icon: HandHeart },
    ON_WAY: { label: 'ON WAY', Icon: Plane },
    DELIVERED: { label: 'DELIVERED', Icon: CheckCircle },
    CANCELLED: { label: 'CANCELLED', Icon: XCircle },
    PENDING: { label: 'PENDING', Icon: Clock },
    OFFER_MADE: { label: 'OFFER MADE', Icon: Send },
};

// =============================================================================
// COMPONENT
// =============================================================================

export default function StatusBadge({ status, size = 'medium' }: StatusBadgeProps) {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.OPEN;
    const { Icon } = config;
    const tone = statusTone(status);
    const isSmall = size === 'small';

    return (
        <View style={[styles.badge, { backgroundColor: tone.bg }, isSmall && styles.badgeSmall]}>
            <Icon size={isSmall ? 10 : 12} color={tone.fg} />
            <Text style={[styles.text, { color: tone.fg }, isSmall && styles.textSmall]}>
                {config.label}
            </Text>
        </View>
    );
}

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: spacing.sm,
        paddingVertical: 4,
        borderRadius: borderRadius.full,
    },
    badgeSmall: {
        paddingHorizontal: 6,
        paddingVertical: 2,
    },
    text: {
        fontFamily: typography.fontFamily.semiBold,
        fontSize: 11,
        textTransform: 'uppercase',
    },
    textSmall: {
        fontSize: 9,
    },
});
