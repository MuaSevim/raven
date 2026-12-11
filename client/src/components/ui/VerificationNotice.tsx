import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ShieldCheck, Clock, X } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { useVerificationStore } from '../../store/useVerificationStore';

const COPY: Record<string, { title: string; message: string; action?: string }> = {
  unverified: { title: 'Verify your identity', message: 'One quick passport upload to post and deliver.', action: 'Verify' },
  rejected: { title: 'Please try again', message: 'Your last passport photo was not accepted.', action: 'Retry' },
  pending: { title: 'Verification in review', message: 'We will unlock everything once approved.', action: 'Status' },
  suspended: { title: 'Account suspended', message: 'Please contact support.' },
};

/** Home-only banner. Black card, one clear action; only the "in review" state can be closed. */
export default function VerificationNotice({ onDismiss }: { onDismiss?: () => void }) {
  const navigation = useNavigation<any>();
  const status = useVerificationStore((s) => s.status);
  if (!status || status === 'verified') return null;
  const c = COPY[status] ?? COPY.unverified;
  const waiting = status === 'pending';
  const Icon = waiting ? Clock : ShieldCheck;

  return (
    <View style={styles.card}>
      <View style={styles.icon}>
        <Icon size={20} color={colors.textPrimary} />
      </View>
      <View style={styles.body}>
        <Text style={styles.title}>{c.title}</Text>
        <Text style={styles.message}>{c.message}</Text>
      </View>
      {c.action ? (
        <TouchableOpacity style={styles.action} onPress={() => navigation.navigate('VerifyIdentity')} activeOpacity={0.85}>
          <Text style={styles.actionText}>{c.action}</Text>
        </TouchableOpacity>
      ) : null}
      {waiting && onDismiss ? (
        <TouchableOpacity onPress={onDismiss} hitSlop={10}>
          <X size={18} color={colors.textTertiary} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.textPrimary, borderRadius: borderRadius.xl, padding: spacing.md },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textInverse },
  message: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textTertiary },
  action: { height: 36, paddingHorizontal: spacing.md, borderRadius: borderRadius.full, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.sm, color: colors.textPrimary },
});
