import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Pressable, Keyboard, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MailCheck } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { auth } from '../../services/firebaseConfig';
import { api } from '../../utils/api';
import { getApiErrorMessage } from '../../utils/apiError';
import { useAuthStore } from '../../store/useAuthStore';
import { Loader } from '../../components/ui';

const LENGTH = 6;
const RESEND_SECONDS = 30;

const maskEmail = (email: string) => {
  const [name, domain] = email.split('@');
  if (!domain) return email;
  return `${name.slice(0, 2)}${'•'.repeat(Math.max(1, Math.min(name.length - 2, 5)))}@${domain}`;
};

/**
 * Shown right after sign-up (and on every launch until done): enter the 6-digit code we emailed.
 * The code is sent automatically, auto-submits at 6 digits, and can be resent after 30 seconds.
 */
export default function VerifyEmailScreen() {
  const user = useAuthStore((s) => s.user);
  const setEmailVerified = useAuthStore((s) => s.setEmailVerified);
  const signOut = useAuthStore((s) => s.signOut);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const sentOnce = useRef(false);

  const requestCode = useCallback(async () => {
    setSending(true);
    setError(null);
    try {
      await api.auth.sendEmailCode();
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setError(getApiErrorMessage(err, 'We could not send the code. Please try again.'));
      // A "please wait Ns" reply means a code was just sent; keep the timer honest
      setCooldown(RESEND_SECONDS);
    } finally {
      setSending(false);
    }
  }, []);

  // Send once when the screen opens
  useEffect(() => {
    if (sentOnce.current) return;
    sentOnce.current = true;
    requestCode();
  }, [requestCode]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const verify = async (value: string) => {
    setChecking(true);
    setError(null);
    try {
      await api.auth.verifyEmailCode(value);
      Keyboard.dismiss();
      await auth.currentUser?.reload().catch(() => {});
      // Firebase now says verified; this flips the navigator into the app
      setEmailVerified(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not check the code. Please try again.'));
      setCode('');
      inputRef.current?.focus();
    } finally {
      setChecking(false);
    }
  };

  const onChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, LENGTH);
    setCode(digits);
    setError(null);
    if (digits.length === LENGTH && !checking) verify(digits);
  };

  const cells = Array.from({ length: LENGTH }, (_, i) => code[i] ?? '');
  const activeIndex = Math.min(code.length, LENGTH - 1);

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.content}>
          <View style={styles.badge}>
            <MailCheck size={30} color={colors.textInverse} />
          </View>
          <Text style={styles.title}>Check your email</Text>
          <Text style={styles.subtitle}>
            We sent a 6-digit code to{'\n'}
            <Text style={styles.email}>{user?.email ? maskEmail(user.email) : 'your email'}</Text>
          </Text>

          <Pressable style={styles.cells} onPress={() => inputRef.current?.focus()}>
            {cells.map((c, i) => (
              <View key={i} style={[styles.cell, i === activeIndex && !checking && styles.cellActive, error ? styles.cellError : null]}>
                <Text style={styles.cellText}>{c}</Text>
              </View>
            ))}
            <TextInput
              ref={inputRef}
              value={code}
              onChangeText={onChange}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="sms-otp"
              maxLength={LENGTH}
              autoFocus
              caretHidden
              style={styles.hiddenInput}
            />
          </Pressable>

          <View style={styles.status}>
            {checking ? <Loader size="small" /> : error ? <Text style={styles.error}>{error}</Text> : null}
          </View>

          <TouchableOpacity onPress={requestCode} disabled={cooldown > 0 || sending || checking} hitSlop={10}>
            <Text style={[styles.resend, (cooldown > 0 || sending) && styles.resendOff]}>
              {sending ? 'Sending…' : cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </Text>
          </TouchableOpacity>
          <Text style={styles.spam}>Can't find it? Check your spam folder.</Text>
        </View>

        <TouchableOpacity onPress={signOut} style={styles.footer} hitSlop={10}>
          <Text style={styles.footerText}>Use a different account</Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { flex: 1, alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.xl * 2 },
  badge: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.textPrimary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  title: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['3xl'], color: colors.textPrimary },
  subtitle: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm, lineHeight: 22 },
  email: { fontFamily: typography.fontFamily.semiBold, color: colors.textPrimary },
  cells: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  cell: { width: 46, height: 56, borderRadius: borderRadius.lg, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.backgroundSecondary, alignItems: 'center', justifyContent: 'center' },
  cellActive: { borderColor: colors.textPrimary, backgroundColor: colors.background },
  cellError: { borderColor: colors.error },
  cellText: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['2xl'], color: colors.textPrimary },
  hiddenInput: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.01 },
  status: { minHeight: 44, justifyContent: 'center', marginTop: spacing.md },
  error: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.error, textAlign: 'center' },
  resend: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textPrimary },
  resendOff: { color: colors.textTertiary },
  spam: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textTertiary, marginTop: spacing.md },
  footer: { alignItems: 'center', paddingVertical: spacing.lg },
  footerText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textSecondary },
});
