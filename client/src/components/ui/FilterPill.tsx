import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronDown, X } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';

interface FilterPillProps {
  label: string;
  /** When set the filter is active: the pill turns black and shows the value. */
  value?: string | null;
  onPress: () => void;
  onClear?: () => void;
}

/** A filter control that reads as a chip: grey when idle, black with its value when active. */
export default function FilterPill({ label, value, onPress, onClear }: FilterPillProps) {
  const active = Boolean(value);
  return (
    <TouchableOpacity style={[styles.pill, active && styles.pillActive]} onPress={onPress} activeOpacity={0.8}>
      <Text style={[styles.text, active && styles.textActive]} numberOfLines={1}>
        {active ? `${label}: ${value}` : label}
      </Text>
      {active && onClear ? (
        <TouchableOpacity onPress={onClear} hitSlop={10}>
          <X size={14} color={colors.textInverse} />
        </TouchableOpacity>
      ) : (
        <ChevronDown size={14} color={active ? colors.textInverse : colors.textSecondary} />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundSecondary,
  },
  pillActive: { backgroundColor: colors.textPrimary },
  text: { maxWidth: 170, fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textPrimary },
  textActive: { color: colors.textInverse },
});
