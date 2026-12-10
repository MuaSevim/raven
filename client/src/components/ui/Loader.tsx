import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../../theme';

interface LoaderProps {
  size?: 'small' | 'large' | number;
  color?: string;
}

/**
 * Raven's loader.
 *   size="large" (or a number)  screen-wide: the bird circling a globe, centered by the caller
 *   size="small" (default)      inline (buttons, rows): a plain spinner
 */
export default function Loader({ size = 'small', color = colors.textPrimary }: LoaderProps) {
  if (size === 'small') return <ActivityIndicator size="small" color={color} />;
  const px = typeof size === 'number' ? size : 56;
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={{ width: px, height: px, alignItems: 'center', justifyContent: 'center' }}>
      {/* Globe: circle + meridian */}
      <Svg width={px} height={px} viewBox="0 0 24 24" style={{ position: 'absolute' }}>
        <Circle cx="12" cy="12" r="6" stroke={color} strokeWidth={1.4} fill="none" opacity={0.35} />
        <Path d="M6 12h12M12 6c2.2 2 2.2 10 0 12M12 6c-2.2 2-2.2 10 0 12" stroke={color} strokeWidth={1} fill="none" opacity={0.25} />
      </Svg>
      {/* Bird on an orbit: rotating the whole layer moves it around the globe */}
      <Animated.View style={{ position: 'absolute', width: px, height: px, transform: [{ rotate }] }}>
        <Svg width={px} height={px} viewBox="0 0 24 24">
          <Path d="M12 0.5c-1.6 0.6-3 1.6-3.8 2.8 1.2-0.5 2.3-0.6 3.1-0.2 0.5 0.3 0.7 0.7 0.7 1.2 0.8-0.9 1.9-1.4 3.2-1.5-1.1-0.6-2.1-1.4-3.2-2.3z" fill={color} />
        </Svg>
      </Animated.View>
    </View>
  );
}
