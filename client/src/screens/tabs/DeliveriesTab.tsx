import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { View, Text, FlatList, ScrollView, TouchableOpacity, RefreshControl, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Plus, Minus, Check, PackageSearch } from 'lucide-react-native';
import { api } from '../../utils/api';
import type { Shipment } from '../../types/api';
import { colors, typography, spacing } from '../../theme';
import { ShipmentCard } from '../../components/shipment/ShipmentCard';
import { FilterPill, ChipGroup, PlaceSheet, Sheet, Button, Loader } from '../../components/ui';
import { useAuthStore } from '../../store/useAuthStore';
import { useCachedLoad } from '../../hooks/useCachedLoad';
import { useStartDelivery } from '../../hooks/useVerificationGate';
import type { Place } from '../../data/places';
import { placeLabel } from '../../data/places';

const PAGE = 6;
type Sort = 'date' | 'price' | 'newest';
const SORTS: { value: Sort; label: string }[] = [
  { value: 'date', label: 'Soonest' },
  { value: 'price', label: 'Highest pay' },
  { value: 'newest', label: 'Newest' },
];

const WEIGHT_PRESETS = [1, 2, 5, 10, 15, 20];

export default function DeliveriesTab() {
  const navigation = useNavigation<any>();
  const user = useAuthStore((s) => s.user);
  const startDelivery = useStartDelivery();

  const [from, setFrom] = useState<Place | null>(null);
  const [to, setTo] = useState<Place | null>(null);
  const [sort, setSort] = useState<Sort>('date');
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);
  const [maxWeight, setMaxWeight] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'weight' | 'sort' | null>(null);
  const [weightDraft, setWeightDraft] = useState(5);

  // Start from the user's home country when they told us where they are based
  useEffect(() => {
    const known = api.auth.peekMe?.();
    if (known?.country) setFrom({ country: known.country, city: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = useMemo(
    () => ({
      originCountry: from?.country,
      originCity: from?.city,
      destCountry: to?.country,
      destCity: to?.city,
      maxWeight: maxWeight ?? undefined,
      sort,
      take: PAGE,
    }),
    [from, to, sort, maxWeight],
  );
  const queryKey = JSON.stringify(search);

  const { data, loading, refreshing, refresh } = useCachedLoad(
    () => api.shipments.peekAvailable(search),
    () => api.shipments.getAvailableShipments(search),
    [queryKey],
  );

  // Further pages are appended here; reset whenever the search changes
  const [more, setMore] = useState<Shipment[]>([]);
  const [exhausted, setExhausted] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const busy = useRef(false);
  useEffect(() => {
    setMore([]);
    setExhausted(false);
  }, [queryKey]);

  const firstPage = data?.data ?? [];
  const raw = [...firstPage, ...more];
  const items = raw.filter((s) => s.sender?.id !== user?.uid);

  const loadMore = useCallback(async () => {
    if (busy.current || exhausted || firstPage.length < PAGE) return;
    busy.current = true;
    setLoadingMore(true);
    try {
      const res = await api.shipments.getAvailableShipments({ ...search, skip: raw.length });
      const next = res.data ?? [];
      setMore((m) => [...m, ...next]);
      if (next.length < PAGE) setExhausted(true);
    } catch {
      /* the list stays as is; pull to refresh retries */
    } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  }, [exhausted, firstPage.length, raw.length, search]);

  const hasFilters = Boolean(from || to || maxWeight);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Deliveries</Text>
        <TouchableOpacity style={styles.addButton} onPress={startDelivery} activeOpacity={0.85} accessibilityLabel="Post a delivery">
          <Plus size={22} color={colors.textInverse} />
        </TouchableOpacity>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          <FilterPill label="From" value={from ? placeLabel(from) : null} onPress={() => setPicker('from')} onClear={() => setFrom(null)} />
          <FilterPill label="To" value={to ? placeLabel(to) : null} onPress={() => setPicker('to')} onClear={() => setTo(null)} />
          <FilterPill
            label="Up to"
            value={maxWeight ? `${maxWeight} kg` : null}
            onPress={() => { setWeightDraft(maxWeight ?? 5); setSheet('weight'); }}
            onClear={() => setMaxWeight(null)}
          />
          <FilterPill label="Sort" value={SORTS.find((x) => x.value === sort)?.label} onPress={() => setSheet('sort')} />
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <Loader size="large" color={colors.textPrimary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => (
            <ShipmentCard shipment={item} onPress={() => navigation.navigate('ShipmentDetail', { shipmentId: item.id })} />
          )}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.textPrimary} />}
          ListFooterComponent={loadingMore ? <View style={styles.footer}><Loader size="small" color={colors.textSecondary} /></View> : <View style={{ height: spacing.xl }} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <PackageSearch size={40} color={colors.textTertiary} strokeWidth={1.5} />
              <Text style={styles.emptyTitle}>{hasFilters ? 'No deliveries on this route' : 'No open deliveries yet'}</Text>
              <Text style={styles.emptyText}>
                {hasFilters ? 'Try a different city, or look everywhere.' : 'Be the first to post one.'}
              </Text>
              {hasFilters ? (
                <Button title="Show everything" variant="outline" size="md" fullWidth={false} onPress={() => { setFrom(null); setTo(null); setMaxWeight(null); }} />
              ) : (
                <Button title="Post a delivery" size="md" fullWidth={false} onPress={startDelivery} />
              )}
            </View>
          }
        />
      )}

      <PlaceSheet
        visible={picker !== null}
        title={picker === 'from' ? 'Leaving from' : 'Going to'}
        allowClear
        onClear={() => (picker === 'from' ? setFrom(null) : setTo(null))}
        value={picker === 'from' ? from : to}
        onSelect={(p) => (picker === 'from' ? setFrom(p) : setTo(p))}
        onClose={() => setPicker(null)}
      />

      <Sheet visible={sheet === 'weight'} title="Maximum weight" onClose={() => setSheet(null)}>
        <View style={styles.stepper}>
          <TouchableOpacity style={styles.stepBtn} onPress={() => setWeightDraft((w) => Math.max(1, w - 1))}>
            <Minus size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.stepValue}>{weightDraft} kg</Text>
          <TouchableOpacity style={styles.stepBtn} onPress={() => setWeightDraft((w) => Math.min(50, w + 1))}>
            <Plus size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
        <ChipGroup options={WEIGHT_PRESETS.map((w) => ({ value: w, label: `${w} kg` }))} value={weightDraft} onChange={setWeightDraft} />
        <Text style={styles.sheetHint}>Show packages that weigh up to this much.</Text>
        <Button title="Apply" onPress={() => { setMaxWeight(weightDraft); setSheet(null); }} />
        {maxWeight ? <Button title="Any weight" variant="ghost" onPress={() => { setMaxWeight(null); setSheet(null); }} /> : null}
      </Sheet>

      <Sheet visible={sheet === 'sort'} title="Sort by" onClose={() => setSheet(null)}>
        {SORTS.map((o) => (
          <TouchableOpacity key={o.value} style={styles.sortRowItem} onPress={() => { setSort(o.value); setSheet(null); }}>
            <Text style={styles.sortText}>{o.label}</Text>
            {sort === o.value ? <Check size={20} color={colors.textPrimary} /> : null}
          </TouchableOpacity>
        ))}
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  title: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['3xl'], color: colors.textPrimary },
  addButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.textPrimary, alignItems: 'center', justifyContent: 'center' },
  filters: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  stepBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.backgroundSecondary, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 110, textAlign: 'center', fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['3xl'], color: colors.textPrimary },
  sheetHint: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary, textAlign: 'center' },
  sortRowItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md },
  sortText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingVertical: spacing.lg, alignItems: 'center' },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl * 2 },
  emptyTitle: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  emptyText: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textSecondary, marginBottom: spacing.sm },
});
