import { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Input, Button, Header, ProgressIndicator } from '../../components/ui';
import { colors, typography, spacing } from '../../theme';
import { RootStackParamList } from '../../navigation';
import { useSignupStore } from '../../store/useSignupStore';
import { authApi } from '../../services/api';

type Props = { navigation: NativeStackNavigationProp<RootStackParamList, 'SignUpStep1'> };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

/** Step 1 of 2: the only things an account really needs. */
export default function SignUpStep1Screen({ navigation }: Props) {
  const { data, updateData } = useSignupStore();
  const [email, setEmail] = useState(data.email);
  const [password, setPassword] = useState(data.password);
  const [emailError, setEmailError] = useState<string>();
  const [checking, setChecking] = useState(false);

  const valid = EMAIL_RE.test(email.trim()) && password.length >= MIN_PASSWORD;

  const next = async () => {
    const clean = email.trim().toLowerCase();
    setChecking(true);
    try {
      const { exists } = await authApi.checkEmail(clean);
      if (exists) {
        setEmailError('This email already has an account. Try signing in.');
        return;
      }
    } catch {
      // Offline check failure should not block; registration re-validates server-side.
    } finally {
      setChecking(false);
    }
    updateData({ email: clean, password });
    navigation.navigate('SignUpStep2');
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Raven" showBack onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <ProgressIndicator totalSteps={2} currentStep={1} />
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Send or carry packages between cities, in minutes.</Text>

          <Input
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              setEmailError(undefined);
            }}
            error={emailError}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <Input
            label="Password"
            placeholder={`At least ${MIN_PASSWORD} characters`}
            value={password}
            onChangeText={setPassword}
            isPassword
            autoCapitalize="none"
            textContentType="newPassword"
          />
        </ScrollView>
        <View style={styles.footer}>
          <Button title="Continue" onPress={next} disabled={!valid} loading={checking} fullWidth />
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
  footer: { padding: spacing.lg },
});
