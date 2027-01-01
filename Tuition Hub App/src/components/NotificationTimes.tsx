import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Modal } from './KModal';
import { useTheme } from '../context/ThemeContext';
import { getHours, setHours, formatHour, DEFAULT_HOURS, checkUpdates, getDiag } from '../utils/push';
import { toast } from '../utils/toast';

const FIRST = [8, 9, 10, 11, 12, 13, 14, 15];
const SECOND = [16, 17, 18, 19, 20, 21, 22];

export function useNotificationHours() {
  const [hours, setH] = useState<number[]>(DEFAULT_HOURS);
  const reload = () => { getHours().then(setH); };
  useEffect(reload, []);
  return { hours, reload };
}

/** Lets a student choose the two times of day the app looks for fees, attendance, tests and materials. */
export default function NotificationTimes({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: () => void }) {
  const { colors } = useTheme();
  const [a, setA] = useState(DEFAULT_HOURS[0]);
  const [b, setB] = useState(DEFAULT_HOURS[1]);
  const [last, setLast] = useState('');
  const loadLast = () => getDiag().then((d) => setLast(d.length ? d.filter((x) => x.outcome !== 'started').slice(0, 5).map((x) => new Date(x.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) + ' ' + x.reason + ': ' + x.outcome).join('\n') || '(starting)' : 'No check has run yet'));
  useEffect(() => { if (visible) { getHours().then((h) => { setA(h[0]); setB(h[1]); }); loadLast(); } }, [visible]);

  const chip = (h: number, sel: boolean, onPress: () => void) => (
    <TouchableOpacity key={h} accessibilityRole="button" accessibilityState={{ selected: sel }} onPress={onPress}
      style={[styles.chip, { borderColor: colors.b, backgroundColor: colors.bgc }, sel && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
      <Text style={[styles.chipText, { color: colors.fg }, sel && { color: '#fff' }]}>{formatHour(h)}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.bg }]}>
          <Text style={[styles.title, { color: colors.fg }]}>Notification times</Text>
          <Text style={[styles.hint, { color: colors.fdd }]}>The app looks for news at these two times each day, and whenever you open it. Students: fees, attendance, new tests and study material. Teachers: fees paid online, and a reminder if attendance is not marked.</Text>
          <Text style={[styles.label, { color: colors.fdd }]}>FIRST CHECK</Text>
          <View style={styles.row}>{FIRST.map((h) => chip(h, a === h, () => setA(h)))}</View>
          <Text style={[styles.label, { color: colors.fdd }]}>SECOND CHECK</Text>
          <View style={styles.row}>{SECOND.map((h) => chip(h, b === h, () => setB(h)))}</View>
          <TouchableOpacity accessibilityRole="button" style={[styles.save, { backgroundColor: colors.pm }]}
            onPress={async () => { await setHours(a, b); toast.show({ kind: 'success', title: 'Saved', message: 'Checking at ' + formatHour(a) + ' and ' + formatHour(b) }); onSaved(); onClose(); }}>
            <Text style={styles.saveText}>SAVE</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" style={styles.link} onPress={async () => { await checkUpdates('now'); await loadLast(); toast.show({ kind: 'info', title: 'Checked for news' }); }}>
            <Text style={[styles.linkText, { color: colors.pm }]}>Check for news now</Text>
          </TouchableOpacity>
          <Text style={{ fontFamily: 'SpaceMono_400Regular', fontSize: 10, color: colors.fdd, textAlign: 'center', marginTop: 4 }}>Recent checks:{'\n'}{last}</Text>
          <TouchableOpacity accessibilityRole="button" style={styles.link} onPress={onClose}>
            <Text style={[styles.linkText, { color: colors.fdd }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 32 },
  title: { fontFamily: 'Unbounded_900Black', fontSize: 20, marginBottom: 6 },
  hint: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, marginBottom: 14 },
  label: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, letterSpacing: 1.2, marginTop: 10, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, minWidth: 74, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  save: { marginTop: 22, minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontFamily: 'Inter_700Bold', letterSpacing: 1.2, fontSize: 14 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
