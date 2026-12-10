import { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Keyboard } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { signInWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { auth } from '../../services/firebaseConfig';
import { Input, Button, Header, ProgressIndicator } from '../../components/ui';
import { colors, typography, spacing } from '../../theme';
import { RootStackParamList } from '../../navigation';
import { useSignupStore } from '../../store/useSignupStore';
import { authApi } from '../../services/api';
import { actionCodeSettings } from '../../services/actionCodeSettings';
import { getApiErrorMessage } from '../../utils/apiError';

type Props = { navigation: NativeStackNavigationProp<RootStackParamList, 'SignUpStep2'> };

/** "12071995" -> "12 / 07 / 1995" while typing. */
const formatBirthdate = (raw: string) => {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  const parts = [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean);
  return parts.join(' / ');
};

/** Returns {day, month, year} when valid and the user is at least 18, otherwise an error message. */
const parseBirthdate = (text: string) => {
  const d = text.replace(/\D/g, '');
  if (d.length !== 8) return { error: 'Enter your birthdate as DD / MM / YYYY' };
  const day = Number(d.slice(0, 2));
  const month = Number(d.slice(2, 4));
  const year = Number(d.slice(4, 8));
  const date = new Date(year, month - 1, day);
  const real = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  if (!real || year < 1900) return { error: 'That date does not look right' };
  const now = new Date();
  let age = now.getFullYear() - year;
  if (now < new Date(now.getFullYear(), month - 1, day)) age -= 1;
  if (age < 18) return { error: 'You must be at least 18 to use Raven' };
  return { day, month, year };
};

/** Step 2 of 2: who you are. Creating the account signs you straight into the app. */
export default function SignUpStep2Screen({ navigation }: Props) {
  const { data, reset } = useSignupStore();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birth, setBirth] = useState('');
  const [birthError, setBirthError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [loading, setLoading] = useState(false);

  const valid = firstName.trim().length >= 2 && lastName.trim().length >= 2 && birth.replace(/\D/g, '').length === 8;

  const submit = async () => {
    const parsed = parseBirthdate(birth);
    if ('error' in parsed) return setBirthError(parsed.error);

    Keyboard.dismiss();
    setSubmitError(undefined);
    setLoading(true);
    try {
      await authApi.register({
        email: data.email,
        password: data.password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        birthDay: parsed.day,
        birthMonth: parsed.month,
        birthYear: parsed.year,
      });
      // Signing in flips the navigator into the app; no manual navigation.
      const cred = await signInWithEmailAndPassword(auth, data.email, data.password);
      sendEmailVerification(cred.user, actionCodeSettings).catch(() => {});
      reset();
    } catch (err: any) {
      setSubmitError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Raven" showBack onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <ProgressIndicator totalSteps={2} currentStep={2} />
          <Text style={styles.title}>About you</Text>
          <Text style={styles.subtitle}>Use your name as it appears on your passport.</Text>

          <Input label="First name" value={firstName} onChangeText={setFirstName} autoCapitalize="words" textContentType="givenName" />
          <Input label="Last name" value={lastName} onChangeText={setLastName} autoCapitalize="words" textContentType="familyName" />
          <Input
            label="Birthdate"
            placeholder="DD / MM / YYYY"
            value={birth}
            onChangeText={(t) => {
              setBirth(formatBirthdate(t));
              setBirthError(undefined);
            }}
            keyboardType="number-pad"
            maxLength={14}
            error={birthError}
          />
          {submitError ? <Text style={styles.error}>{submitError}</Text> : null}
        </ScrollView>
        <View style={styles.footer}>
          <Button title="Create account" onPress={submit} disabled={!valid} loading={loading} fullWidth />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, gap: spacing.md },
  title: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['2xl'], color: colors.textPrimary, marginTop: spacing.lg },
  subtitle: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textSecondary, marginBottom: spacing.md },
  error: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.error },
  footer: { padding: spacing.lg },
});
