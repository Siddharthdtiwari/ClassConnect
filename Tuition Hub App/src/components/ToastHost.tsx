import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { subscribeToast, ToastItem, toast } from '../utils/toast';
import { useTheme } from '../context/ThemeContext';
import { Tap } from './ui';

export default function ToastHost() {
  const [item, setItem] = useState<ToastItem | null>(null);
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  useEffect(() => subscribeToast(setItem), []);
  if (!item) return null;
  const tone = item.kind === 'error' ? '#ef4444' : item.kind === 'success' ? '#10b981' : colors.p;
  const icon = item.kind === 'error' ? 'alert-circle' : item.kind === 'success' ? 'checkmark-circle' : 'information-circle';
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: 76 + Math.max(insets.bottom, 8) }]}>
      <Animated.View key={item.id} entering={FadeInDown.duration(220)} exiting={FadeOutDown.duration(180)}
        style={[styles.toast, { backgroundColor: isDark ? '#1b1b2a' : '#14101f', borderColor: tone }]} accessibilityLiveRegion="polite">
        <Ionicons name={icon as any} size={22} color={tone} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
          {item.message ? <Text style={styles.msg} numberOfLines={3}>{item.message}</Text> : null}
        </View>
        {item.action ? (
          <Tap onPress={item.action.onPress} label={item.action.label} style={[styles.act, { backgroundColor: colors.l }]}>
            <Text style={styles.actText}>{item.action.label}</Text>
          </Tap>
        ) : (
          <Tap onPress={() => toast.dismiss()} label="Dismiss" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginVertical: -8 }}><Ionicons name="close" size={18} color="rgba(255,255,255,0.6)" /></Tap>
        )}
      </Animated.View>
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 200, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingLeft: 14, paddingRight: 10, borderRadius: 16, borderWidth: 1, width: '100%', maxWidth: 520, elevation: 8, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  title: { fontFamily: 'Inter_700Bold', fontSize: 14, color: '#fff' },
  msg: { fontFamily: 'Inter_400Regular', fontSize: 12.5, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  act: { minHeight: 44, paddingHorizontal: 16, borderRadius: 99, justifyContent: 'center' },
  actText: { fontFamily: 'Unbounded_700Bold', fontSize: 11, letterSpacing: 0.6, color: '#0C0C0C', textTransform: 'uppercase' },
});
