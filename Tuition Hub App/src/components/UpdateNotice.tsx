import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Platform, Linking } from 'react-native';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import * as SecureStore from 'expo-secure-store';
import client from '../api/client';
import { useTheme } from '../context/ThemeContext';

const parts = (v: string) => String(v || '0').split('.').map((n) => parseInt(n, 10) || 0);
const older = (a: string, b: string) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; };

const DAY = 6 * 60 * 60 * 1000; // looks every 6 hours
const LAST = 'upd_version_check';
const MUST = 'upd_version_required';

type Info = { latest: string; min: string; url: string; notes: string };

// On each start: asks the server if a newer app exists. If so, offers to download it right here (with a progress bar)
// and then opens Android's installer. A version older than "min" cannot be dismissed.
export default function UpdateNotice() {
  const { colors } = useTheme();
  const [info, setInfo] = useState<Info | null>(null);
  const [required, setRequired] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const dl = useRef<FileSystem.DownloadResumable | null>(null);

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        // Looks every 6 hours (a required update is asked again at every start until it is done).
        const last = Number((await SecureStore.getItemAsync(LAST).catch(() => null)) || 0);
        const mustAsk = (await SecureStore.getItemAsync(MUST).catch(() => null)) === '1';
        if (!mustAsk && Date.now() - last < DAY) return;
        const mine = Constants.expoConfig?.version || '1.0.0';
        const { data } = await client.get('/app-version');
        await SecureStore.setItemAsync(LAST, String(Date.now())).catch(() => {});
        const needs = !!data?.url && older(mine, data.latest);
        await SecureStore.setItemAsync(MUST, needs && older(mine, data.min) ? '1' : '0').catch(() => {});
        if (needs) {
          setRequired(older(mine, data.min));
          setInfo(data);
        }
      } catch { /* offline or server asleep: try next start */ }
    }, 4000);
    return () => clearTimeout(t);
  }, []);

  const start = async () => {
    if (!info) return;
    setError('');
    if (Platform.OS !== 'android') { Linking.openURL(info.url).catch(() => {}); return; }
    // Never download an installer over plain http.
    if (!/^https:\/\//i.test(info.url) && !__DEV__) { setError('The update link is not secure, so it was not downloaded. Please tell the centre.'); return; }
    try {
      setProgress(0);
      const target = (FileSystem.cacheDirectory || '') + 'tuition-hub-update.apk';
      await FileSystem.deleteAsync(target, { idempotent: true });
      dl.current = FileSystem.createDownloadResumable(info.url, target, {}, (p) => {
        if (p.totalBytesExpectedToWrite > 0) setProgress(p.totalBytesWritten / p.totalBytesExpectedToWrite);
      });
      const res = await dl.current.downloadAsync();
      if (!res || res.status !== 200) throw new Error('Download failed');
      // If the server publishes a checksum, the file must match it before the installer is opened.
      if ((info as any).md5) {
        const got = await FileSystem.getInfoAsync(res.uri, { md5: true } as any);
        if (!(got as any).md5 || String((got as any).md5).toLowerCase() !== String((info as any).md5).toLowerCase()) {
          await FileSystem.deleteAsync(res.uri, { idempotent: true });
          throw new Error('Checksum mismatch');
        }
      }
      const uri = await FileSystem.getContentUriAsync(res.uri);
      setProgress(1);
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: uri, flags: 1, type: 'application/vnd.android.package-archive' });
    } catch (e: any) {
      setProgress(null);
      setError('Could not download the update. Check your internet and try again.');
    }
  };

  if (!info) return null;
  const busy = progress !== null && !error;
  const pct = Math.round((progress || 0) * 100);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => { if (!required && !busy) setInfo(null); }}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.bg, borderColor: colors.b }]}>
          <Text style={[styles.title, { color: colors.fg }]}>{required ? 'Update needed' : 'Update available'}</Text>
          <Text style={[styles.body, { color: colors.fdd }]}>
            {required ? 'Please update to keep using the app. ' : ''}Version {info.latest} is ready.{info.notes ? `\n\n${info.notes}` : ''}
          </Text>
          {busy && (
            <View style={{ marginTop: 16 }}>
              <View style={[styles.track, { backgroundColor: colors.b }]}><View style={[styles.fill, { width: `${pct}%`, backgroundColor: colors.pm }]} /></View>
              <Text style={[styles.pct, { color: colors.fdd }]}>{pct < 100 ? `Downloading… ${pct}%` : 'Done. Tap Install on the next screen.'}</Text>
            </View>
          )}
          {!!error && <Text style={[styles.err, { color: colors.rt }]}>{error}</Text>}
          {!busy || pct >= 100 ? (
            <TouchableOpacity accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.pm }]} onPress={start}>
              <Text style={styles.btnText}>{pct >= 100 ? 'OPEN INSTALLER AGAIN' : 'UPDATE NOW'}</Text>
            </TouchableOpacity>
          ) : null}
          {!required && !busy && (
            <TouchableOpacity accessibilityRole="button" style={styles.later} onPress={() => setInfo(null)}>
              <Text style={[styles.laterText, { color: colors.fdd }]}>Not now</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 420, borderRadius: 24, borderWidth: 1, padding: 24 },
  title: { fontFamily: 'Unbounded_900Black', fontSize: 20, marginBottom: 8 },
  body: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 21 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
  pct: { fontFamily: 'SpaceMono_400Regular', fontSize: 12, marginTop: 8 },
  err: { fontFamily: 'Inter_600SemiBold', fontSize: 13, marginTop: 12 },
  btn: { marginTop: 20, minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontFamily: 'Inter_700Bold', letterSpacing: 1.2, fontSize: 14 },
  later: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  laterText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
