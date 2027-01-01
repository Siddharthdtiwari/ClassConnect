import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TextInput } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import client from '../../api/client';
import { cget } from '../../api/cache';
import GlassCard from '../../components/GlassCard';
import GlassInput from '../../components/GlassInput';
import PremiumButton from '../../components/PremiumButton';
import { FormSheet, FieldLabel } from '../../components/FormSheet';
import { useTheme } from '../../context/ThemeContext';
import { notify } from '../../utils/notify';
import { deleteWithUndo } from '../../utils/deleteUndo';
import { ScreenHeader, ScreenSkeleton, EmptyState, IconButton, RowIcon, Tap, Pill } from '../../components/ui';

const DAYS: [number, string][] = [[1, '1 day'], [3, '3 days'], [7, '1 week'], [14, '2 weeks'], [30, '1 month'], [60, '2 months']];
const fmt = (d: any) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// One row: name on the left, the tick-box on the right. A batch row also opens and closes (the arrow) to show its students.
function PickRow({ label, sub, on, partial, disabled, indent, expanded, onExpand, onToggle, last, strong }: { label: string; sub?: string; on: boolean; partial?: boolean; disabled?: boolean; indent?: boolean; expanded?: boolean; onExpand?: () => void; onToggle: () => void; last?: boolean; strong?: boolean }) {
  const { colors } = useTheme();
  const icon = on ? 'checkbox' : partial ? 'remove-circle' : 'square-outline';
  return (
    <View style={[styles.pickRow, indent && { paddingLeft: 36, backgroundColor: colors.bg2 }, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.b }, disabled && { opacity: 0.55 }]}>
      <Tap onPress={onExpand || onToggle} disabled={disabled && !onExpand} label={onExpand ? `${expanded ? 'Collapse' : 'Expand'} ${label}` : `${label}${on ? ', ticked' : ', not ticked'}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52 }}>
        {onExpand ? <Ionicons name={expanded ? 'chevron-down' : 'chevron-forward'} size={18} color={colors.fdd} /> : null}
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: strong ? 'Inter_700Bold' : 'Inter_600SemiBold', fontSize: 14, color: colors.fg }} numberOfLines={1}>{label}</Text>
          {sub ? <Text style={{ fontFamily: 'SpaceMono_400Regular', fontSize: 11, color: colors.fdd }} numberOfLines={1}>{sub}</Text> : null}
        </View>
      </Tap>
      <Tap onPress={onToggle} disabled={disabled} label={`${onExpand ? 'Whole batch ' : ''}${label}${on ? ', ticked' : ', not ticked'}`} style={{ width: 48, height: 52, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={26} color={on || partial ? colors.pm : colors.fdd} />
      </Tap>
    </View>
  );
}

// Teachers send a notice to all students, some batches, or some students. Students see it on their dashboard.
export default function NoticesScreen() {
  const { colors } = useTheme();
  const [list, setList] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');
  const [show, setShow] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [toAll, setToAll] = useState(true);
  const [pickB, setPickB] = useState<string[]>([]);
  const [pickS, setPickS] = useState<string[]>([]);
  const [find, setFind] = useState('');
  const [days, setDays] = useState(14);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setErr('');
      const r = await cget('/staff/notices');
      setList(r.data.notices || []);
      cget('/teacher/batches').then((b) => setBatches((b.data.batches || []).filter((x: any) => x.isActive !== false))).catch(() => {});
      cget('/teacher/students').then((s) => setStudents((s.data.students || []).filter((x: any) => x.isActive !== false))).catch(() => {});
    } catch (e: any) { setErr(e?.response?.data?.error || e?.message || 'Could not load notices.'); }
    finally { setLoading(false); setRefreshing(false); }
  };
  useFocusEffect(React.useCallback(() => { load(); }, []));

  const shownStudents = useMemo(() => {
    const q = find.trim().toLowerCase();
    return students.filter((s) => !q || `${s.studentName} ${s.studentId}`.toLowerCase().includes(q)).slice(0, 60);
  }, [students, find]);
  const [openB, setOpenB] = useState<string[]>([]);
  const groups = useMemo(() => {
    const q = find.trim().toLowerCase();
    const bid = (x: any) => (x.batch && typeof x.batch === 'object' ? x.batch._id : x.batch);
    return batches.map((b) => {
      const all = students.filter((x) => bid(x) === b._id);
      const match = q ? all.filter((x) => `${x.studentName} ${x.studentId}`.toLowerCase().includes(q)) : all;
      return { b, all, match };
    }).filter((g) => !q || g.match.length > 0);
  }, [batches, students, find]);
  const flip = (arr: string[], set: (v: string[]) => void, id: string) => set(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  // Ticking a whole batch covers all its students; unticking one of them leaves the rest of that batch ticked.
  const flipBatch = (bid: string, all: any[]) => {
    if (pickB.includes(bid)) { setPickB(pickB.filter((x) => x !== bid)); return; }
    setPickB([...pickB, bid]);
    setPickS(pickS.filter((id) => !all.some((x) => x._id === id)));
  };
  const flipStudent = (sid: string, bid: string, all: any[]) => {
    if (pickB.includes(bid)) {
      setPickB(pickB.filter((x) => x !== bid));
      setPickS([...pickS.filter((id) => !all.some((x) => x._id === id)), ...all.filter((x) => x._id !== sid).map((x) => x._id)]);
      return;
    }
    const on = pickS.includes(sid);
    const next = on ? pickS.filter((x) => x !== sid) : [...pickS, sid];
    if (!on && all.every((x) => next.includes(x._id))) { setPickB([...pickB, bid]); setPickS(next.filter((id) => !all.some((x) => x._id === id))); }
    else setPickS(next);
  };

  const open = () => { setTitle(''); setMessage(''); setToAll(true); setPickB([]); setPickS([]); setFind(''); setDays(14); setShow(true); };
  const ready = title.trim() && message.trim() && (toAll || pickB.length || pickS.length);

  const send = async () => {
    if (!ready || saving) return;
    setSaving(true);
    try {
      await client.post('/staff/notices', { title: title.trim(), message: message.trim(), audienceType: toAll ? 'all' : 'selected', batches: toAll ? [] : pickB, students: toAll ? [] : pickS, days });
      setShow(false);
      notify('Success', 'Notice sent. Students will see it on their dashboard.');
      load();
    } catch (e: any) { notify('Could not send', e?.response?.data?.error || e?.message || 'Something went wrong.'); }
    finally { setSaving(false); }
  };

  const remove = (n: any) => {
    const prev = list;
    deleteWithUndo({
      kind: 'notice', name: n.title, detail: 'Students will no longer see it.',
      remove: () => setList((l) => l.filter((x) => x._id !== n._id)),
      restore: () => setList(prev),
      commit: () => client.delete(`/staff/notices/${n._id}`),
      after: load,
    });
  };

  if (loading) return <ScreenSkeleton />;
  const chip = (on: boolean) => [styles.chip, { backgroundColor: on ? colors.pm : colors.bgc, borderColor: on ? colors.pm : colors.b }];
  const chipText = (on: boolean) => [styles.chipText, { color: on ? '#fff' : colors.fd }];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={[colors.p]} />}>
        <ScreenHeader eyebrow="Message your students" title="Notices" right={<IconButton name="add" label="Send a notice" onPress={open} />} />
        {err ? <EmptyState icon="cloud-offline-outline" title="Could not load" hint={err} /> : null}
        {!err && list.length === 0 ? <EmptyState icon="notifications-outline" title="No notices yet" hint="Tap + to send one to all students, some batches, or some students." /> : null}
        {list.map((n) => (
          <GlassCard key={n._id} style={[styles.card, !n.active && { opacity: 0.6 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.nTitle, { color: colors.fg }]}>{n.title}</Text>
                <Text style={[styles.nMsg, { color: colors.fd }]}>{n.message}</Text>
              </View>
              {n.canDelete ? <RowIcon name="trash" label={`Delete notice ${n.title}`} color={colors.rt} onPress={() => remove(n)} /> : null}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, alignItems: 'center' }}>
              <Pill text={n.audience} tone="lime" />
              <Pill text={n.active ? `Until ${fmt(n.expiresAt)}` : 'Expired'} tone={n.active ? 'ok' : 'neutral'} />
            </View>
            <Text style={[styles.meta, { color: colors.fdd }]}>By {n.createdByName} · {fmt(n.createdAt)}</Text>
          </GlassCard>
        ))}
      </ScrollView>

      <FormSheet visible={show} title="New notice" onClose={() => setShow(false)}
        footer={<PremiumButton title={saving ? 'SENDING' : 'SEND NOTICE'} onPress={send} loading={saving} disabled={!ready} />}>
        <FieldLabel required>TITLE</FieldLabel>
        <GlassInput value={title} onChangeText={setTitle} placeholder="e.g. Holiday on Friday" maxLength={100} />
        <FieldLabel required>MESSAGE</FieldLabel>
        <GlassInput value={message} onChangeText={setMessage} placeholder="Write the notice students will read" multiline maxLength={1000} style={{ minHeight: 100, textAlignVertical: 'top' }} />
        <Text style={[styles.count, { color: colors.fdd }]}>{message.length}/1000</Text>

        <FieldLabel required>WHO SHOULD SEE IT?</FieldLabel>
        <View style={[styles.box, { borderColor: colors.b }]}>
          <PickRow label="All students" on={toAll} strong last onToggle={() => setToAll(!toAll)} />
        </View>

        {!toAll ? (
          <>
            <View style={[styles.search, { borderColor: colors.b, backgroundColor: colors.bgc, marginTop: 12 }]}>
              <Ionicons name="search" size={16} color={colors.fdd} />
              <TextInput value={find} onChangeText={setFind} placeholder="Search students by name or ID" placeholderTextColor={colors.fdd} style={{ flex: 1, color: colors.fg, fontFamily: 'Inter_500Medium', fontSize: 14, minHeight: 44 }} accessibilityLabel="Search students" />
            </View>
            <Text style={[styles.count, { color: colors.fdd, textAlign: 'left', marginVertical: 6 }]}>{pickB.length} batch{pickB.length === 1 ? '' : 'es'} and {pickS.length} individual student{pickS.length === 1 ? '' : 's'} ticked</Text>
            <View style={[styles.box, { borderColor: colors.b }]}>
              {groups.length === 0 ? <Text style={{ color: colors.fdd, fontFamily: 'Inter_500Medium', padding: 14 }}>{find.trim() ? 'No students match.' : 'No active batches yet.'}</Text> : null}
              {groups.map(({ b, all, match }, gi) => {
                const whole = pickB.includes(b._id);
                const ticked = all.filter((x) => pickS.includes(x._id)).length;
                const open = !!find.trim() || openB.includes(b._id);
                return (
                  <View key={b._id}>
                    <PickRow label={b.name} sub={`${all.length} student${all.length === 1 ? '' : 's'}${ticked && !whole ? ` · ${ticked} ticked` : ''}`} strong on={whole} partial={!whole && ticked > 0}
                      expanded={open} onExpand={() => setOpenB(openB.includes(b._id) ? openB.filter((x) => x !== b._id) : [...openB, b._id])} onToggle={() => flipBatch(b._id, all)}
                      last={gi === groups.length - 1 && !open} />
                    {open ? match.map((x, i) => (
                      <PickRow key={x._id} indent label={x.studentName} sub={x.studentId} on={whole || pickS.includes(x._id)} onToggle={() => flipStudent(x._id, b._id, all)} last={gi === groups.length - 1 && i === match.length - 1} />
                    )) : null}
                  </View>
                );
              })}
            </View>
          </>
        ) : null}

        <FieldLabel>KEEP IT VISIBLE FOR</FieldLabel>
        <View style={styles.row}>
          {DAYS.map(([d, l]) => <Tap key={d} onPress={() => setDays(d)} label={l} style={chip(days === d)}><Text style={chipText(days === d)}>{l}</Text></Tap>)}
        </View>
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 10, padding: 16 },
  nTitle: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  nMsg: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, marginTop: 4 },
  meta: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  count: { fontFamily: 'SpaceMono_400Regular', fontSize: 10.5, textAlign: 'right', marginTop: 4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 12 },
  box: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
});
