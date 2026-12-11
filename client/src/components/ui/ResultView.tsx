import { ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography, spacing } from '../../theme';

interface ResultViewProps {
  icon: ReactNode;
  title: string;
  message: string;
  /** Optional details between the message and the actions. */
  children?: ReactNode;
  /** Buttons, stacked at the bottom. */
  actions: ReactNode;
}

/** The one "it worked / here is the state" screen body: black badge, title, message, actions. */
export default function ResultView({ icon, title, message, children, actions }: ResultViewProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.body}>
        <View style={styles.badge}>{icon}</View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>
        {children ? <View style={styles.details}>{children}</View> : null}
      </View>
      <View style={styles.actions}>{actions}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: spacing.xl, paddingBottom: spacing.lg },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  badge: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.textPrimary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  title: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['2xl'], color: colors.textPrimary, textAlign: 'center' },
  message: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textSecondary, textAlign: 'center' },
  details: { alignSelf: 'stretch', marginTop: spacing.md },
  actions: { gap: spacing.sm },
});
