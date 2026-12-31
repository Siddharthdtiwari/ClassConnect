import React, { useMemo, useState } from 'react';
import { View, TextInput, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { SortChips, Tap } from './ui';
import { sortItems, SortMode } from '../utils/sort';

type Opt = { key: SortMode; label: string };
export const SORTS: Record<string, Opt> = {
  name: { key: 'name', label: 'Name' }, number: { key: 'number', label: 'Number' },
  newest: { key: 'newest', label: 'Newest' }, oldest: { key: 'oldest', label: 'Oldest' }, score: { key: 'score', label: 'Top' },
};

/**
 * One search box + sort chips + a clear "nothing matches" message, shared by every list.
 * const list = useListView(items, { text: (x) => `${x.name} ${x.id}`, name: (x) => x.name, date: (x) => x.date }, ['name','number']);
 * Put {list.tools} above the rows and render list.rows. Use {list.none} when rows is empty but items is not.
 */
export function useListView<T>(items: T[], get: { text: (t: T) => string; name: (t: T) => string; date?: (t: T) => any; score?: (t: T) => number }, modes: (keyof typeof SORTS)[] = ['name'], placeholder = 'Search') {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<SortMode>(SORTS[modes[0]].key);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = needle ? items.filter((x) => get.text(x).toLowerCase().includes(needle)) : items;
    return sortItems(filtered, mode, get);
  }, [items, q, mode]);
  const tools = (
    <View style={{ marginBottom: 4 }}>
      <View style={[styles.box, { backgroundColor: colors.card, borderColor: colors.b }]}>
        <Ionicons name="search" size={16} color={colors.fdd} />
        <TextInput value={q} onChangeText={setQ} placeholder={placeholder} placeholderTextColor={colors.fdd} style={[styles.input, { color: colors.fg }]} returnKeyType="search" autoCorrect={false} accessibilityLabel={placeholder} />
        {q ? <Tap onPress={() => setQ('')} label="Clear search" style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginRight: -8 }}><Ionicons name="close-circle" size={18} color={colors.fdd} /></Tap> : null}
      </View>
      {modes.length > 1 && <SortChips value={mode} onChange={setMode} options={modes.map((m) => SORTS[m])} />}
    </View>
  );
  const none = q.trim() && items.length > 0 && rows.length === 0 ? (
    <View style={{ alignItems: 'center', padding: 32 }}>
      <Ionicons name="search-outline" size={40} color={colors.fdd} />
      <Text style={{ color: colors.fd, fontFamily: 'Inter_600SemiBold', marginTop: 8, textAlign: 'center' }}>{`No results for "${q.trim()}"`}</Text>
      <Tap onPress={() => setQ('')} label="Clear search" style={{ marginTop: 8, minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}><Text style={{ color: colors.p, fontFamily: 'Inter_600SemiBold' }}>Clear search</Text></Tap>
    </View>
  ) : null;
  return { rows, tools, none, query: q };
}
const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 10, paddingHorizontal: 12, minHeight: 44, borderRadius: 14, borderWidth: 1 },
  input: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 14, paddingVertical: 8 },
});
