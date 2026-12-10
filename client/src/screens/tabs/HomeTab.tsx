import { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Package, Plane, MessageCircle, ChevronRight } from 'lucide-react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { useAuthStore } from '../../store/useAuthStore';
import { api } from '../../utils/api';
import { peekCached } from '../../utils/cache';
import type { Shipment } from '../../types/api';
import { getCurrencySymbol } from '../../utils/format';
import { ActivityItem } from '../../components/home';
import { ShipmentCard } from '../../components/shipment/ShipmentCard';
import { VerificationNotice } from '../../components/ui';
import { useCachedLoad } from '../../hooks/useCachedLoad';
import { useStartDelivery } from '../../hooks/useVerificationGate';
import { useVerificationStore } from '../../store/useVerificationStore';

const ACTIVE = new Set(['OPEN', 'MATCHED', 'HANDED_OVER', 'ON_WAY']);

interface Mine {
  id: string;
  shipment: Shipment;
  mine: boolean;
}

export default function HomeTab() {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();
  const startDelivery = useStartDelivery();
  const refreshVerification = useVerificationStore((s) => s.refresh);
  const [noticeClosed, setNoticeClosed] = useState(false);

  const profile = useCachedLoad(
    () => api.auth.peekMe(),
    () => api.auth.me(),
    [user?.uid],
  );
  const firstName = profile.data?.firstName;

  // My shipments + the ones I am carrying, merged
  const activity = useCachedLoad<Mine[]>(
    () => {
      const sent = peekCached<{ data?: Shipment[] }>('shipments:my:sent');
      const carrying = peekCached<{ data?: Shipment[] }>('shipments:my:delivering');
      if (!sent && !carrying) return undefined;
      return merge(sent?.data ?? [], carrying?.data ?? []);
    },
    async () => {
      const [sent, carrying] = await Promise.all([api.shipments.getMyShipments(), api.shipments.getMyDeliveries()]);
      return merge(sent.data ?? [], carrying.data ?? []);
    },
    [user?.uid],
  );

  const nearby = useCachedLoad(
    () => api.shipments.peekAvailable({ sort: 'date', take: 6 }),
    () => api.shipments.getAvailableShipments({ sort: 'date', take: 6 }),
    [user?.uid],
  );

  const unread = useCachedLoad(
    () => undefined as { unreadCount: number } | undefined,
    () => api.conversations.getUnread(),
    [user?.uid],
  );

  // Quiet refresh when coming back to this tab; never flips to a loading state
  useFocusEffect(
    useCallback(() => {
      refreshVerification();
      activity.reload();
      nearby.reload();
      unread.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const refreshing = activity.refreshing || nearby.refreshing;
  const onRefresh = () => {
    activity.refresh();
    nearby.refresh();
    unread.refresh();
    refreshVerification();
  };

  const mine = (activity.data ?? []).slice(0, 3);
  const soon = (nearby.data?.data ?? []).filter((s) => s.sender?.id !== user?.uid).slice(0, 5);
  const unreadCount = unread.data?.unreadCount ?? 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textPrimary} />}
      >
        {!noticeClosed && (
          <View style={[styles.block, { marginTop: spacing.sm, marginBottom: spacing.sm }]}>
            <VerificationNotice onDismiss={() => setNoticeClosed(true)} />
          </View>
        )}

        <View style={styles.header}>
          <Text style={styles.logo}>Raven</Text>
          <TouchableOpacity style={styles.inbox} onPress={() => navigation.navigate('Inbox')} accessibilityLabel="Messages">
            <MessageCircle size={22} color={colors.textPrimary} strokeWidth={1.5} />
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.greeting}>{firstName ? `Hi, ${firstName}` : 'Welcome'}</Text>
        <Text style={styles.sub}>Send something across the border, or earn on your next trip.</Text>

        <View style={styles.tiles}>
          <TouchableOpacity style={[styles.tile, styles.tilePrimary]} onPress={startDelivery} activeOpacity={0.85}>
            <Package size={26} color={colors.textInverse} strokeWidth={1.75} />
            <Text style={[styles.tileTitle, { color: colors.textInverse }]}>Send a package</Text>
            <Text style={[styles.tileSub, { color: colors.onDarkMuted }]}>Post in under a minute</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.tile} onPress={() => navigation.navigate('DeliveriesTab')} activeOpacity={0.85}>
            <Plane size={26} color={colors.textPrimary} strokeWidth={1.75} />
            <Text style={styles.tileTitle}>Carry a package</Text>
            <Text style={styles.tileSub}>Earn on your trip</Text>
          </TouchableOpacity>
        </View>

        {mine.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Your activity</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Activities')} style={styles.seeAll}>
                <Text style={styles.seeAllText}>See all</Text>
                <ChevronRight size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={{ gap: spacing.sm }}>
              {mine.map(({ id, shipment: s, mine: isMine }) => (
                <ActivityItem
                  key={id}
                  origin={s.originCity ?? ''}
                  destination={s.destCity ?? ''}
                  status={s.status}
                  price={`${getCurrencySymbol(s.currency)}${s.price}`}
                  ownerName={isMine ? 'Your delivery' : `${s.sender?.firstName ?? ''} ${s.sender?.lastName ?? ''}`.trim()}
                  onPress={() =>
                    navigation.navigate(s.status === 'OPEN' && !isMine ? 'ShipmentDetail' : 'ActivityDetail', { shipmentId: s.id })
                  }
                />
              ))}
            </View>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Leaving soon</Text>
            <TouchableOpacity onPress={() => navigation.navigate('DeliveriesTab')} style={styles.seeAll}>
              <Text style={styles.seeAllText}>See all</Text>
              <ChevronRight size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          {soon.length > 0 ? (
            <View style={{ gap: spacing.md }}>
              {soon.map((s) => (
                <ShipmentCard key={s.id} shipment={s} onPress={() => navigation.navigate('ShipmentDetail', { shipmentId: s.id })} />
              ))}
            </View>
          ) : (
            !nearby.loading && <Text style={styles.empty}>No open deliveries right now. Check back soon.</Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function merge(sent: Shipment[], carrying: Shipment[]): Mine[] {
  const seen = new Set<string>();
  const out: Mine[] = [];
  const add = (s: Shipment, mine: boolean) => {
    if (seen.has(s.id) || !ACTIVE.has(s.status)) return;
    seen.add(s.id);
    out.push({ id: `${mine ? 'm' : 'c'}-${s.id}`, shipment: s, mine });
  };
  sent.forEach((s) => add(s, true));
  carrying.forEach((s) => add(s, false));
  return out.sort((a, b) => new Date(b.shipment.createdAt).getTime() - new Date(a.shipment.createdAt).getTime());
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl * 2 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md },
  logo: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.xl, letterSpacing: 1, color: colors.textPrimary },
  inbox: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.backgroundSecondary, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 2, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: colors.white, fontSize: 10, fontFamily: typography.fontFamily.bold },
  greeting: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['3xl'], color: colors.textPrimary, marginTop: spacing.sm },
  sub: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textSecondary, marginTop: spacing.xs },
  block: { marginTop: spacing.lg },
  tiles: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  tile: { flex: 1, backgroundColor: colors.backgroundSecondary, borderRadius: borderRadius.xl, padding: spacing.md, gap: spacing.xs, minHeight: 124, justifyContent: 'flex-end' },
  tilePrimary: { backgroundColor: colors.textPrimary },
  tileTitle: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.lg, color: colors.textPrimary, marginTop: spacing.sm },
  tileSub: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  section: { marginTop: spacing.xl },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sectionTitle: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.xl, color: colors.textPrimary },
  seeAll: { flexDirection: 'row', alignItems: 'center' },
  seeAllText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  empty: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textSecondary },
});
