import { useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Package } from 'lucide-react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { colors, typography, spacing } from '../theme';
import { useAuthStore } from '../store/useAuthStore';
import { api } from '../utils/api';
import { peekCached } from '../utils/cache';
import type { Shipment } from '../types/api';
import { getCurrencySymbol } from '../utils/format';
import { mergeActivity, type Mine } from '../utils/activity';
import { useCachedLoad } from '../hooks/useCachedLoad';
import { ActivityItem } from '../components/home';
import { Loader } from '../components/ui';

/** Everything I posted or carry, including finished and cancelled. Same source as Home's "Your activity". */
export default function ActivitiesScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();

  const activity = useCachedLoad<Mine[]>(
    () => {
      const sent = peekCached<{ data?: Shipment[] }>('shipments:my:sent');
      const carrying = peekCached<{ data?: Shipment[] }>('shipments:my:delivering');
      if (!sent && !carrying) return undefined;
      return mergeActivity(sent?.data ?? [], carrying?.data ?? []);
    },
    async () => {
      const [sent, carrying] = await Promise.all([api.shipments.getMyShipments(), api.shipments.getMyDeliveries()]);
      return mergeActivity(sent.data ?? [], carrying.data ?? []);
    },
    [user?.uid],
  );

  useFocusEffect(
    useCallback(() => {
      activity.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const items = activity.data ?? [];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={10} style={styles.back}>
          <ArrowLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Your activity</Text>
      </View>

      {activity.loading ? (
        <View style={styles.center}>
          <Loader size="large" />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          refreshControl={<RefreshControl refreshing={activity.refreshing} onRefresh={activity.refresh} tintColor={colors.textPrimary} />}
          renderItem={({ item: { shipment: s, mine } }) => (
            <ActivityItem
              origin={s.originCity ?? ''}
              destination={s.destCity ?? ''}
              status={s.status}
              price={`${getCurrencySymbol(s.currency)}${s.price}`}
              ownerName={mine ? 'Your delivery' : `${s.sender?.firstName ?? ''} ${s.sender?.lastName ?? ''}`.trim()}
              onPress={() => navigation.navigate('ActivityDetail', { shipmentId: s.id })}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Package size={40} color={colors.textTertiary} strokeWidth={1.25} />
              <Text style={styles.emptyTitle}>Nothing here yet</Text>
              <Text style={styles.emptyText}>Packages you post or carry will show up here.</Text>
            </View>
          }
        />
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
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl * 2, flexGrow: 1 },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl * 3 },
  emptyTitle: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  emptyText: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textSecondary },
});
