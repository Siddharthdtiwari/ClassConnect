import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import GlassCard from '../../components/GlassCard';
import { useTheme } from '../../context/ThemeContext';
import { swrGet } from '../../api/cache';
import { WEB_URL } from '../../api/client';
import { openDoc } from '../../utils/docs';
import { notify } from '../../utils/notify';
import { isOnline } from '../../api/network';
import { ScreenHeader, ScreenSkeleton, EmptyState, Tap, Pill } from '../../components/ui';
import { useListView } from '../../components/ListTools';

// Online tests the teacher has set up for your class. Opens the same test page as the website, inside the app.
export default function TakeTest() {
  const { colors } = useTheme();
  const [data, setData] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = () => swrGet('/student-web/take-test', (d) => { setData(d); setRefreshing(false); });
  useEffect(() => { load(); }, []);
  const tests = (data?.tests || []).filter((t: any) => t.sig || t.locked);
  const list = useListView(tests, { text: (t: any) => `${t.testName} ${t.subject} ${t.topic || ''}`, name: (t: any) => t.testName || '', date: (t: any) => t.testDate }, ['newest', 'name', 'number'], 'Search tests');
  if (!data) return <ScreenSkeleton />;
  const open = (t: any) => {
    if (t.locked) { notify('Not open yet', `This paper opens on ${new Date(t.unlocksAt || t.paperUnlockAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}.`); return; }
    if (!isOnline()) { notify('Needs internet', 'Taking a test needs an internet connection.'); return; }
    openDoc(`${WEB_URL}/public/test/${t._id}/${t.sig}`, t.testName || 'Test');
  };
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 120 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
      <ScreenHeader eyebrow="Test papers for your batch" title="Class Tests" />
      {list.tools}
      {list.none}
      {tests.length === 0 ? <EmptyState icon="create-outline" title="No tests to take right now" hint="When your teacher sets one up, it appears here." /> : list.rows.map((t: any) => (
        <Tap key={t._id} onPress={() => open(t)} label={`Open question paper for ${t.testName}`}>
          <GlassCard style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.n, { color: colors.fg }]}>{t.testName}</Text>
              <Text style={[styles.s, { color: colors.fdd }]}>{t.subject}{t.topic ? ` / ${t.topic}` : ''}   {t.totalMarks} marks</Text>
              <Text style={[styles.s, { color: colors.fdd }]}>{new Date(t.testDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
            </View>
            {t.locked ? <Pill text={`Opens ${new Date(t.unlocksAt || t.paperUnlockAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}`} tone="warn" /> : <Pill text="View paper" tone="lime" />}
          </GlassCard>
        </Tap>
      ))}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 8, padding: 16, borderRadius: 16 },
  n: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  s: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 3 },
});
