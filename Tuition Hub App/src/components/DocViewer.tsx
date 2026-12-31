import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, StyleSheet, Linking, Platform, ActivityIndicator, Alert, Image, ScrollView } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { registerDocOpener, resolveDoc } from '../utils/docs';
import { Tap } from './ui';

// The in-app viewer for PDFs, Google Drive links, videos, images and web pages.
// Mounted once in the root layout; screens call openDoc(url, title).
export default function DocViewerHost() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [doc, setDoc] = useState<{ url: string; title?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const web = useRef<WebView>(null);

  useEffect(() => { registerDocOpener((d) => { setLoading(true); setFailed(false); setDoc(d); }); return () => registerDocOpener(null); }, []);

  const r = doc ? resolveDoc(doc.url) : null;

  const external = () => doc && Linking.openURL(doc.url).catch(() => Alert.alert('Cannot open', 'No app can open this link.'));

  // Download the file, then hand it to the phone's share sheet (save to Files, WhatsApp, print...).
  const share = async () => {
    if (!doc || busy) return;
    setBusy(true);
    try {
      const name = (doc.title || 'document').replace(/[^\w.-]+/g, '_').slice(0, 40);
      const isPdf = r?.kind === 'pdf';
      const target = new File(Paths.cache, `${name}${isPdf && !/\.pdf$/i.test(name) ? '.pdf' : ''}`);
      if (target.exists) target.delete();
      const out = await File.downloadFileAsync(doc.url, target);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(out.uri, isPdf ? { mimeType: 'application/pdf' } : undefined);
      else Alert.alert('Saved', 'The file was downloaded.');
    } catch {
      Alert.alert('Could not download', 'Open it in your browser instead.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Open in browser', onPress: external }]);
    } finally { setBusy(false); }
  };

  if (!doc || !r) return null;

  return (
    <Modal visible animationType="slide" onRequestClose={() => setDoc(null)} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={[styles.bar, { paddingTop: insets.top + 8, backgroundColor: colors.card, borderBottomColor: colors.b }]}>
          <Tap onPress={() => setDoc(null)} label="Close" style={styles.barBtn}><Ionicons name="close" size={24} color={colors.fg} /></Tap>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.fg }]} numberOfLines={1}>{doc.title || 'Document'}</Text>
            <Text style={[styles.kind, { color: colors.fdd }]}>{r.kind === 'pdf' ? 'PDF' : r.kind === 'drive' ? 'Google Drive' : r.kind === 'video' ? 'Video' : r.kind === 'image' ? 'Image' : 'Web page'}</Text>
          </View>
          <Tap onPress={share} label="Download or share" style={styles.barBtn} disabled={busy}>
            {busy ? <ActivityIndicator size="small" color={colors.pt} /> : <Ionicons name="share-outline" size={22} color={colors.pt} />}
          </Tap>
          <Tap onPress={external} label="Open in browser" style={styles.barBtn}><Ionicons name="open-outline" size={22} color={colors.pt} /></Tap>
        </View>

        <View style={{ flex: 1 }}>
          {Platform.OS === 'web' ? (
            <View style={styles.center}><Text style={{ color: colors.fdd, fontFamily: 'Inter_500Medium' }}>Open this document in your browser.</Text></View>
          ) : r.kind === 'image' ? (
            <ScrollView maximumZoomScale={4} minimumZoomScale={1} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
              <Image source={{ uri: r.src }} style={{ width: '100%', height: 520 }} resizeMode="contain" onLoadEnd={() => setLoading(false)} onError={() => { setLoading(false); setFailed(true); }} />
            </ScrollView>
          ) : (
            <WebView
              ref={web}
              source={{ uri: r.src }}
              style={{ flex: 1, backgroundColor: colors.bg }}
              onLoadEnd={() => setLoading(false)}
              onError={() => { setLoading(false); setFailed(true); }}
              onHttpError={() => { setLoading(false); setFailed(true); }}
              allowsFullscreenVideo
              javaScriptEnabled
              domStorageEnabled
              setSupportMultipleWindows={false}
              originWhitelist={['https://*', 'http://*']}
              startInLoadingState={false}
            />
          )}
          {loading && !failed ? (
            <View style={[styles.center, StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} pointerEvents="none">
              <ActivityIndicator size="large" color={colors.p} />
              <Text style={[styles.kind, { color: colors.fdd, marginTop: 12 }]}>Opening document</Text>
            </View>
          ) : null}
          {failed ? (
            <View style={[styles.center, StyleSheet.absoluteFill, { backgroundColor: colors.bg, padding: 28, gap: 14 }]}>
              <Ionicons name="cloud-offline-outline" size={44} color={colors.pt} />
              <Text style={{ fontFamily: 'Unbounded_700Bold', fontSize: 15, color: colors.fg, textAlign: 'center' }}>Could not open it here</Text>
              <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 13, color: colors.fdd, textAlign: 'center' }}>Check your internet, or open the file in another app.</Text>
              <Tap onPress={external} style={[styles.failBtn, { backgroundColor: colors.p }]}><Text style={styles.failText}>Open in browser</Text></Tap>
              <Tap onPress={share} style={[styles.failBtn, { borderWidth: 1.5, borderColor: colors.pt }]}><Text style={[styles.failText, { color: colors.pt }]}>Download</Text></Tap>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingBottom: 10, borderBottomWidth: 1 },
  barBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Unbounded_700Bold', fontSize: 13 },
  kind: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 2 },
  center: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  failBtn: { minHeight: 46, borderRadius: 99, paddingHorizontal: 26, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  failText: { fontFamily: 'Unbounded_700Bold', fontSize: 11, letterSpacing: 0.8, color: '#fff', textTransform: 'uppercase' },
});
