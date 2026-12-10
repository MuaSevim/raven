import { View, Text, Image, StyleSheet } from 'react-native';
import { colors, typography } from '../../theme';

interface AvatarProps {
  uri?: string | null;
  name?: string;
  size?: number;
}

/** Profile photo, or the person's initial on a neutral circle when there is none. */
export default function Avatar({ uri, name = '', size = 28 }: AvatarProps) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={[styles.image, box]} />;
  return (
    <View style={[styles.fallback, box]}>
      <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{(name.trim()[0] ?? '?').toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { backgroundColor: colors.backgroundSecondary },
  fallback: { backgroundColor: colors.backgroundTertiary, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: typography.fontFamily.semiBold, color: colors.textSecondary },
});
