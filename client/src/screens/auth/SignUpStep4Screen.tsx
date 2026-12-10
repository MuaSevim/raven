import { useState, useMemo } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, Alert, TextInput, Keyboard } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Check, X, Eye, EyeOff } from 'lucide-react-native';
import { signInWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { auth } from '../../services/firebaseConfig';
import { Input, Button, Header, ProgressIndicator } from '../../components/ui';
import { colors } from '../../theme';
import { RootStackParamList } from '../../navigation';
import { useSignupStore } from '../../store/useSignupStore';
import { authApi } from '../../services/api';
import { actionCodeSettings } from '../../services/actionCodeSettings';
import { styles } from './SignUpStep4Screen.styles';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'SignUpStep4'>;
};

// Email validation
const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Password strength calculation
interface PasswordStrength {
  score: number; // 0-4
  label: string;
  color: string;
}

const calculatePasswordStrength = (password: string): PasswordStrength => {
  let score = 0;

  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score++;

  // Cap at 4
  score = Math.min(score, 4);

  const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
  const colorMap = [colors.error, colors.warning, colors.warning, colors.success, colors.success];

  return {
    score,
    label: labels[score],
    color: colorMap[score],
  };
};

// Password requirements check
interface PasswordRequirement {
  label: string;
  met: boolean;
}

const checkPasswordRequirements = (password: string): PasswordRequirement[] => {
  return [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'Uppercase letter (A-Z)', met: /[A-Z]/.test(password) },
    { label: 'Lowercase letter (a-z)', met: /[a-z]/.test(password) },
    { label: 'Number (0-9)', met: /\d/.test(password) },
    { label: 'Special character (!@#$...)', met: /[!@#$%^&*(),.?":{}|<>]/.test(password) },
  ];
};

// Generate random password
const generatePassword = (): string => {
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const special = '!@#$%^&*';

  let password = '';

  // Ensure at least one of each type
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += special[Math.floor(Math.random() * special.length)];

  // Fill the rest randomly
  const allChars = uppercase + lowercase + numbers + special;
  for (let i = 0; i < 8; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }

  // Shuffle the password
  return password.split('').sort(() => Math.random() - 0.5).join('');
};

export default function SignUpStep4Screen({ navigation }: Props) {
  const { data, updateData, reset } = useSignupStore();

  const [email, setEmail] = useState(data.email);
  const [password, setPassword] = useState(data.password);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false); // Synchronized visibility for both fields
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const getApiErrorMessage = (err: any): string => {
    if (err?.response?.data?.message) {
      if (Array.isArray(err.response.data.message)) {
        return err.response.data.message.join('\n');
      }
      return String(err.response.data.message);
    }
    if (err?.code === 'ERR_NETWORK' || err?.message?.includes('Network')) {
      return 'Unable to reach the server. Please check your connection and backend URL.';
    }
    if (err?.message) {
      return err.message;
    }
    return 'Registration failed. Please try again.';
  };

  const passwordStrength = useMemo(
    () => calculatePasswordStrength(password),
    [password]
  );

  const passwordRequirements = useMemo(
    () => checkPasswordRequirements(password),
    [password]
  );

  // Check if form is valid for enabling Next button
  const isFormValid =
    isValidEmail(email.trim()) &&
    passwordStrength.score >= 2 &&
    password === confirmPassword &&
    confirmPassword.length > 0;

  const validateForm = (): boolean => {
    const newErrors: {
      email?: string;
      password?: string;
      confirmPassword?: string;
    } = {};

    if (!email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!isValidEmail(email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (passwordStrength.score < 2) {
      newErrors.password = 'Please choose a stronger password';
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = async () => {
    if (!validateForm()) return;

    setSubmitError(null);
    Keyboard.dismiss();

    setIsLoading(true);

    try {
      const payload = {
        email: email.trim().toLowerCase(),
        password,
        firstName: data.firstName,
        lastName: data.lastName,
        birthDay: Number(data.birthDay),
        birthMonth: Number(data.birthMonth),
        birthYear: Number(data.birthYear),
        country: data.country,
        countryCode: data.countryCode,
        city: data.city,
      };

      if (!payload.birthDay || !payload.birthMonth || !payload.birthYear) {
        setSubmitError('Birthday is missing. Please go back and complete your birthday details.');
        setIsLoading(false);
        return;
      }

      // Check if email already exists
      const { exists } = await authApi.checkEmail(payload.email);
      if (exists) {
        setErrors({ email: 'This email is already registered' });
        setIsLoading(false);
        return;
      }

      // Register user with backend (creates Firebase Auth + DB user)
      await authApi.register(payload);

      // Sign in — this triggers the auth state listener in navigation.tsx
      // which automatically switches to the EmailVerificationWaiting stack.
      // Do NOT call navigation.navigate() here — that causes a double transition.
      const credential = await signInWithEmailAndPassword(auth, payload.email, password);
      await sendEmailVerification(credential.user, actionCodeSettings);

      // Update local store
      updateData({ email: payload.email, password });
      // navigation is handled by the auth listener — no manual navigate needed
    } catch (err: any) {
      console.error('Registration error:', err);
      const message = getApiErrorMessage(err);
      setSubmitError(message);

      if (err?.response?.status === 409 || /already registered|already exists/i.test(message)) {
        setErrors((prev) => ({ ...prev, email: 'This email is already registered' }));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    Alert.alert(
      'Cancel Sign Up',
      'Are you sure you want to cancel? All your progress will be lost.',
      [
        {
          text: 'Continue Sign Up',
          style: 'cancel',
        },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: () => {
            reset();
            navigation.navigate('SignIn');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerContainer}>
        <Header
          title="Raven"
          showBack
          onBack={() => navigation.goBack()}
        />
        <TouchableOpacity onPress={handleCancel} style={styles.cancelButton}>
          <X size={24} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentInsetAdjustmentBehavior="automatic"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.progressContainer}>
            <ProgressIndicator totalSteps={4} currentStep={4} />
          </View>

          <Text style={styles.title}>Create your account</Text>
          {submitError && <Text style={styles.submitErrorText}>{submitError}</Text>}

          {/* Email Input */}
          <Input
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (submitError) setSubmitError(null);
              if (errors.email) setErrors({ ...errors, email: undefined });
            }}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {/* Password Input with Custom Eye Button */}
          <View style={styles.passwordInputContainer}>
            <Text style={styles.inputLabel}>Password</Text>
            <View style={[
              styles.customInputWrapper,
              errors.password && styles.inputError
            ]}>
              <TextInput
                style={styles.customInput}
                placeholder="Create a strong password"
                placeholderTextColor={colors.placeholder}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (submitError) setSubmitError(null);
                  if (errors.password) setErrors({ ...errors, password: undefined });
                }}
                secureTextEntry={!showPassword}
                textContentType={Platform.OS === 'ios' ? 'oneTimeCode' : 'password'}
                autoComplete="off"
                importantForAutofill="no"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {password.length > 0 && (
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}
                >
                  {showPassword ? (
                    <EyeOff size={20} color={colors.textSecondary} />
                  ) : (
                    <Eye size={20} color={colors.textSecondary} />
                  )}
                </TouchableOpacity>
              )}
            </View>
            {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}
          </View>

          {/* Password Strength Indicator */}
          {password.length > 0 && (
            <View style={styles.strengthContainer}>
              <View style={styles.strengthBars}>
                {[0, 1, 2, 3].map((index) => (
                  <View
                    key={index}
                    style={[
                      styles.strengthBar,
                      {
                        backgroundColor:
                          index < passwordStrength.score
                            ? passwordStrength.color
                            : colors.border,
                      },
                    ]}
                  />
                ))}
              </View>
              <Text
                style={[styles.strengthLabel, { color: passwordStrength.color }]}
              >
                {passwordStrength.label}
              </Text>
            </View>
          )}

          {/* Confirm Password Input with Shared Eye Button */}
          <View style={styles.passwordInputContainer}>
            <Text style={styles.inputLabel}>Confirm Password</Text>
            <View style={[
              styles.customInputWrapper,
              errors.confirmPassword && styles.inputError
            ]}>
              <TextInput
                style={styles.customInput}
                placeholder="Confirm your password"
                placeholderTextColor={colors.placeholder}
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  if (submitError) setSubmitError(null);
                  if (errors.confirmPassword)
                    setErrors({ ...errors, confirmPassword: undefined });
                }}
                secureTextEntry={!showPassword}
                textContentType={Platform.OS === 'ios' ? 'oneTimeCode' : 'password'}
                autoComplete="off"
                importantForAutofill="no"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {confirmPassword.length > 0 && (
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}
                >
                  {showPassword ? (
                    <EyeOff size={20} color={colors.textSecondary} />
                  ) : (
                    <Eye size={20} color={colors.textSecondary} />
                  )}
                </TouchableOpacity>
              )}
            </View>
            {errors.confirmPassword && <Text style={styles.errorText}>{errors.confirmPassword}</Text>}
          </View>

          {/* Password Requirements - Now below confirm password */}
          {password.length > 0 && (
            <View style={styles.requirementsContainer}>
              {passwordRequirements.map((req, index) => (
                <View key={index} style={styles.requirement}>
                  {req.met ? (
                    <Check size={14} color={colors.success} />
                  ) : (
                    <X size={14} color={colors.textTertiary} />
                  )}
                  <Text
                    style={[
                      styles.requirementText,
                      req.met && styles.requirementMet,
                    ]}
                  >
                    {req.label}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Button title="Next" onPress={handleNext} loading={isLoading} disabled={!isFormValid} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
