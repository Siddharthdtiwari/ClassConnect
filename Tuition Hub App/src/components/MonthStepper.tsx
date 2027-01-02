import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import type { AyMonth } from '../utils/academicYear';

// "‹ December 2026 ›": previous and next month of the academic year. Nothing to pick from a list; the arrows stop at May and April.
export default function MonthStepper({ months, index, onChange }: { months: AyMonth[]; index: number; onChange: (i: number) => void }) {
  const { colors } = useTheme();
  const m = months[index] || months[0];
  const btn = { width: 48, height: 48, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }} accessibilityRole="adjustable">
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Previous month" disabled={index <= 0} onPress={() => onChange(index - 1)} style={[btn, { opacity: index <= 0 ? 0.3 : 1 }]}>
        <Ionicons name="chevron-back" size={22} color={colors.fg} />
      </TouchableOpacity>
      <Text style={{ color: colors.fg, fontSize: 15, fontWeight: '800' }}>{m.name} {m.year}</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Next month" disabled={index >= months.length - 1} onPress={() => onChange(index + 1)} style={[btn, { opacity: index >= months.length - 1 ? 0.3 : 1 }]}>
        <Ionicons name="chevron-forward" size={22} color={colors.fg} />
      </TouchableOpacity>
    </View>
  );
}
