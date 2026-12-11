import { useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, PackageCheck } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { api } from '../utils/api';
import { peekCached } from '../utils/cache';
import { getCurrencySymbol, formatDate } from '../utils/format';
import { useCachedLoad } from '../hooks/useCachedLoad';
import { Loader } from '../components/ui';

const money = (amount: number, currency: string) => `${getCurrencySymbol(currency)}${Math.round(amount).toLocaleString('en-US')}`;

/** What you earned by delivering. Only finished deliveries count. */
export default function EarningsScreen() {
  const navigation = useNavigation<any>();
  const { data, loading } = useCachedLoad(
    () => peekCached<Awaited<ReturnType<typeof api.shipments.getMyDeliveries>>>('shipments:my:delivering'),
    () => api.shipments.getMyDeliveries(),
    [],
  );

  const done = useMemo(
    () => (data?.data ?? []).filter((d) => d.status === 'DELIVERED' || d.status === 'COMPLETED'),
    [data],
  );

  // Totals per currency, so we never add liras to euros
  const totals = useMemo(() => {
    const map = new Map<string, number>();
    done.forEach((d) => map.set(d.currency || 'TRY', (map.get(d.currency || 'TRY') ?? 0) + (Number(d.price) || 0)));
    return [...map.entries()];
  }, [done]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={10} style={styles.back}>
          <ArrowLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Earnings</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <Loader size="large" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>Total earned</Text>
            {totals.length === 0 ? (
              <Text style={styles.heroValue}>{money(0, 'TRY')}</Text>
            ) : (
              totals.map(([currency, amount]) => (
                <Text key={currency} style={styles.heroValue}>{money(amount, currency)}</Text>
              ))
            )}
            <Text style={styles.heroSub}>
              {done.length} {done.length === 1 ? 'delivery' : 'deliveries'} completed
            </Text>
          </View>

          {done.length === 0 ? (
            <View style={styles.empty}>
              <PackageCheck size={32} color={colors.textTertiary} />
              <Text style={styles.emptyTitle}>Nothing earned yet</Text>
              <Text style={styles.emptyText}>Completed deliveries show up here.</Text>
            </View>
          ) : (
            <>
              <Text style={styles.section}>Completed</Text>
              {done.map((d) => (
                <View key={d.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.route} numberOfLines={1}>{d.originCity} → {d.destCity}</Text>
                    <Text style={styles.date}>{formatDate(d.updatedAt ?? d.createdAt ?? '')}</Text>
                  </View>
                  <Text style={styles.amount}>{money(Number(d.price) || 0, d.currency || 'TRY')}</Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  back: { width: 40, height: 40, justifyContent: 'center' },
  title: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['2xl'], color: colors.textPrimary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl * 2, gap: spacing.sm },
  hero: { backgroundColor: colors.textPrimary, borderRadius: borderRadius.xl, padding: spacing.xl, gap: spacing.xs, marginBottom: spacing.md },
  heroLabel: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textTertiary },
  heroValue: { fontFamily: typography.fontFamily.bold, fontSize: 40, color: colors.textInverse },
  heroSub: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textTertiary, marginTop: spacing.xs },
  section: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textPrimary, marginTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  route: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textPrimary },
  date: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  amount: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.base, color: colors.textPrimary },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl * 2 },
  emptyTitle: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  emptyText: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textSecondary },
});
