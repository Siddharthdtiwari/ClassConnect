import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Modal } from './KModal';
import { useTheme } from '../context/ThemeContext';

// A date you pick by tapping a day, instead of typing YYYY-MM-DD. The value stays "YYYY-MM-DD" so nothing else changes.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n: number) => String(n).padStart(2, '0');
const parse = (v?: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || '');
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
};
export const prettyDate = (v?: string) => {
  const p = parse(v);
  return p ? `${p.d} ${MONTHS[p.m].slice(0, 3)} ${p.y}` : '';
};

export default function DateField({ value, onChange, placeholder = 'Pick a date', label }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string }) {
  const { colors } = useTheme();
  const today = new Date();
  const start = parse(value) || { y: today.getFullYear(), m: today.getMonth(), d: today.getDate() };
  const [open, setOpen] = useState(false);
  const [y, setY] = useState(start.y);
  const [m, setM] = useState(start.m);

  const openIt = () => { const p = parse(value) || { y: today.getFullYear(), m: today.getMonth(), d: today.getDate() }; setY(p.y); setM(p.m); setOpen(true); };
  const move = (delta: number) => { const t = new Date(y, m + delta, 1); setY(t.getFullYear()); setM(t.getMonth()); };
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const sel = parse(value);
  const pick = (d: number) => { onChange(`${y}-${pad(m + 1)}-${pad(d)}`); setOpen(false); };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label || 'Date'}: ${value ? prettyDate(value) : 'not set'}. Tap to change`} onPress={openIt}
        style={[styles.field, { backgroundColor: colors.bgc, borderColor: colors.b }]}>
        <Ionicons name="calendar-outline" size={18} color={colors.fdd} />
        <Text style={[styles.fieldText, { color: value ? colors.fg : colors.fdd }]}>{value ? prettyDate(value) : placeholder}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.b }]} onPress={() => {}}>
            <View style={styles.nav}>
              <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => move(-1)} style={styles.arrow}><Ionicons name="chevron-back" size={22} color={colors.fg} /></Pressable>
              <Text style={[styles.month, { color: colors.fg }]}>{MONTHS[m]} {y}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => move(1)} style={styles.arrow}><Ionicons name="chevron-forward" size={22} color={colors.fg} /></Pressable>
            </View>
            <View style={styles.grid}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <View key={i} style={styles.cell}><Text style={[styles.dow, { color: colors.fdd }]}>{d}</Text></View>)}
              {Array.from({ length: first }).map((_, i) => <View key={`e${i}`} style={styles.cell} />)}
              {Array.from({ length: days }).map((_, i) => {
                const d = i + 1;
                const isSel = !!sel && sel.y === y && sel.m === m && sel.d === d;
                const isToday = today.getFullYear() === y && today.getMonth() === m && today.getDate() === d;
                return (
                  <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${d} ${MONTHS[m]} ${y}`} onPress={() => pick(d)}
                    style={[styles.cell, styles.day, isSel && { backgroundColor: colors.pm }, !isSel && isToday && { borderWidth: 1, borderColor: colors.pm }]}>
                    <Text style={[styles.dayText, { color: isSel ? '#fff' : colors.fg }]}>{d}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable accessibilityRole="button" onPress={() => { onChange(`${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`); setOpen(false); }} style={styles.todayBtn}>
              <Text style={[styles.todayText, { color: colors.pt }]}>Today</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, marginBottom: 12 },
  fieldText: { fontFamily: 'Inter_500Medium', fontSize: 15 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  sheet: { borderRadius: 20, borderWidth: 1, padding: 14 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  month: { fontFamily: 'Unbounded_700Bold', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.2857%', height: 44, alignItems: 'center', justifyContent: 'center' },
  dow: { fontFamily: 'SpaceMono_700Bold', fontSize: 11 },
  day: { borderRadius: 22 },
  dayText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  todayBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  todayText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
});
