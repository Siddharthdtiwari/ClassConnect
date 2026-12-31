import React, { useState } from 'react';
import { TextInput, TextInputProps, View, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

interface GlassInputProps extends TextInputProps {
  /** element shown inside the field on the right (for example a show/hide eye) */
  right?: React.ReactNode;
  /** element shown inside the field on the left (an icon) */
  left?: React.ReactNode;
}

// A plain, solid field like the website's: no blur layers (they were slow and flickered on Android).
const GlassInput = React.forwardRef<TextInput, GlassInputProps>(function GlassInput({ style, right, left, onFocus, onBlur, ...props }, ref) {
  const { colors, isDark } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={[styles.wrap, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#ffffff', borderColor: focus ? colors.p : colors.b, borderWidth: focus ? 1.5 : 1 }]}>
      {left ? <View style={styles.side}>{left}</View> : null}
      <TextInput
        ref={ref}
        style={[styles.input, { color: colors.fg }, style]}
        placeholderTextColor={colors.fdd}
        cursorColor={colors.p}
        selectionColor={colors.p}
        onFocus={(e) => { setFocus(true); onFocus?.(e); }}
        onBlur={(e) => { setFocus(false); onBlur?.(e); }}
        {...props}
      />
      {right ? <View style={styles.side}>{right}</View> : null}
    </View>
  );
});
export default GlassInput;

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, marginBottom: 16, minHeight: 52 },
  input: { flex: 1, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, fontFamily: 'Inter_500Medium' },
  side: { paddingHorizontal: 12 },
});
