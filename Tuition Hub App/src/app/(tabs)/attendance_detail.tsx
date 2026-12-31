import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import GlassCard from '../../components/GlassCard';
import { useTheme } from '../../context/ThemeContext';
import { swrGet } from '../../api/cache';
import { ScreenHeader, ScreenSkeleton, EmptyState, Pill } from '../../components/ui';
import { useListView } from '../../components/ListTools';

// Per-student attendance for the year: days present out of days taken, with the share as a percentage.
export default function AttendanceDetail() {
  const { colors } = useTheme();
  const [data, setData] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState('');
  const load = () => swrGet('/staff/attendance/detailed', (d) => { setData(d); setFailed(''); setRefreshing(false); }).catch((e: any) => { setFailed(e?.response?.data?.error || e?.message || 'Could not load.'); setRefreshing(false); });
  useEffect(() => { load(); }, []);
  const rows = (data?.report || []).map((r: any) => ({ ...r, pct: r.totalRecordedDays ? Math.round((r.presentCount / r.totalRecordedDays) * 100) : 0 }));
  const list = useListView(rows, { text: (r: any) => `${r.studentName} ${r.studentId}`, name: (r: any) => r.studentName || '', score: (r: any) => r.pct }, ['name', 'score'], 'Search students');
  if (!data && failed) return <EmptyState icon="cloud-offline-outline" title="Could not load" hint={failed} />;
  if (!data) return <ScreenSkeleton />;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 120 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
      <ScreenHeader eyebrow={`${rows.length} students, ${data.allDates?.length || 0} days taken`} title="Detailed Attendance" />
      {list.tools}
      {list.none}
      {rows.length === 0 ? <EmptyState icon="calendar-outline" title="No attendance yet" /> : list.rows.map((r: any) => (
        <GlassCard key={r.studentId} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.n, { color: colors.fg }]}>{r.studentName}</Text>
            <Text style={[styles.s, { color: colors.fdd }]}>{r.studentId}   {r.presentCount} of {r.totalRecordedDays} days</Text>
          </View>
          <Pill text={`${r.pct}%`} tone={r.pct >= 75 ? 'ok' : r.pct >= 50 ? 'warn' : 'due'} />
        </GlassCard>
      ))}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 14 },
  n: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  s: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 3 },
});
