import { useCallback } from 'react';

import { useNavigation } from '@react-navigation/native';
import { useVerificationStore } from '../store/useVerificationStore';

import { Alert } from '../components/ui/Dialog';
const COPY: Record<string, string> = {
  pending: 'Your documents are being reviewed. We will let you know as soon as you are approved.',
  rejected: 'Your last submission was not accepted. Please upload your passport again.',
  suspended: 'Your account is suspended. Please contact support.',
  default: 'Verify your identity once, then post and accept deliveries freely.',
};

/**
 * Call `requireVerified()` at the START of an action (before any form is filled).
 * Returns true when the user may proceed; otherwise offers a one-tap path to verification.
 */
export function useVerificationGate() {
  const navigation = useNavigation<any>();

  return useCallback(async (): Promise<boolean> => {
    const store = useVerificationStore.getState();
    const status = store.status === 'verified' ? 'verified' : await store.refresh();
    if (status === 'verified') return true;
    // Network failure: let the server enforce it rather than blocking the user.
    if (status === null) return true;

    const canFix = status !== 'suspended';
    Alert.alert(
      'Verify your account first',
      COPY[status] ?? COPY.default,
      canFix
        ? [
            { text: 'Not now', style: 'cancel' },
            { text: status === 'pending' ? 'See status' : 'Verify now', onPress: () => navigation.navigate('VerifyIdentity') },
          ]
        : [{ text: 'OK' }],
    );
    return false;
  }, [navigation]);
}

/** One tap on "+": checks verification first, then opens the first step of the flow. */
export function useStartDelivery() {
  const navigation = useNavigation<any>();
  const requireVerified = useVerificationGate();
  return useCallback(async () => {
    if (await requireVerified()) navigation.navigate('SetRoute');
  }, [navigation, requireVerified]);
}
