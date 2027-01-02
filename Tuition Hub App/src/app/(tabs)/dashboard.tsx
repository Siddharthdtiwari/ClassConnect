import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Pressable, Share, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { swrGet } from '../../api/cache';
import { WEB_URL } from '../../api/client';
import { useTheme } from '../../context/ThemeContext';
import { openDoc } from '../../utils/docs';
import { ScreenHeader, Avatar, Hero, StatTile, SectionTitle, ScreenSkeleton, Tap, Reveal, EmptyState } from '../../components/ui';
import { useStaffRole } from '../../hooks/useStaffRole';
import NoticesCard from '../../components/NoticesCard';
import StudentSearchBox from '../../components/StudentSearchBox';

const gradeOf = (pct: number) => (pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B+' : pct >= 60 ? 'B' : pct >= 50 ? 'C' : 'D');
const toneOf = (pct: number) => (pct >= 80 ? '#10b981' : pct >= 50 ? '#d97706' : '#ef4444');
const fmtDate = (d: any) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function DashboardScreen() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { colors, isDark, theme, setTheme } = useTheme();
  const router = useRouter();
  const { width: screenW } = useWindowDimensions();
  const cell = Math.floor((screenW - 32 - 20) / 3);
  const staff = useStaffRole();
  const go = (route: string) => { try { router.push(route as any); } catch (e) {} };

  const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light');

  const fetchDashboard = async () => {
    try {
      await swrGet(user?.role === 'student' ? '/student/dashboard' : '/teacher/dashboard', (d: any) => { setData(d); setLoading(false); });
    } catch (error) {
      console.error('Failed to fetch dashboard data', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchDashboard(); }, []);
  const onRefresh = () => { setRefreshing(true); fetchDashboard(); };

  if (loading) return <ScreenSkeleton />;
  if (!data) return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.p]} />}>
      <EmptyState icon="cloud-offline-outline" title="Could not load" hint="Check your internet and pull down to try again." />
    </ScrollView>
  );

  const themeBtn = (
    <Tap onPress={toggleTheme} label="Change theme" style={[styles.themeBtn, { backgroundColor: colors.card, borderColor: colors.b }]}>
      <Ionicons name={theme === 'dark' ? 'moon' : theme === 'light' ? 'sunny' : 'contrast'} size={18} color={colors.fg} />
    </Tap>
  );

  const Row = ({ icon, tint, title, meta, right, sub, onPress, onShare, last }: { icon: React.ReactNode; tint: string; title: string; meta?: string; right?: string; sub?: string; onPress?: () => void; onShare?: () => void; last?: boolean }) => (
    <Pressable onPress={onPress} disabled={!onPress} android_ripple={onPress ? { color: colors.bg2 } : undefined} style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: colors.bd }]}>
      <View style={[styles.rowIcon, { backgroundColor: tint }]}>{icon}</View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.rowTitle, { color: colors.fg }]} numberOfLines={1}>{title}</Text>
        {meta ? <Text style={[styles.rowMeta, { color: colors.fdd }]} numberOfLines={1}>{meta}</Text> : null}
      </View>
      {right ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.rowRight, { color: colors.fg }]}>{right}</Text>
          {sub ? <Text style={[styles.rowSub, { color: colors.fdd }]}>{sub}</Text> : null}
        </View>
      ) : onPress ? <Ionicons name="chevron-forward" size={18} color={colors.fdd} /> : null}
      {onShare ? (
        <Pressable onPress={onShare} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Share ${title}`} style={{ marginLeft: 12, padding: 6 }}>
          <Ionicons name="share-social-outline" size={20} color={colors.fdd} />
        </Pressable>
      ) : null}
    </Pressable>
  );

  // ─── Student ───
  if (user?.role === 'student') {
    const student = data?.student;
    const metrics = data?.metrics;
    const recentScores = data?.recentScores || [];
    const recentFees = data?.recentFees || [];
    const attendance = Math.min(Number(metrics?.attendancePercentage) || 0, 100);
    const hour = new Date().getHours();

    const shortcuts = [
      { icon: 'trophy-outline' as const, label: 'Rankings', onPress: () => go('/(tabs)/leaderboard') },
      { icon: 'folder-open-outline' as const, label: 'Materials', onPress: () => go('/(tabs)/content') },
      { icon: 'time-outline' as const, label: 'Timetable', onPress: () => go('/(tabs)/timetable') },
      { icon: 'library-outline' as const, label: 'Syllabus', onPress: () => go('/(tabs)/syllabus') },
      { icon: 'ribbon-outline' as const, label: 'Report card', onPress: () => data?.links?.report ? openDoc(`${WEB_URL}${data.links.report}`, 'Report card') : go('/(tabs)/tests') },
      { icon: 'person-outline' as const, label: 'Profile', onPress: () => go('/(tabs)/profile') },
    ];

    return (
      <View style={{ flex: 1 }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 110 }} showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.p]} />}>
          <ScreenHeader
            eyebrow={hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}
            title={(student?.name || '').split(' ')[0] || 'Welcome'}
            right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{themeBtn}<Avatar label={student?.name || '?'} /></View>}
          />

          <NoticesCard />

          {data?.feeDue?.amount > 0 ? (
            <Pressable onPress={() => go('/(tabs)/fees')} accessibilityRole="button" accessibilityLabel={`Fee due ${data.feeDue.amount} rupees. Pay now`}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 16, marginBottom: 14, borderRadius: 16, borderWidth: 1, borderLeftWidth: 4, borderColor: colors.b, borderLeftColor: isDark ? '#fbbf24' : '#b45309', backgroundColor: colors.card }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: isDark ? '#fbbf24' : '#b45309', fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>FEE DUE</Text>
                <Text style={{ color: colors.fg, fontSize: 20, fontWeight: '800' }}>₹{Number(data.feeDue.amount).toLocaleString('en-IN')}</Text>
                <Text style={{ color: colors.fdd, fontSize: 12 }}>{data.feeDue.months.length === 1 ? data.feeDue.months[0] : `${data.feeDue.months.length} months`}</Text>
              </View>
              <Text style={{ color: colors.fg, fontWeight: '800' }}>Pay now →</Text>
            </Pressable>
          ) : null}

          <Reveal index={0}>
            <Hero
              label="Monthly fee"
              value={`₹${(student?.monthlyFee ?? student?.batch?.monthlyFee ?? 0).toLocaleString('en-IN')}`}
              detail={`${student?.batch?.name || 'No batch yet'}  ·  ID ${student?.studentId || '-'}`}
              action={{ label: 'View fees', onPress: () => go('/(tabs)/fees') }}
            />
          </Reveal>

          <Reveal index={1} style={styles.tilesRow}>
            <StatTile label="Attendance" value={`${Math.round(Number(metrics?.attendancePercentage) || 0)}%`} detail={`${metrics?.presentDays || 0} present, ${metrics?.absentDays || 0} absent`} icon="calendar-outline">
              <View style={[styles.track, { backgroundColor: colors.bg2 }]}><View style={[styles.fill, { width: `${attendance}%`, backgroundColor: attendance >= 75 ? '#10b981' : '#d97706' }]} /></View>
            </StatTile>
            <StatTile label="Rank" value={student?.rank ? `#${student.rank}` : '-'} detail={`${Math.trunc(student?.points || 0)} points`} icon="trophy-outline" />
          </Reveal>

          <SectionTitle title="Shortcuts" />
          <Reveal index={2} style={styles.grid}>
            {shortcuts.map((s) => (
              <Tap key={s.label} onPress={s.onPress} label={s.label} style={[styles.shortcut, { width: cell, backgroundColor: colors.card, borderColor: colors.b }]}>
                <View style={[styles.shortcutIcon, { backgroundColor: isDark ? 'rgba(189,224,69,0.14)' : 'rgba(189,224,69,0.45)' }]}>
                  <Ionicons name={s.icon} size={20} color={isDark ? colors.l : '#2f3d00'} />
                </View>
                <Text style={[styles.shortcutLabel, { color: colors.fg }]} numberOfLines={1}>{s.label}</Text>
              </Tap>
            ))}
          </Reveal>

          <SectionTitle title="Recent scores" action={{ label: 'See all', onPress: () => go('/(tabs)/tests') }} />
          <Reveal index={3} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.b }]}>
            {recentScores.length > 0 ? recentScores.map((score: any, i: number) => {
              const pct = Number(score.percentage) || 0;
              const tone = toneOf(pct);
              return (
                <Row key={i} last={i === recentScores.length - 1}
                  tint={tone + '1f'}
                  icon={<Text style={{ fontFamily: 'Unbounded_900Black', fontSize: 13, color: tone }}>{gradeOf(pct)}</Text>}
                  title={score.testName || 'Test'}
                  meta={fmtDate(score.testId?.testDate || score.createdAt)}
                  right={`${score.score}/${score.testId?.totalMarks || '?'}`}
                  sub={`${pct}%`} />
              );
            }) : <EmptyState icon="stats-chart-outline" title="No scores yet" hint="Your test results will show up here." />}
          </Reveal>

          <SectionTitle title="Payments" action={{ label: 'All fees', onPress: () => go('/(tabs)/fees') }} />
          <Reveal index={4} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.b }]}>
            {recentFees.length > 0 ? recentFees.map((fee: any, i: number) => (
              <Row key={i} last={i === recentFees.length - 1}
                tint={isDark ? 'rgba(189,224,69,0.14)' : 'rgba(189,224,69,0.45)'}
                icon={<Ionicons name="receipt-outline" size={18} color={isDark ? colors.l : '#2f3d00'} />}
                title={`${fee.month} ${fee.year}`}
                meta={`${fee.method || 'Paid'}  ·  ${fmtDate(fee.datePaid)}`}
                right={`₹${fee.amount?.toLocaleString('en-IN')}`}
                sub="Receipt"
                onPress={() => fee._id && openDoc(`${WEB_URL}/public/receipt/${fee._id}`, `Receipt ${fee.month} ${fee.year}`)}
                onShare={fee._id ? () => { Share.share({ message: `Fee receipt for ${fee.month} ${fee.year}: ${WEB_URL}/public/receipt/${fee._id}` }).catch(() => {}); } : undefined} />
            )) : <EmptyState icon="wallet-outline" title="No payments yet" hint="Paid fees and their receipts appear here." />}
          </Reveal>
        </ScrollView>
      </View>
    );
  }

  // ─── Faculty ───
  const metrics = data?.metrics;
  const batches = data?.activeBatches || [];
  const allActions = [
    { icon: 'calendar-outline' as const, label: 'Attendance', onPress: () => go('/(tabs)/attendance') },
    { icon: 'wallet-outline' as const, label: 'Fees', onPress: () => go('/(tabs)/fees') },
    { icon: 'people-outline' as const, label: 'Students', onPress: () => go('/(tabs)/students') },
    { icon: 'stats-chart-outline' as const, label: 'Tests', onPress: () => go('/(tabs)/tests') },
    { icon: 'folder-open-outline' as const, label: 'Materials', onPress: () => go('/(tabs)/content') },
    { icon: 'bar-chart-outline' as const, label: 'Reports', onPress: () => go('/(tabs)/reports') },
  ];
  const actions = allActions.filter((a) => staff.isManager || !['Fees', 'Reports'].includes(a.label));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 110 }} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.p]} />}>
        <ScreenHeader
          eyebrow="Faculty"
          title={`Welcome back${data?.teacher?.name ? ' ' + String(data.teacher.name).split(' ')[0] : ''}`}
          right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{themeBtn}<Avatar label={data?.teacher?.name || '?'} /></View>}
        />

        <StudentSearchBox />

        <Reveal index={0}>
          <Hero
            label="Students enrolled"
            value={String(metrics?.totalStudents || 0)}
            detail={`${metrics?.totalBatches ?? batches.length} active batches`}
            action={{ label: 'Take attendance', onPress: () => go('/(tabs)/attendance') }}
          />
        </Reveal>

        <Reveal index={1} style={styles.tilesRow}>
          <StatTile label="Batches" value={String(metrics?.totalBatches ?? batches.length)} icon="albums-outline" />
          <StatTile label="Upcoming tests" value={String(metrics?.upcomingTests || 0)} icon="stats-chart-outline" />
        </Reveal>

        <SectionTitle title="Shortcuts" />
        <Reveal index={2} style={styles.grid}>
          {actions.map((s) => (
            <Tap key={s.label} onPress={s.onPress} label={s.label} style={[styles.shortcut, { width: cell, backgroundColor: colors.card, borderColor: colors.b }]}>
              <View style={[styles.shortcutIcon, { backgroundColor: isDark ? 'rgba(189,224,69,0.14)' : 'rgba(189,224,69,0.45)' }]}>
                <Ionicons name={s.icon} size={20} color={isDark ? colors.l : '#2f3d00'} />
              </View>
              <Text style={[styles.shortcutLabel, { color: colors.fg }]} numberOfLines={1}>{s.label}</Text>
            </Tap>
          ))}
        </Reveal>

        <SectionTitle title="Your batches" action={{ label: 'Manage', onPress: () => go('/(tabs)/batches') }} />
        <Reveal index={3} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.b }]}>
          {batches.length > 0 ? batches.map((batch: any, i: number) => (
            <Row key={i} last={i === batches.length - 1}
              tint={colors.bg2}
              icon={<Text style={{ fontFamily: 'Unbounded_900Black', fontSize: 13, color: colors.pt }}>{(String(batch.name || '?').match(/\d+/)?.[0] || String(batch.name || '?').replace(/[^A-Za-z]/g, '').slice(0, 2)).toUpperCase()}</Text>}
              title={batch.name}
              meta={batch.subject || undefined}
              onPress={() => go('/(tabs)/students')} />
          )) : <EmptyState icon="albums-outline" title="No active batches" hint="Create a batch from More, then Manage Batches." />}
        </Reveal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  themeBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  tilesRow: { flexDirection: 'row', gap: 12, marginHorizontal: 16, marginTop: 12 },
  track: { height: 6, borderRadius: 6, overflow: 'hidden', marginTop: 4 },
  fill: { height: '100%', borderRadius: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginHorizontal: 16 },
  shortcut: { borderWidth: 1, borderRadius: 16, paddingVertical: 14, alignItems: 'center', gap: 8 },
  shortcutIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  shortcutLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  card: { marginHorizontal: 16, borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13, minHeight: 64 },
  rowIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: 'Inter_700Bold', fontSize: 14.5 },
  rowMeta: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 2 },
  rowRight: { fontFamily: 'Unbounded_700Bold', fontSize: 13 },
  rowSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, marginTop: 3, letterSpacing: 0.6 },
});
