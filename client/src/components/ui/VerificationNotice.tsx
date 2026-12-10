import { ShieldAlert } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { colors } from '../../theme';
import { useVerificationStore } from '../../store/useVerificationStore';
import NoticeCard from './NoticeCard';

const COPY: Record<string, { title: string; message: string; action?: string }> = {
  unverified: { title: 'Verify your identity', message: 'Upload your passport once to post and deliver packages.', action: 'Verify now' },
  rejected: { title: 'Verification was not accepted', message: 'Please upload a clear photo of your passport again.', action: 'Try again' },
  pending: { title: 'Verification in review', message: 'We are checking your passport. You will be able to post and deliver once approved.' },
  suspended: { title: 'Account suspended', message: 'Please contact support to restore your account.' },
};

/** Explains the verification dot. Renders nothing when verified or still loading. */
export default function VerificationNotice({ onDismiss }: { onDismiss?: () => void }) {
  const navigation = useNavigation<any>();
  const status = useVerificationStore((s) => s.status);
  if (!status || status === 'verified') return null;
  const c = COPY[status] ?? COPY.unverified;
  return (
    <NoticeCard
      icon={<ShieldAlert size={20} color={colors.warningDark} />}
      title={c.title}
      message={c.message}
      actionLabel={c.action}
      onAction={c.action ? () => navigation.navigate('AccountStatus') : undefined}
      onDismiss={onDismiss}
    />
  );
}
