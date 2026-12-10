import { useState, useMemo, useEffect } from 'react';
import { Modal, View, Text, TextInput, FlatList, TouchableOpacity, Pressable, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Search, X, ChevronLeft, ChevronRight, Check } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { COUNTRIES, citiesOf, filterByQuery, Place } from '../../data/places';

interface PlaceSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSelect: (place: Place) => void;
  /** Shows an "Anywhere" row that clears the selection. */
  allowClear?: boolean;
  onClear?: () => void;
  /** A post needs a precise city, so hide the "any city" option. */
  cityOnly?: boolean;
  value?: Place | null;
}

/** Pick a country, then a city. Two taps, both searchable. */
export default function PlaceSheet({ visible, title, onClose, onSelect, allowClear, onClear, cityOnly, value }: PlaceSheetProps) {
  const [country, setCountry] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (visible) {
      setCountry(null);
      setQuery('');
    }
  }, [visible]);

  const rows = useMemo(
    () => filterByQuery(country ? citiesOf(country) : COUNTRIES, query),
    [country, query],
  );

  const pickCountry = (c: string) => {
    setCountry(c);
    setQuery('');
  };
  const finish = (place: Place) => {
    onSelect(place);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <View style={styles.header}>
            {country ? (
              <TouchableOpacity onPress={() => { setCountry(null); setQuery(''); }} hitSlop={10} style={styles.back}>
                <ChevronLeft size={22} color={colors.textPrimary} />
                <Text style={styles.title}>{country}</Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.title}>{title}</Text>
            )}
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <X size={22} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <View style={styles.search}>
            <Search size={18} color={colors.textTertiary} />
            <TextInput
              style={styles.input}
              placeholder={country ? 'Search a city' : 'Search a country'}
              placeholderTextColor={colors.placeholder}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
            />
          </View>

          <FlatList
            data={rows}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(r) => r}
            ListHeaderComponent={
              !country && allowClear ? (
                <TouchableOpacity style={styles.row} onPress={() => { onClear?.(); onClose(); }}>
                  <Text style={[styles.rowText, { color: colors.textSecondary }]}>Anywhere</Text>
                </TouchableOpacity>
              ) : country && !cityOnly ? (
                <TouchableOpacity style={styles.row} onPress={() => finish({ country, city: '' })}>
                  <Text style={styles.rowText}>Any city in {country}</Text>
                </TouchableOpacity>
              ) : undefined
            }
            renderItem={({ item }) =>
              country ? (
                <TouchableOpacity style={styles.row} onPress={() => finish({ country, city: item })}>
                  <Text style={styles.rowText}>{item}</Text>
                  {value?.country === country && value.city === item ? <Check size={18} color={colors.textPrimary} /> : null}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={styles.row} onPress={() => pickCountry(item)}>
                  <Text style={styles.rowText}>{item}</Text>
                  <ChevronRight size={18} color={colors.textTertiary} />
                </TouchableOpacity>
              )
            }
            ListEmptyComponent={<Text style={styles.empty}>No match for “{query}”</Text>}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlay },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    height: '75%',
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md },
  back: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.xl, color: colors.textPrimary },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    height: 48,
    marginBottom: spacing.sm,
  },
  input: { flex: 1, fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textPrimary },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md },
  rowText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.base, color: colors.textPrimary },
  empty: { textAlign: 'center', paddingVertical: spacing.xl, fontFamily: typography.fontFamily.regular, color: colors.textSecondary },
});
