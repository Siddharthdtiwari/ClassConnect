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
import { ScreenHeader, ScreenSkeleton, Tap, RowIcon } from '../../components/ui';

type Row = { key: number; studentName: string; studentId: string; mobileNo: string; monthlyFee: string };
// "TH104" -> "TH105"
const nextId = (s: string) => /(\d+)$/.test(s) ? s.replace(/(\d+)$/, (n) => String(parseInt(n, 10) + 1).padStart(n.length, '0')) : '';

// Add several students to one batch in one go. The password is the mobile number, like everywhere else.
export default function BulkStudents() {
  const { colors } = useTheme();
  const router = useRouter();
  const tabH = 74 + useSafeAreaInsets().bottom; // same height as the tab bar
  const [batches, setBatches] = useState<any[]>([]);
  const [batchId, setBatchId] = useState('');
  const [rows, setRows] = useState<Row[]>([{ key: 1, studentName: '', studentId: '', mobileNo: '', monthlyFee: '' }]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const key = useRef(2);
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    cget('/teacher/batches').then((r) => { const b = (r.data.batches || []).filter((x: any) => x.isActive !== false); setBatches(b); setBatchId(b[0]?._id || ''); })
      .catch(() => notify('Error', 'Could not load your batches.')).finally(() => setLoading(false));
  }, []);

  const set = (k: number, f: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...f } : r)));
  const add = () => {
    setRows((rs) => { const last = rs[rs.length - 1]; return [...rs, { key: key.current++, studentName: '', studentId: nextId(last?.studentId || ''), mobileNo: '', monthlyFee: last?.monthlyFee || '' }]; });
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
  };
  const del = (k: number) => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== k) : rs));
  const filled = rows.filter((r) => r.studentName.trim() || r.studentId.trim() || r.mobileNo.trim());

  const save = async () => {
    if (!batchId) { notify('Pick a batch', 'Choose the batch these students join.'); return; }
    if (filled.length === 0) { notify('Nothing to save', 'Fill in at least one student.'); return; }
    const bad = filled.findIndex((r) => !r.studentName.trim() || !r.studentId.trim() || !r.mobileNo.trim());
    if (bad >= 0) { notify('Missing details', `Student ${rows.indexOf(filled[bad]) + 1} needs a name, an ID and a mobile number.`); return; }
    setSaving(true);
    try {
      const res = await client.post('/staff/students/bulk-save', filled.map((r) => ({ studentName: r.studentName.trim(), studentId: r.studentId.trim(), mobileNo: r.mobileNo.trim(), monthlyFee: Number(r.monthlyFee) || 0, batchId })));
      const errs = res.data?.errors;
      if (errs?.length) notify('Some rows were skipped', errs.slice(0, 3).join(' '));
      else notify('Saved', `${filled.length} student${filled.length === 1 ? '' : 's'} added.`);
      if (!errs?.length) router.back();
    } catch (e: any) { notify('Could not save', e?.response?.data?.error || e?.response?.data?.message || e?.message || 'Something went wrong.'); }
    finally { setSaving(false); }
  };

  if (loading) return <ScreenSkeleton />;
  const input = [styles.input, { color: colors.fg, borderColor: colors.b, backgroundColor: colors.bg2 }];
  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 150 + tabH }}>
        <ScreenHeader eyebrow="Add many at once" title="Bulk Students" />
        <Text style={[styles.lbl, { color: colors.fdd }]}>BATCH</Text>
        <View style={styles.pills}>
          {batches.length === 0 ? <Text style={{ color: colors.fdd, fontFamily: 'Inter_500Medium', fontSize: 13 }}>No active batches yet. Create a batch first.</Text> : null}
          {batches.map((b) => (
            <Tap key={b._id} onPress={() => setBatchId(b._id)} label={`Batch ${b.name}`} style={[styles.pill, { borderColor: batchId === b._id ? colors.p : colors.b, backgroundColor: batchId === b._id ? colors.p : 'transparent' }]}>
              <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 12, color: batchId === b._id ? '#fff' : colors.fd }}>{b.name}</Text>
            </Tap>
          ))}
        </View>
        {rows.map((r, i) => (
          <GlassCard key={r.key} style={styles.card}>
            <View style={styles.head}>
              <Text style={[styles.no, { color: colors.p }]}>STUDENT {i + 1}</Text>
              {rows.length > 1 && <RowIcon name="trash" label={`Remove student ${i + 1}`} color={colors.rt} onPress={() => del(r.key)} />}
            </View>
            <TextInput style={input} value={r.studentName} onChangeText={(v) => set(r.key, { studentName: v })} placeholder="Full name" placeholderTextColor={colors.fdd} accessibilityLabel={`Student ${i + 1} name`} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput style={[input, { flex: 1 }]} value={r.studentId} onChangeText={(v) => set(r.key, { studentId: v.toUpperCase() })} autoCapitalize="characters" placeholder="Student ID" placeholderTextColor={colors.fdd} accessibilityLabel={`Student ${i + 1} ID`} />
              <TextInput style={[input, { flex: 1 }]} value={r.monthlyFee} onChangeText={(v) => set(r.key, { monthlyFee: v.replace(/[^\d]/g, '') })} keyboardType="number-pad" placeholder="Monthly fee" placeholderTextColor={colors.fdd} accessibilityLabel={`Student ${i + 1} monthly fee`} />
            </View>
            <TextInput style={input} value={r.mobileNo} onChangeText={(v) => set(r.key, { mobileNo: v.replace(/[^\d]/g, '') })} keyboardType="phone-pad" placeholder="Mobile number (also the password)" placeholderTextColor={colors.fdd} accessibilityLabel={`Student ${i + 1} mobile number`} />
          </GlassCard>
        ))}
        <Tap onPress={add} label="Add another student" style={[styles.add, { borderColor: colors.p }]}>
          <Ionicons name="add" size={18} color={colors.p} /><Text style={{ fontFamily: 'Inter_600SemiBold', color: colors.p }}>Add another student</Text>
        </Tap>
      </ScrollView>
      <View style={[styles.bar, { bottom: tabH, backgroundColor: colors.card, borderTopColor: colors.b }]}>
        <PremiumButton title={saving ? 'SAVING' : `SAVE ${filled.length || ''} STUDENT${filled.length === 1 ? '' : 'S'}`} onPress={save} loading={saving} />
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  lbl: { fontFamily: 'SpaceMono_700Bold', fontSize: 10.5, letterSpacing: 1.4, marginHorizontal: 16, marginBottom: 6 },
  card: { marginHorizontal: 16, marginBottom: 12, padding: 14, borderRadius: 16, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  no: { fontFamily: 'SpaceMono_700Bold', fontSize: 11, letterSpacing: 1.4 },
  input: { minWidth: 0, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 44, fontFamily: 'Inter_500Medium', fontSize: 14 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginHorizontal: 16, marginBottom: 12 },
  pill: { borderWidth: 1, borderRadius: 99, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  add: { marginHorizontal: 16, minHeight: 48, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 14, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, paddingBottom: 18, borderTopWidth: StyleSheet.hairlineWidth },
});
