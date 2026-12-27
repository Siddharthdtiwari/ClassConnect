import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';

// ─── Shared building blocks of the Tuition Hub "Portal" design ───

/** Page header: small mono eyebrow, big Unbounded title, optional right-hand element (avatar, add button...). */
export function ScreenHeader({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        {eyebrow ? <Text style={[styles.eyebrow, { color: colors.fdd }]}>{eyebrow}</Text> : null}
        <Text style={[styles.title, { color: colors.fg }]} numberOfLines={2}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

/** Round purple-tinted avatar with an initial (or any child). */
export function Avatar({ label, size = 40 }: { label: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.bg2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: 'Unbounded_700Bold', fontSize: size * 0.36, color: colors.pm }}>{(label || '?').trim().charAt(0).toUpperCase()}</Text>
    </View>
  );
}

/** The purple hero card: one big number, a line of detail, an optional action. */
export function Hero({ label, value, detail, action, children, style }: {
  label: string; value?: string; detail?: string; action?: { label: string; onPress: () => void }; children?: React.ReactNode; style?: ViewStyle;
}) {
  const { colors } = useTheme();
  return (
    <LinearGradient colors={[colors.p, colors.pm]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, style]}>
      <View style={styles.heroDecor} />
      <Text style={styles.heroLabel}>{label}</Text>
      {value ? <Text style={styles.heroValue}>{value}</Text> : null}
      {detail ? <Text style={styles.heroDetail}>{detail}</Text> : null}
      {children}
      {action ? (
        <TouchableOpacity onPress={action.onPress} style={styles.heroAction} accessibilityRole="button">
          <Text style={[styles.heroActionText, { color: colors.pm }]}>{action.label}</Text>
        </TouchableOpacity>
      ) : null}
    </LinearGradient>
  );
}

/** Small number tile for the two-up rows (Attendance 92%, Rank #3...). */
export function StatTile({ label, value, detail, children }: { label: string; value: string; detail?: string; children?: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#ffffff', borderColor: colors.b }]}>
      <Text style={[styles.eyebrow, { color: colors.fdd }]}>{label}</Text>
      <Text style={[styles.tileValue, { color: colors.fg }]}>{value}</Text>
      {detail ? <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 11, color: colors.fdd }}>{detail}</Text> : null}
      {children}
    </View>
  );
}

/** Status pill: paid / due / warn / neutral. */
export function Pill({ text, tone = 'neutral' }: { text: string; tone?: 'ok' | 'due' | 'warn' | 'neutral' }) {
  const { colors, isDark } = useTheme();
  const map = {
    ok: { bg: isDark ? 'rgba(52,211,153,0.15)' : '#d1fae5', fg: isDark ? '#34d399' : '#047857' },
    due: { bg: isDark ? 'rgba(248,113,113,0.15)' : '#fee2e2', fg: isDark ? '#f87171' : '#b91c1c' },
    warn: { bg: isDark ? 'rgba(251,191,36,0.15)' : '#fef3c7', fg: isDark ? '#fbbf24' : '#b45309' },
    neutral: { bg: colors.bg2, fg: colors.pm },
  }[tone];
  return (
    <View style={{ backgroundColor: map.bg, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 9, letterSpacing: 0.6, textTransform: 'uppercase', color: map.fg }}>{text}</Text>
    </View>
  );
}

/** Round purple "+" / action button used in headers. */
export function HeaderButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" activeOpacity={0.85}>
      <LinearGradient colors={[colors.p, colors.pm]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.headerBtn}>
        <Text style={styles.headerBtnText}>{label}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 56, paddingBottom: 12 },
  eyebrow: { fontFamily: 'SpaceMono_400Regular', fontSize: 9, letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { fontFamily: 'Unbounded_900Black', fontSize: 22, marginTop: 2 },
  hero: { marginHorizontal: 16, borderRadius: 22, padding: 18, overflow: 'hidden' },
  heroDecor: { position: 'absolute', top: -44, right: -44, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.12)' },
  heroLabel: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: 'rgba(255,255,255,0.78)' },
  heroValue: { fontFamily: 'Unbounded_900Black', fontSize: 32, color: '#ffffff', marginTop: 6 },
  heroDetail: { fontFamily: 'Inter_500Medium', fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  heroAction: { alignSelf: 'flex-start', marginTop: 14, backgroundColor: '#ffffff', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 9 },
  heroActionText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  tile: { flex: 1, borderWidth: 1, borderRadius: 18, padding: 14, gap: 4 },
  tileValue: { fontFamily: 'Unbounded_900Black', fontSize: 22 },
  headerBtn: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9 },
  headerBtnText: { fontFamily: 'Unbounded_700Bold', fontSize: 11, color: '#ffffff', letterSpacing: 0.5 },
});

/** Round tinted icon button for header actions (add, download, import...). */
export function IconButton({ name, onPress, busy, label }: { name: any; onPress: () => void; busy?: boolean; label: string }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={label}
      style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: colors.bg2, alignItems: 'center', justifyContent: 'center' }}>
      {busy ? <ActivityIndicator size="small" color={colors.pm} /> : <Ionicons name={name} size={20} color={colors.pm} />}
    </TouchableOpacity>
  );
}
