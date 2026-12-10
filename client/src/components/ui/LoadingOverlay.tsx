import { View, StyleSheet } from 'react-native';
import { colors } from '../../theme';
import Loader from './Loader';

/** Blocks the screen with the bird loader while an async action (sign-up, publish, upload) runs. */
export default function LoadingOverlay({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <View style={styles.fill} pointerEvents="auto">
      <Loader size="large" color={colors.textPrimary} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
});
