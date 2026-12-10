import { ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';

interface NoticeCardProps {
  icon?: ReactNode;
  title: string;
  message?: string;
  /** Primary action, shown as a text link at the bottom. */
  actionLabel?: string;
  onAction?: () => void;
  /** When provided, shows a close button (use for non-obligatory notices). */
  onDismiss?: () => void;
  tone?: 'warning' | 'info';
}

/**
 * The one way to tell the user "this needs your attention, and here is why".
 * Any tab that shows an indicator dot must show a NoticeCard explaining it.
 */
export default function NoticeCard({ icon, title, message, actionLabel, onAction, onDismiss, tone = 'warning' }: NoticeCardProps) {
  const bg = tone === 'warning' ? colors.warningLight : colors.accentLight;
  const fg = tone === 'warning' ? colors.warningDark : colors.accent;
  return (
    <View style={[styles.card, { backgroundColor: bg }]}>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
        {message ? <Text style={styles.message}>{message}</Text> : null}
        {actionLabel && onAction ? (
          <TouchableOpacity onPress={onAction} hitSlop={8} style={styles.action}>
            <Text style={[styles.actionText, { color: fg }]}>{actionLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {onDismiss ? (
        <TouchableOpacity onPress={onDismiss} hitSlop={10} style={styles.close}>
          <X size={18} color={colors.textSecondary} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', borderRadius: borderRadius.xl, padding: spacing.md, gap: spacing.sm },
  icon: { paddingTop: 2 },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base },
  message: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  action: { marginTop: spacing.xs, alignSelf: 'flex-start' },
  actionText: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.sm },
  close: { padding: 2 },
});
