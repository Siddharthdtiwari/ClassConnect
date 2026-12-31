import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnline } from '../api/network';
import { pendingCount, subscribeOutbox, isSyncing } from '../api/outbox';

// A slim strip at the very top: offline status, and how many changes are waiting to be sent.
export default function OfflineBanner() {
  const online = useOnline();
  const insets = useSafeAreaInsets();
  const [, tick] = useState(0);
  useEffect(() => subscribeOutbox(() => tick((n) => n + 1)), []);
  const pending = pendingCount();
  if (online && pending === 0) return null;
  const text = !online
    ? `Offline. Showing saved data${pending ? `. ${pending} change${pending === 1 ? '' : 's'} will sync later` : ''}`
    : isSyncing() ? 'Syncing your changes' : `${pending} change${pending === 1 ? '' : 's'} waiting to sync`;
  return (
    <View pointerEvents="none" style={[styles.bar, { paddingTop: insets.top + 4, backgroundColor: online ? '#7c3aed' : '#374151' }]} accessibilityLiveRegion="polite">
      <Ionicons name={online ? 'sync' : 'cloud-offline-outline'} size={14} color="#fff" />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 150, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingBottom: 5 },
  text: { fontFamily: 'Inter_600SemiBold', fontSize: 11.5, color: '#fff' },
});
