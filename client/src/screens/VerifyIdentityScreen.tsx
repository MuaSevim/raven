import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { ArrowLeft, Check, Clock, ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { ReactNode } from 'react';
import { colors, typography, spacing } from '../theme';
import { api } from '../utils/api';
import { invalidateCache } from '../utils/cache';
import { getApiErrorMessage } from '../utils/apiError';
import { uploadVerificationDocument } from '../services/storage';
import { useAuthStore } from '../store/useAuthStore';
import { useVerificationStore } from '../store/useVerificationStore';
import { Button, Loader, PhotoInput } from '../components/ui';
import { Alert } from '../components/ui/Dialog';

/** Big black badge + message: the one "result" look used for submitted / in review / verified. */
function Result({ icon, title, message, onDone }: { icon: ReactNode; title: string; message: string; onDone: () => void }) {
  return (
    <View style={styles.result}>
      <View style={styles.badge}>{icon}</View>
      <Text style={styles.resultTitle}>{title}</Text>
      <Text style={styles.resultText}>{message}</Text>
      <View style={styles.resultAction}>
        <Button title="Done" onPress={onDone} />
      </View>
    </View>
  );
}

/**
 * The single place for identity verification. It always reflects the real status:
 * upload form → "application received" → "in review" → "verified".
 * Done always returns to the screen the user came from.
 */
export default function VerifyIdentityScreen() {
  const navigation = useNavigation<any>();
  const user = useAuthStore((s) => s.user);
  const status = useVerificationStore((s) => s.status);
  const refresh = useVerificationStore((s) => s.refresh);
  const [photo, setPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);

  // Load on focus; keep checking while a review is pending so approval shows up by itself.
  useFocusEffect(
    useCallback(() => {
      invalidateCache('auth:me');
      refresh();
      const timer = setInterval(() => {
        if (useVerificationStore.getState().status === 'pending') {
          invalidateCache('auth:me');
          refresh();
        }
      }, 4000);
      return () => clearInterval(timer);
    }, [refresh]),
  );

  const done = () => navigation.goBack();

  const submit = async () => {
    if (!photo || !user) return;
    setSubmitting(true);
    try {
      const url = await uploadVerificationDocument(user.uid, 'passport', photo);
      await api.auth.submitVerification(url);
      invalidateCache('auth:me');
      await refresh();
      setJustSubmitted(true);
    } catch (err) {
      Alert.alert('Could not submit', getApiErrorMessage(err, 'Please check your connection and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  let body: ReactNode;
  if (justSubmitted) {
    body = (
      <Result
        icon={<Check size={44} color={colors.textInverse} strokeWidth={2.5} />}
        title="Application received"
        message="We are reviewing your passport. You will be able to post and deliver packages as soon as you are approved."
        onDone={done}
      />
    );
  } else if (status === null) {
    body = (
      <View style={styles.center}>
        <Loader size="large" />
      </View>
    );
  } else if (status === 'pending') {
    body = (
      <Result
        icon={<Clock size={40} color={colors.textInverse} strokeWidth={2} />}
        title="In review"
        message="Your passport is being checked. This screen updates by itself, and you can leave it at any time."
        onDone={done}
      />
    );
  } else if (status === 'verified') {
    body = (
      <Result
        icon={<ShieldCheck size={42} color={colors.textInverse} strokeWidth={2} />}
        title="You are verified"
        message="You can post packages, make offers and deliver freely."
        onDone={done}
      />
    );
  } else if (status === 'suspended') {
    body = (
      <Result
        icon={<ShieldAlert size={42} color={colors.textInverse} strokeWidth={2} />}
        title="Account suspended"
        message="Please contact support to restore your account."
        onDone={done}
      />
    );
  } else {
    body = (
      <ScrollView contentContainerStyle={styles.form} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Verify your identity</Text>
        <Text style={styles.subtitle}>
          {status === 'rejected'
            ? 'Your last photo was not accepted. Please upload a clearer one.'
            : 'Upload a photo of your passport once. Then post and deliver freely.'}
        </Text>

        <PhotoInput uri={photo} onChange={setPhoto} aspect={1.5} crop={false} title="Add passport photo" hint="Photo page, all four corners visible" />

        <View style={styles.tips}>
          <Text style={styles.tip}>• Use good light and avoid glare</Text>
          <Text style={styles.tip}>• Your details must be readable</Text>
          <Text style={styles.tip}>• Only our review team sees this document</Text>
        </View>

        <Button title="Submit for review" onPress={submit} disabled={!photo} loading={submitting} size="lg" />
      </ScrollView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={done} hitSlop={10} style={styles.back}>
          <ArrowLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
      {body}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  back: { width: 40, height: 40, justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  form: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.lg },
  title: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['3xl'], color: colors.textPrimary },
  subtitle: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textSecondary, marginTop: -spacing.sm },
  tips: { gap: spacing.xs },
  tip: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  result: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
  badge: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.textPrimary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  resultTitle: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['2xl'], color: colors.textPrimary, textAlign: 'center' },
  resultText: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textSecondary, textAlign: 'center' },
  resultAction: { alignSelf: 'stretch', marginTop: spacing.lg },
});
