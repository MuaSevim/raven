import { useEffect, useCallback } from 'react';
import { BackHandler } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShipmentStore, isDraftDirty } from '../store/useShipmentStore';
import { Alert } from '../components/ui/Dialog';

/**
 * Guards the "post a delivery" flow. It only asks for confirmation when the user
 * has actually entered something; an untouched flow closes silently.
 * App-driven navigation (publishing, resets) is never intercepted.
 */
export function useExitWarning() {
  const navigation = useNavigation<any>();
  const resetDraft = useShipmentStore((s) => s.resetDraft);

  const leave = useCallback(() => {
    resetDraft();
    navigation.navigate('MainTabs');
  }, [navigation, resetDraft]);

  /** Called by the X button and the hardware back button. */
  const showExitAlert = useCallback(() => {
    if (!isDraftDirty(useShipmentStore.getState().draft)) return leave();
    Alert.alert('Discard this delivery?', 'What you entered so far will be lost.', [
      { text: 'Discard', style: 'destructive', onPress: leave },
      { text: 'Keep editing', style: 'cancel' },
    ]);
  }, [leave]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // Within the flow, plain back moves one step; only guard when leaving would lose data on the first step.
      if (navigation.canGoBack()) return false;
      showExitAlert();
      return true;
    });
    return () => sub.remove();
  }, [navigation, showExitAlert]);

  return { showExitAlert };
}
