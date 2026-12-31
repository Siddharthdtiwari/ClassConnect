import React from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

interface GlassCardProps extends ViewProps {
  /** kept so existing screens compile */
  intensity?: number;
}

// The Tuition Hub card, same as the website: a solid surface, a hairline border and square-ish corners (no blur, no glow).
// The component keeps its old name so every screen picks up the look without edits.
export default function GlassCard({ children, style, intensity: _intensity, ...props }: GlassCardProps) {
  const { colors, isDark } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.b }, !isDark && styles.lift, style]} {...props}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 16, borderWidth: 1 },
  lift: { shadowColor: '#2a1a55', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 1 },
});
