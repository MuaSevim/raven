import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Keyboard } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { signInWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { auth } from '../../services/firebaseConfig';
import { Input, Button, Header, ProgressIndicator, PlaceSheet, LoadingOverlay } from '../../components/ui';
import { MapPin, ChevronDown } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import type { Place } from '../../data/places';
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
  const [place, setPlace] = useState<Place | null>(null);
  const [pickingPlace, setPickingPlace] = useState(false);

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
        country: place?.country,
        city: place?.city || undefined,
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
          <View style={{ gap: spacing.xs }}>
            <Text style={styles.fieldLabel}>Where are you based? <Text style={styles.optional}>(optional)</Text></Text>
            <TouchableOpacity style={styles.placeField} onPress={() => setPickingPlace(true)} activeOpacity={0.8}>
              <MapPin size={18} color={colors.textTertiary} />
              <Text style={[styles.placeText, !place && { color: colors.placeholder }]}>
                {place ? (place.city ? `${place.city}, ${place.country}` : place.country) : 'Search a city'}
              </Text>
              <ChevronDown size={18} color={colors.textTertiary} />
            </TouchableOpacity>
            <Text style={styles.hint}>We use this to show deliveries near you first.</Text>
          </View>
          {submitError ? <Text style={styles.error}>{submitError}</Text> : null}
        </ScrollView>
        <View style={styles.footer}>
          <Button title="Create account" onPress={submit} disabled={!valid} fullWidth />
        </View>
      </KeyboardAvoidingView>
      <PlaceSheet
        visible={pickingPlace}
        title="Where are you based?"
        allowClear
        onClear={() => setPlace(null)}
        onSelect={setPlace}
        onClose={() => setPickingPlace(false)}
      />
      <LoadingOverlay visible={loading} />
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
  fieldLabel: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textPrimary },
  optional: { fontFamily: typography.fontFamily.regular, color: colors.textTertiary },
  placeField: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.backgroundSecondary, borderRadius: borderRadius.lg, paddingHorizontal: spacing.md, height: 52 },
  placeText: { flex: 1, fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textPrimary },
  hint: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.xs, color: colors.textTertiary },
});
