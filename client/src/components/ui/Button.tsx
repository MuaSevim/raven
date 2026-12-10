import { ReactNode } from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import Loader from './Loader';

/**
 * The one button of the app. Pill-shaped, one height scale, one type scale.
 *   primary   black, the single main action on a screen
 *   secondary soft grey, a quieter alternative
 *   outline   bordered, neutral actions (cancel, update)
 *   danger    bordered red, destructive actions
 *   success   green, confirming a completed real-world step
 *   ghost     text only
 */
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'success' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

const HEIGHT: Record<ButtonSize, number> = { sm: 40, md: 48, lg: 56 };

const TONE: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.textPrimary, fg: colors.textInverse },
  secondary: { bg: colors.backgroundSecondary, fg: colors.textPrimary },
  outline: { bg: colors.transparent, fg: colors.textPrimary, border: colors.border },
  danger: { bg: colors.transparent, fg: colors.error, border: colors.error },
  success: { bg: colors.success, fg: colors.white },
  ghost: { bg: colors.transparent, fg: colors.textPrimary },
};

export default function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  disabled = false,
  loading = false,
  style,
  textStyle,
  fullWidth = true,
}: ButtonProps) {
  const tone = TONE[variant];
  const inactive = disabled || loading;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={inactive}
      style={[
        styles.base,
        {
          height: HEIGHT[size],
          backgroundColor: disabled && variant === 'primary' ? colors.backgroundTertiary : tone.bg,
          borderColor: tone.border,
          borderWidth: tone.border ? 1 : 0,
        },
        fullWidth && styles.fullWidth,
        disabled && variant !== 'primary' && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <Loader color={tone.fg} />
      ) : (
        <>
          {icon}
          <Text
            style={[
              styles.text,
              { color: disabled ? colors.textDisabled : tone.fg, fontSize: size === 'sm' ? typography.fontSize.sm : typography.fontSize.base },
              textStyle,
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
  },
  fullWidth: { width: '100%' },
  disabled: { opacity: 0.5 },
  text: { fontFamily: typography.fontFamily.semiBold },
});
