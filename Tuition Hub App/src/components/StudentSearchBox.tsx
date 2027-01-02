import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import client from '../api/client';
import { useTheme } from '../context/ThemeContext';

// Find any student by name, ID or mobile number from the home screen and open their profile.
export default function StudentSearchBox() {
  const { colors } = useTheme();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [list, setList] = useState<any[] | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) { setList(null); return; }
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const res = await client.get('/teacher/students/search', { params: { q: text } });
        if (mine === seq.current) setList(res.data?.students || []);
      } catch { if (mine === seq.current) setList([]); }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <View style={{ marginBottom: 14 }}>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Find a student (name, ID or mobile)"
        placeholderTextColor={colors.fdd}
        accessibilityLabel="Find a student by name, ID or mobile number"
        autoCorrect={false}
        style={{ borderWidth: 1, borderColor: colors.b, backgroundColor: colors.card, color: colors.fg, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14 }}
      />
      {list ? (
        <View style={{ marginTop: 6, borderWidth: 1, borderColor: colors.b, backgroundColor: colors.card, borderRadius: 14, overflow: 'hidden' }}>
          {list.length === 0 ? <Text style={{ color: colors.fdd, padding: 12, fontSize: 13 }}>No student found.</Text> : list.map((s) => (
            <Pressable key={s._id} onPress={() => { setQ(''); setList(null); router.push({ pathname: '/(tabs)/students', params: { open: s._id } } as any); }}
              style={{ paddingHorizontal: 14, paddingVertical: 10, opacity: s.isActive ? 1 : 0.6 }}>
              <Text style={{ color: colors.fg, fontWeight: '700', fontSize: 14 }}>{s.studentName}{s.isActive ? '' : ' (left)'}</Text>
              <Text style={{ color: colors.fdd, fontSize: 12 }}>{s.studentId} · {s.batch} · {s.academicYear}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
