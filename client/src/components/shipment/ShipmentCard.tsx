import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Calendar, Package, FileText, Mail, Box, BadgeCheck, ArrowRight } from 'lucide-react-native';
import type { Shipment } from '../../types/api';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { getCurrencySymbol, formatDate } from '../../utils/format';
import Avatar from '../ui/Avatar';
import SkeletonLoader from '../home/SkeletonLoader';

const TYPE_ICON: Record<string, typeof Package> = { document: FileText, envelope: Mail, box: Box };

/**
 * A delivery post. Open posts are the only thing listed, so there is no status
 * badge. The poster sits bottom-left so you know who you would be helping.
 */
export function ShipmentCard({ shipment, onPress }: { shipment: Shipment; onPress: () => void }) {
  const name = `${shipment.sender?.firstName ?? ''} ${shipment.sender?.lastName ?? ''}`.trim() || 'Raven member';
  const TypeIcon = TYPE_ICON[(shipment.packageType ?? '').toLowerCase()] ?? Package;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      <View style={styles.row}>
        {shipment.imageUrl ? <Image source={{ uri: shipment.imageUrl }} style={styles.thumb} /> : null}
        <View style={styles.main}>
          <View style={styles.top}>
            <View style={styles.route}>
              <Text style={styles.city} numberOfLines={1}>{shipment.originCity}</Text>
              <ArrowRight size={16} color={colors.textTertiary} />
              <Text style={styles.city} numberOfLines={1}>{shipment.destCity}</Text>
            </View>
            <Text style={styles.price}>{getCurrencySymbol(shipment.currency)}{shipment.price}</Text>
          </View>

          <View style={styles.meta}>
            <View style={styles.metaItem}>
              <Calendar size={14} color={colors.textSecondary} />
              <Text style={styles.metaText}>
                {formatDate(shipment.dateStart ?? '')} – {formatDate(shipment.dateEnd ?? '')}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <TypeIcon size={14} color={colors.textSecondary} />
              <Text style={styles.metaText}>{shipment.weight} {shipment.weightUnit}</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.poster}>
        <Avatar uri={shipment.sender?.avatar} name={name} size={28} />
        <Text style={styles.posterName} numberOfLines={1}>{name}</Text>
        {shipment.sender?.verificationStatus === 'verified' && <BadgeCheck size={16} color={colors.textPrimary} />}
      </View>
    </TouchableOpacity>
  );
}

export function ShipmentCardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <SkeletonLoader width="55%" height={20} />
        <SkeletonLoader width={56} height={20} />
      </View>
      <SkeletonLoader width="70%" height={14} />
      <View style={styles.poster}>
        <SkeletonLoader width={28} height={28} borderRadius={14} />
        <SkeletonLoader width="35%" height={14} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    gap: spacing.sm,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  main: { flex: 1, gap: spacing.sm },
  thumb: { width: 64, height: 64, borderRadius: borderRadius.lg, backgroundColor: colors.backgroundSecondary },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  route: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  city: { flexShrink: 1, fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  price: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metaText: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  poster: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  posterName: { flexShrink: 1, fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textPrimary },
});
