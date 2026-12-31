import React from 'react';
import { Text, StyleSheet, PressableProps, ActivityIndicator, Pressable, ViewStyle, StyleProp } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';

interface PremiumButtonProps extends Omit<PressableProps, 'style'> {
  title: string;
  loading?: boolean;
  icon?: React.ReactNode;
  /** 'primary' = purple, 'lime' = the website's lime button, 'ghost' = outlined */
  variant?: 'primary' | 'lime' | 'ghost';
  style?: StyleProp<ViewStyle>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// The website's pill button: caps label, solid fill, a small press-down.
export default function PremiumButton({ title, loading, icon, style, disabled, variant = 'primary', onPressIn, onPressOut, ...props }: PremiumButtonProps) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const bg = variant === 'lime' ? colors.l : variant === 'ghost' ? 'transparent' : colors.p;
  const fg = variant === 'lime' ? '#0C0C0C' : variant === 'ghost' ? colors.pt : '#ffffff';

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      onPressIn={(e) => { scale.value = withSpring(0.97, { damping: 18, stiffness: 400 }); onPressIn?.(e); }}
      onPressOut={(e) => { scale.value = withSpring(1, { damping: 14, stiffness: 300 }); onPressOut?.(e); }}
      style={[styles.btn, { backgroundColor: bg, opacity: disabled ? 0.55 : 1 }, variant === 'ghost' && { borderWidth: 1.5, borderColor: colors.pt }, anim, style]}
      {...props}
    >
      {loading ? <ActivityIndicator color={fg} /> : (<>{icon}<Text style={[styles.text, { color: fg }]}>{title}</Text></>)}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 52, paddingHorizontal: 24, borderRadius: 99, gap: 8 },
  text: { fontFamily: 'Unbounded_700Bold', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
});
