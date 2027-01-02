// Downloads a PDF the server makes (fee sheet, defaulters, student directory...) with the person's own login,
// then opens the phone's share sheet (save to Files, WhatsApp, print).
import { Alert } from 'react-native';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import client from '../api/client';

export async function downloadPdf(path: string, params: Record<string, string | number> | undefined, filename: string): Promise<boolean> {
  try {
    const res = await client.get(path, { params, responseType: 'arraybuffer', timeout: 60000 });
    const bytes = new Uint8Array(res.data as ArrayBuffer);
    // A real PDF starts with "%PDF"; anything else is an error message from the server.
    if (bytes.length < 100 || bytes[0] !== 0x25 || bytes[1] !== 0x50 || bytes[2] !== 0x44 || bytes[3] !== 0x46) {
      Alert.alert('Could not make the PDF', 'The server could not prepare this file. Please try again.');
      return false;
    }
    const safe = filename.replace(/[^\w.-]+/g, '_').slice(0, 60);
    const target = new File(Paths.cache, safe);
    if (target.exists) target.delete();
    target.create();
    target.write(bytes);
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(target.uri, { mimeType: 'application/pdf', dialogTitle: safe });
    else Alert.alert('Saved', 'The file was saved on this phone.');
    return true;
  } catch (e: any) {
    const status = e?.response?.status;
    Alert.alert(
      status === 403 ? 'Not allowed' : 'Could not download',
      status === 403 ? 'Only the admin or owner can download this.' : e?.response ? 'The server could not prepare this file. Please try again.' : 'Check your internet connection and try again.',
    );
    return false;
  }
}
