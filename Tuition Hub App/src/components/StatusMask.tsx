import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';

// A solid strip behind the phone's clock and battery, so scrolling content never shows through them.
export default function StatusMask() {
  const { top } = useSafeAreaInsets();
  const { colors } = useTheme();
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top, backgroundColor: colors.bg, zIndex: 90 }} />;
}
