import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, TextInput, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import client from '../../api/client';
import { cget } from '../../api/cache';
import GlassCard from '../../components/GlassCard';
import PremiumButton from '../../components/PremiumButton';
import { useTheme } from '../../context/ThemeContext';
import { notify } from '../../utils/notify';
import DateField from '../../components/DateField';
import { ScreenHeader, ScreenSkeleton, Tap, RowIcon } from '../../components/ui';

type Row = { key: number; testName: string; batchId: string; subject: string; topic: string; totalMarks: string; testDate: string };
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
// "Class Test 4" -> "Class Test 5"
const nextName = (s: string) => /(\d+)(?!.*\d)/.test(s) ? s.replace(/(\d+)(?!.*\d)/, (n) => String(parseInt(n, 10) + 1)) : s;

// Create several tests at once. A new row copies the last one (batch, subject, marks, date) with the number counted up,
// and appears right under it, not at the bottom of a long page.
export default function BulkTests() {
  const { colors } = useTheme();
  const router = useRouter();
  const tabH = 74 + useSafeAreaInsets().bottom; // same height as the tab bar
  const [batches, setBatches] = useState<any[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const key = useRef(1);
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    cget('/teacher/batches').then((r) => {
      const b = (r.data.batches || []).filter((x: any) => x.isActive !== false); setBatches(b);
      setRows([{ key: key.current++, testName: '', batchId: b[0]?._id || '', subject: '', topic: '', totalMarks: '20', testDate: today() }]);
    }).catch(() => notify('Error', 'Could not load your batches.')).finally(() => setLoading(false));
  }, []);

  const set = (k: number, f: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...f } : r)));
  const add = () => {
    setRows((rs) => { const last = rs[rs.length - 1]; return [...rs, { ...last, key: key.current++, testName: nextName(last?.testName || '') }]; });
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
  };
  const del = (k: number) => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== k) : rs));
  const filled = rows.filter((r) => r.testName.trim());

  const save = async () => {
    if (filled.length === 0) { notify('Nothing to save', 'Give at least one test a name.'); return; }
    const bad = filled.findIndex((r) => !r.batchId || !(Number(r.totalMarks) > 0) || !r.testDate);
    if (bad >= 0) { notify('Missing details', `Test ${rows.indexOf(filled[bad]) + 1} needs a batch, total marks above 0 and a date.`); return; }
    setSaving(true);
    try {
      const res = await client.post('/staff/tests/bulk-create', { tests: filled.map((r) => ({ testName: r.testName, batchId: r.batchId, subject: r.subject, topic: r.topic, totalMarks: Number(r.totalMarks), testDate: r.testDate })) });
      notify('Saved', res.data?.message || 'Tests created.');
      router.back();
    } catch (e: any) { notify('Could not save', e?.response?.data?.message || e?.response?.data?.error || e?.message || 'Something went wrong.'); }
    finally { setSaving(false); }
  };

  if (loading) return <ScreenSkeleton />;
  const input = [styles.input, { color: colors.fg, borderColor: colors.b, backgroundColor: colors.bg2 }];
  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 150 + tabH }}>
        <ScreenHeader eyebrow="Create many at once" title="Bulk Tests" />
        {rows.map((r, i) => (
          <GlassCard key={r.key} style={styles.card}>
            <View style={styles.head}>
              <Text style={[styles.no, { color: colors.p }]}>TEST {i + 1}</Text>
              {rows.length > 1 && <RowIcon name="trash" label={`Remove test ${i + 1}`} color={colors.rt} onPress={() => del(r.key)} />}
            </View>
            <TextInput style={input} value={r.testName} onChangeText={(v) => set(r.key, { testName: v })} placeholder="Test name, e.g. Class Test 4" placeholderTextColor={colors.fdd} accessibilityLabel={`Test ${i + 1} name`} />
            <View style={styles.pills}>
              {batches.map((b) => (
                <Tap key={b._id} onPress={() => set(r.key, { batchId: b._id })} label={`Batch ${b.name}`} style={[styles.pill, { borderColor: r.batchId === b._id ? colors.p : colors.b, backgroundColor: r.batchId === b._id ? colors.p : 'transparent' }]}>
                  <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 12, color: r.batchId === b._id ? '#fff' : colors.fd }}>{b.name}</Text>
                </Tap>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput style={[input, { flex: 1 }]} value={r.subject} onChangeText={(v) => set(r.key, { subject: v })} placeholder="Subject" placeholderTextColor={colors.fdd} accessibilityLabel={`Test ${i + 1} subject`} />
              <TextInput style={[input, { flex: 1 }]} value={r.topic} onChangeText={(v) => set(r.key, { topic: v })} placeholder="Topic" placeholderTextColor={colors.fdd} accessibilityLabel={`Test ${i + 1} topic`} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput style={[input, { flex: 1 }]} value={r.totalMarks} onChangeText={(v) => set(r.key, { totalMarks: v.replace(/[^\d]/g, '') })} keyboardType="number-pad" placeholder="Total marks" placeholderTextColor={colors.fdd} accessibilityLabel={`Test ${i + 1} total marks`} />
              <View style={{ flex: 1.3 }}><DateField label={`Test ${i + 1} date`} value={r.testDate} onChange={(v) => set(r.key, { testDate: v })} placeholder="Date" /></View>
            </View>
          </GlassCard>
        ))}
        <Tap onPress={add} label="Add another test" style={[styles.add, { borderColor: colors.p }]}>
          <Ionicons name="add" size={18} color={colors.p} /><Text style={{ fontFamily: 'Inter_600SemiBold', color: colors.p }}>Add another test (copies the last one)</Text>
        </Tap>
      </ScrollView>
      <View style={[styles.bar, { bottom: tabH, backgroundColor: colors.card, borderTopColor: colors.b }]}>
        <PremiumButton title={saving ? 'SAVING' : `SAVE ${filled.length || ''} TEST${filled.length === 1 ? '' : 'S'}`} onPress={save} loading={saving} />
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 12, padding: 14, borderRadius: 16, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  no: { fontFamily: 'SpaceMono_700Bold', fontSize: 11, letterSpacing: 1.4 },
  input: { minWidth: 0, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 44, fontFamily: 'Inter_500Medium', fontSize: 14 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { borderWidth: 1, borderRadius: 99, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  add: { marginHorizontal: 16, minHeight: 48, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 14, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, paddingBottom: 18, borderTopWidth: StyleSheet.hairlineWidth },
});
