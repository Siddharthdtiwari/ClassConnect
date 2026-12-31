import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { swrGet } from '../api/cache';
import { Tap } from './ui';

// Notices from teachers, at the top of the student dashboard. Shows nothing when there are none.
export default function NoticesCard() {
  const { colors, isDark } = useTheme();
  const [notices, setNotices] = useState<any[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => { swrGet('/student/notices', (d: any) => setNotices(d?.notices || [])).catch(() => {}); }, []);
  if (!notices.length) return null;
  const shown = all ? notices : notices.slice(0, 3);
  const when = (d: any) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.b }]}>
      <View style={styles.head}>
        <Ionicons name="notifications-outline" size={20} color={colors.pt} />
        <Text style={[styles.title, { color: colors.fg }]}>Notices</Text>
        <View style={[styles.count, { backgroundColor: isDark ? 'rgba(189,224,69,0.16)' : 'rgba(189,224,69,0.5)' }]}><Text style={[styles.countText, { color: isDark ? colors.l : '#2f3d00' }]}>{notices.length}</Text></View>
      </View>
      {shown.map((n, i) => {
        const on = open === n._id;
        return (
          <Tap key={n._id} onPress={() => setOpen(on ? null : n._id)} label={`${n.title}. ${on ? 'Tap to collapse' : 'Tap to read'}`}
            style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.b }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
              <Text style={[styles.nTitle, { color: colors.fg, flex: 1 }]}>{n.title}</Text>
              <Text style={[styles.when, { color: colors.fdd }]}>{when(n.createdAt)}</Text>
            </View>
            <Text style={[styles.msg, { color: colors.fd }]} numberOfLines={on ? undefined : 2}>{n.message}</Text>
            {on ? <Text style={[styles.from, { color: colors.fdd }]}>From {n.createdByName}</Text> : null}
          </Tap>
        );
      })}
      {notices.length > 3 ? (
        <Tap onPress={() => setAll(!all)} label={all ? 'Show fewer notices' : `Show all ${notices.length} notices`} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: colors.pt }}>{all ? 'Show fewer' : `Show all ${notices.length}`}</Text>
        </Tap>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 14, borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  title: { fontFamily: 'Unbounded_700Bold', fontSize: 15, flex: 1 },
  count: { minWidth: 26, height: 22, borderRadius: 11, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: 'SpaceMono_700Bold', fontSize: 11 },
  row: { paddingVertical: 12, gap: 4 },
  nTitle: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  when: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', marginTop: 2 },
  msg: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19 },
  from: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 2 },
});
