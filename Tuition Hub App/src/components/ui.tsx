import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ViewStyle, ActivityIndicator, StyleProp, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSpring, Easing } from 'react-native-reanimated';
import { useRouter, usePathname } from 'expo-router';
import { useTheme } from '../context/ThemeContext';

// ─── Shared building blocks of the Tuition Hub design (same language as the website) ───
// Heavy Unbounded headlines with the last word in purple, small mono labels, solid cards, lime for the one thing to tap.

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Wrap anything that taps: it dips slightly when pressed. */
export function Tap({ children, onPress, style, disabled, label, role = 'button' }: {
  children: React.ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; disabled?: boolean; label?: string; role?: 'button' | 'link';
}) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AnimatedPressable
      accessibilityRole={role}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => { s.value = withSpring(0.97, { damping: 18, stiffness: 400 }); }}
      onPressOut={() => { s.value = withSpring(1, { damping: 14, stiffness: 300 }); }}
      style={[a, style]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Fades and lifts its content in. Give each block a bigger `index` to stagger them. */
export function Reveal({ children, index = 0, style }: { children: React.ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  return <Animated.View entering={FadeInDown.duration(380).delay(Math.min(index, 8) * 55)} style={style}>{children}</Animated.View>;
}

/** Page header: small mono label, big Unbounded title (last word in purple, like the website), optional right-hand element. */
export function ScreenHeader({ eyebrow, title, right, accent }: { eyebrow?: string; title: string; right?: React.ReactNode; accent?: string }) {
  const { colors } = useTheme();
  const words = title.trim().split(/\s+/);
  const accentText = accent !== undefined ? accent : words.length > 1 ? words[words.length - 1] : '';
  const lead = accentText && title.endsWith(accentText) ? title.slice(0, title.length - accentText.length).trimEnd() : title;
  const router = useRouter();
  const path = usePathname();
  // Screens reached from the More tab (not tabs themselves) get a back arrow.
  const isSub = /\/(students|leaderboard|timetable|content|solutions|profile|batches|teachers|syllabus|reports|bulk_attendance|bulk_fees|money|attendance_detail|take_test|bulk_tests|bulk_students|notices)$/.test(path || '');
  return (
    <View style={styles.header}>
      {isSub && router.canGoBack() ? (
        <Tap onPress={() => router.back()} label="Go back" style={{ width: 44, height: 44, marginLeft: -8, marginRight: 4, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="arrow-back" size={22} color={colors.fg} />
        </Tap>
      ) : null}
      <View style={{ flex: 1, paddingRight: 12 }}>
        {eyebrow ? <Text style={[styles.eyebrow, { color: colors.fdd }]}>{eyebrow}</Text> : null}
        <Text style={[styles.title, { color: colors.fg }]} numberOfLines={2} accessibilityRole="header">
          {lead}{accentText && lead ? ' ' : ''}{accentText ? <Text style={{ color: colors.pt }}>{accentText}</Text> : null}
        </Text>
      </View>
      {right}
    </View>
  );
}

/** Round avatar with an initial. */
export function Avatar({ label, size = 40 }: { label: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.p, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: 'Unbounded_700Bold', fontSize: size * 0.34, color: '#ffffff' }} numberOfLines={1}>{(label || '?').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase() || '?'}</Text>
    </View>
  );
}

/** The purple banner (the website's "Welcome Back" banner): lime mono label, one big number, one lime action. */
export function Hero({ label, value, detail, action, children, style }: {
  label: string; value?: string; detail?: string; action?: { label: string; onPress: () => void }; children?: React.ReactNode; style?: ViewStyle;
}) {
  const { colors } = useTheme();
  return (
    <LinearGradient colors={[colors.p, '#4a2a8a']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, style]}>
      <View style={styles.ringA} />
      <View style={styles.ringB} />
      <Text style={[styles.heroLabel, { color: colors.l }]}>{label}</Text>
      {value ? <Text style={styles.heroValue} adjustsFontSizeToFit minimumFontScale={0.6} numberOfLines={1}>{value}</Text> : null}
      {detail ? <Text style={styles.heroDetail}>{detail}</Text> : null}
      {children}
      {action ? (
        <Tap onPress={action.onPress} style={[styles.heroAction, { backgroundColor: colors.l }]} label={action.label}>
          <Text style={styles.heroActionText}>{action.label}</Text>
          <Ionicons name="arrow-forward" size={14} color="#0C0C0C" />
        </Tap>
      ) : null}
    </LinearGradient>
  );
}

/** Number tile for the two-up rows (Attendance 92%, Rank #3...). */
export function StatTile({ label, value, detail, icon, children }: { label: string; value: string; detail?: string; icon?: keyof typeof Ionicons.glyphMap; children?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.b }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[styles.eyebrow, { color: colors.fdd }]}>{label}</Text>
        {icon ? <Ionicons name={icon} size={16} color={colors.pt} /> : null}
      </View>
      <Text style={[styles.tileValue, { color: colors.fg }]} adjustsFontSizeToFit minimumFontScale={0.6} numberOfLines={1}>{value}</Text>
      {detail ? <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 11, color: colors.fdd }}>{detail}</Text> : null}
      {children}
    </View>
  );
}

/** Status pill: paid / due / warn / lime / neutral. */
export function Pill({ text, tone = 'neutral' }: { text: string; tone?: 'ok' | 'due' | 'warn' | 'lime' | 'neutral' }) {
  const { colors, isDark } = useTheme();
  const map = {
    ok: { bg: isDark ? 'rgba(52,211,153,0.15)' : '#d1fae5', fg: isDark ? '#34d399' : '#047857' },
    due: { bg: isDark ? 'rgba(248,113,113,0.15)' : '#fee2e2', fg: isDark ? '#f87171' : '#b91c1c' },
    warn: { bg: isDark ? 'rgba(251,191,36,0.15)' : '#fef3c7', fg: isDark ? '#fbbf24' : '#92400e' },
    lime: { bg: colors.l, fg: '#0C0C0C' },
    neutral: { bg: colors.bg2, fg: colors.pt },
  }[tone];
  return (
    <View style={{ backgroundColor: map.bg, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 9, letterSpacing: 0.6, textTransform: 'uppercase', color: map.fg }}>{text}</Text>
    </View>
  );
}

/** Small purple pill button for header actions (+ Add). */
export function HeaderButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Tap onPress={onPress} label={label} style={[styles.headerBtn, { backgroundColor: colors.p }]}>
      <Text style={styles.headerBtnText}>{label}</Text>
    </Tap>
  );
}

/** Round tinted icon button for header actions (add, download, import...). */
export function IconButton({ name, onPress, busy, label }: { name: any; onPress: () => void; busy?: boolean; label: string }) {
  const { colors } = useTheme();
  return (
    <Tap onPress={onPress} disabled={busy} label={label} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.b, alignItems: 'center', justifyContent: 'center' }}>
      {busy ? <ActivityIndicator size="small" color={colors.pt} /> : <Ionicons name={name} size={19} color={colors.pt} />}
    </Tap>
  );
}


/** A row of sort chips: "SORT  Name  Number  Newest ..." */
export function SortChips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { key: T; label: string }[] }) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 12 }} contentContainerStyle={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Ionicons name="swap-vertical" size={14} color={colors.fdd} />
        <Text style={[styles.eyebrow, { color: colors.fdd }]}>Sort</Text>
      </View>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Tap key={o.key} onPress={() => onChange(o.key)} label={`Sort by ${o.label}`} style={{ paddingHorizontal: 12, minHeight: 34, borderRadius: 99, justifyContent: 'center', backgroundColor: on ? colors.p : 'transparent', borderWidth: 1, borderColor: on ? colors.p : colors.b }}>
            <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 12, color: on ? '#fff' : colors.fd }}>{o.label}</Text>
          </Tap>
        );
      })}
    </ScrollView>
  );
}


/** A row of outlined pill actions under a header ("Bulk entry", "Full grid"...). */
export function ActionRow({ items }: { items: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }[] }) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 14 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
      {items.map((it) => (
        <Tap key={it.label} onPress={it.onPress} label={it.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, minHeight: 40, borderRadius: 99, borderWidth: 1, borderColor: colors.b, backgroundColor: colors.card }}>
          <Ionicons name={it.icon} size={16} color={colors.pt} />
          <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 11, letterSpacing: 0.8, color: colors.fg, textTransform: 'uppercase' }}>{it.label}</Text>
        </Tap>
      ))}
    </ScrollView>
  );
}

/** Section heading inside a screen. */
export function SectionTitle({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionTitle, { color: colors.fg }]}>{title}</Text>
      {action ? <Tap onPress={action.onPress} label={action.label}><Text style={[styles.sectionAction, { color: colors.pt }]}>{action.label}</Text></Tap> : null}
    </View>
  );
}

/** A grey block that pulses while data loads (use instead of a spinner). */
export function Skeleton({ width = '100%', height = 16, radius = 8, style }: { width?: number | string; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { colors, isDark } = useTheme();
  const o = useSharedValue(0.55);
  useEffect(() => { o.value = withRepeat(withTiming(1, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true); }, []);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width: width as any, height, borderRadius: radius, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.bg2 }, a, style]} />;
}

/** Placeholder shaped like a typical screen: a banner, two tiles, a few rows. */
export function ScreenSkeleton({ rows = 4 }: { rows?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ paddingTop: 56, paddingHorizontal: 16, gap: 14 }} accessibilityLabel="Loading" accessibilityRole="progressbar">
      <View style={{ gap: 8 }}><Skeleton width={90} height={10} /><Skeleton width={190} height={26} radius={10} /></View>
      <Skeleton height={150} radius={22} />
      <View style={{ flexDirection: 'row', gap: 12 }}><Skeleton height={88} radius={16} style={{ flex: 1 }} /><Skeleton height={88} radius={16} style={{ flex: 1 }} /></View>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.b, backgroundColor: colors.card }}>
          <Skeleton width={42} height={42} radius={14} />
          <View style={{ flex: 1, gap: 8 }}><Skeleton width="60%" height={13} /><Skeleton width="35%" height={10} /></View>
        </View>
      ))}
    </View>
  );
}

/** Centered empty-state: an icon, a line, an optional hint. */
export function EmptyState({ icon = 'file-tray-outline', title, hint }: { icon?: keyof typeof Ionicons.glyphMap; title: string; hint?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 8 }}>
      <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: colors.bg2, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
        <Ionicons name={icon} size={28} color={colors.pt} />
      </View>
      <Text style={{ fontFamily: 'Unbounded_700Bold', fontSize: 14, color: colors.fg, textAlign: 'center' }}>{title}</Text>
      {hint ? <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 13, color: colors.fdd, textAlign: 'center' }}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 56, paddingBottom: 14 },
  eyebrow: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { fontFamily: 'Unbounded_900Black', fontSize: 24, marginTop: 3, lineHeight: 31 },
  hero: { marginHorizontal: 16, borderRadius: 22, padding: 20, overflow: 'hidden' },
  ringA: { position: 'absolute', top: -70, right: -50, width: 200, height: 200, borderRadius: 100, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  ringB: { position: 'absolute', top: -30, right: -10, width: 120, height: 120, borderRadius: 60, borderWidth: 1, borderColor: 'rgba(189,224,69,0.35)' },
  heroLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 1.6, textTransform: 'uppercase' },
  heroValue: { fontFamily: 'Unbounded_900Black', fontSize: 36, color: '#ffffff', marginTop: 8 },
  heroDetail: { fontFamily: 'Inter_500Medium', fontSize: 13, color: 'rgba(255,255,255,0.82)', marginTop: 4 },
  heroAction: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, borderRadius: 99, paddingHorizontal: 18, minHeight: 44 },
  heroActionText: { fontFamily: 'Unbounded_700Bold', fontSize: 11, letterSpacing: 0.6, color: '#0C0C0C', textTransform: 'uppercase' },
  tile: { flex: 1, borderWidth: 1, borderRadius: 16, padding: 14, gap: 6 },
  tileValue: { fontFamily: 'Unbounded_900Black', fontSize: 24 },
  headerBtn: { borderRadius: 99, paddingHorizontal: 16, minHeight: 42, justifyContent: 'center' },
  headerBtnText: { fontFamily: 'Unbounded_700Bold', fontSize: 11, color: '#ffffff', letterSpacing: 0.5 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 20, marginTop: 24, marginBottom: 10 },
  sectionTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 15 },
  sectionAction: { fontFamily: 'SpaceMono_700Bold', fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase' },
});

/** A small icon action on a list row (edit, delete...). Always a 44x44 target with a spoken label. */
export function RowIcon({ name, onPress, label, color, size = 20 }: { name: any; onPress: () => void; label: string; color?: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <Tap onPress={onPress} label={label} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size} color={color || colors.fdd} />
    </Tap>
  );
}

/** Shown above a table that scrolls sideways, so nobody thinks the missing columns do not exist. */
export function ScrollHint({ text = 'Swipe sideways to see all columns' }: { text?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingTop: 8 }}>
      <Ionicons name="swap-horizontal" size={14} color={colors.fdd} />
      <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: colors.fdd }}>{text}</Text>
    </View>
  );
}
