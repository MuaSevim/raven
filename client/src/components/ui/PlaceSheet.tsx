import { useState, useMemo, useEffect } from 'react';
import { Modal, View, Text, TextInput, FlatList, TouchableOpacity, Pressable, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { MapPin, Search, X } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { searchPlaces, placeLabel, Place } from '../../data/places';

interface PlaceSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSelect: (place: Place) => void;
  /** Shows an "Anywhere" row that clears the selection. */
  allowClear?: boolean;
  /** Only offer cities (a post needs a precise place). */
  cityOnly?: boolean;
  onClear?: () => void;
}

/** One search box, one list: type a city or country, tap it. */
export default function PlaceSheet({ visible, title, onClose, onSelect, allowClear, cityOnly, onClear }: PlaceSheetProps) {
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (visible) setQuery('');
  }, [visible]);
  const results = useMemo(() => searchPlaces(query, 40, cityOnly), [query, cityOnly]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <X size={22} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <View style={styles.search}>
            <Search size={18} color={colors.textTertiary} />
            <TextInput
              style={styles.input}
              placeholder="Search a city or country"
              placeholderTextColor={colors.placeholder}
              value={query}
              onChangeText={setQuery}
              autoFocus
              autoCorrect={false}
            />
          </View>

          <FlatList
            data={results}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(p) => `${p.country}|${p.city}`}
            ListHeaderComponent={
              allowClear ? (
                <TouchableOpacity style={styles.row} onPress={() => { onClear?.(); onClose(); }}>
                  <MapPin size={18} color={colors.textPrimary} />
                  <Text style={styles.rowText}>Anywhere</Text>
                </TouchableOpacity>
              ) : undefined
            }
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.row} onPress={() => { onSelect(item); onClose(); }}>
                <MapPin size={18} color={colors.textTertiary} />
                <Text style={styles.rowText}>{item.city ? item.city : `All of ${item.country}`}</Text>
                {item.city ? <Text style={styles.rowSub}>{item.country}</Text> : null}
              </TouchableOpacity>
            )}
            ListEmptyComponent={<Text style={styles.empty}>No match for “{query}”</Text>}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export { placeLabel };

const styles = StyleSheet.create({
  overlay: { ...({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const), backgroundColor: colors.overlay },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    maxHeight: '85%',
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md },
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
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  rowText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.base, color: colors.textPrimary },
  rowSub: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textTertiary, marginLeft: 'auto' },
  empty: { textAlign: 'center', paddingVertical: spacing.xl, fontFamily: typography.fontFamily.regular, color: colors.textSecondary },
});
