import React from 'react';
import { View, Text, ScrollView, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Modal } from './KModal';
import { useTheme } from '../context/ThemeContext';
import { Tap } from './ui';

/** A bottom sheet for long forms: fixed title, scrolling sections, and a Save button that never scrolls away. */
export function FormSheet({ visible, title, onClose, footer, children }: { visible: boolean; title: string; onClose: () => void; footer: React.ReactNode; children: React.ReactNode }) {
  const { colors } = useTheme();
  const inset = useSafeAreaInsets().bottom;
  // keep the Save button clear of the phone's navigation bar (the sheet is drawn behind it)
  const clear = Platform.OS === 'android' ? Math.max(inset, 48) + 8 : Math.max(inset, 20);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.b }]}>
          <View style={styles.head}>
            <Text style={[styles.title, { color: colors.fg }]} accessibilityRole="header">{title}</Text>
            <Tap onPress={onClose} label="Close" style={styles.close}><Ionicons name="close" size={22} color={colors.fd} /></Tap>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }}>{children}</ScrollView>
          <View style={[styles.foot, { borderTopColor: colors.b, paddingBottom: clear }]}>{footer}</View>
        </View>
      </View>
    </Modal>
  );
}

export function FormSection({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.section, { borderColor: colors.b, backgroundColor: colors.bg2 }]}>
      <Text style={[styles.sTitle, { color: colors.p }]}>{title.toUpperCase()}</Text>
      {hint ? <Text style={[styles.hint, { color: colors.fdd }]}>{hint}</Text> : null}
      {children}
    </View>
  );
}

export function FieldLabel({ children, required }: { children: string; required?: boolean }) {
  const { colors } = useTheme();
  return <Text style={[styles.label, { color: colors.fdd }]}>{children}{required ? <Text style={{ color: colors.rt }}> *</Text> : null}</Text>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  title: { fontFamily: 'Unbounded_700Bold', fontSize: 17, flex: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  foot: { padding: 16, paddingBottom: 20, borderTopWidth: StyleSheet.hairlineWidth },
  section: { borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 12 },
  sTitle: { fontFamily: 'SpaceMono_700Bold', fontSize: 10.5, letterSpacing: 1.4, marginBottom: 6 },
  hint: { fontFamily: 'Inter_400Regular', fontSize: 12, marginBottom: 6 },
  label: { fontFamily: 'SpaceMono_700Bold', fontSize: 10.5, letterSpacing: 1, marginTop: 8, marginBottom: 4 },
});
