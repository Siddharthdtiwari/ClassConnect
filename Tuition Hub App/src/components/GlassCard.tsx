import React from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

interface GlassCardProps extends ViewProps {
  /** kept so existing screens compile; the card no longer blurs what is behind it */
  intensity?: number;
}

// The Tuition Hub card: solid white (a soft dark surface in the dark theme), a thin border and a gentle purple shadow.
// (The name is kept so every screen picks up the new look without edits.)
export default function GlassCard({ children, style, intensity: _intensity, ...props }: GlassCardProps) {
  const { colors, isDark } = useTheme();
  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#ffffff',
          borderColor: colors.b,
          shadowColor: isDark ? '#000000' : '#5d3a9b',
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 18,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
});
