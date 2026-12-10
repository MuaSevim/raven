import { View, Text, StyleSheet } from 'react-native';
import { statusTone, VERIFICATION_LABEL } from '../../theme/status';
import { typography, spacing, borderRadius } from '../../theme';

/** Small pill showing a verification state, coloured from the shared status palette. */
export default function StatusChip({ status }: { status: string }) {
  const tone = statusTone(status);
  return (
    <View style={[styles.chip, { backgroundColor: tone.bg }]}>
      <Text style={[styles.text, { color: tone.fg }]}>{VERIFICATION_LABEL[status] ?? status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: borderRadius.full },
  text: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.xs },
});
