import React from 'react';
import { View, Text } from 'react-native';
import { Check } from 'lucide-react-native';
import { colors } from '../../theme';
import { styles } from './ChatScreen.styles';

// ─── Tracking Bar ───────────────────────────────────────────────────────

const STEPS = ['Offer', 'Meet up', 'Ongoing', 'Successful'];

function getActiveStepIndex(status?: string): number {
  switch (status) {
    case 'OPEN':        return 0;
    case 'MATCHED':     return 1;
    case 'HANDED_OVER': return 1;
    case 'ON_WAY':      return 2;
    case 'DELIVERED':   return 3;
    default:            return 0;
  }
}

export function TrackingBar({ status }: { status?: string }) {
  const activeIndex = getActiveStepIndex(status);

  return (
    <View style={styles.trackingContainer}>
      {STEPS.map((label, i) => {
        const isComplete = i < activeIndex;
        const isActive = i === activeIndex;
        const isReached = isComplete || isActive;
        return (
          <React.Fragment key={label}>
            {i > 0 && (
              <View style={[styles.trackingLine, isComplete && styles.trackingLineActive]} />
            )}
            <View style={styles.trackingStep}>
              <View style={[
                styles.trackingDot,
                isReached && styles.trackingDotActive,
              ]}>
                {isComplete && <Check size={7} color={colors.textInverse} strokeWidth={3} />}
              </View>
              <Text style={[
                styles.trackingLabel,
                isReached && styles.trackingLabelActive,
              ]}>{label}</Text>
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}
