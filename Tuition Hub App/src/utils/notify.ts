import { Alert, AlertButton } from 'react-native';
import { toast, ToastKind } from './toast';
import { isOnline } from '../api/network';

const ERR = /error|fail|invalid|wrong|cannot|can't|unable|denied|required|missing|not allowed|offline|incorrect|expired/i;
const OK = /success|saved|done|added|created|updated|deleted|sent|marked|recorded|copied|imported|verified|generated|complete/i;

/**
 * Drop-in for Alert.alert. A plain message (no buttons) becomes a toast that fades by itself;
 * a question with buttons (Delete? Cancel / Delete) stays a real dialog.
 */
export function notify(title: string, message?: string, buttons?: AlertButton[], options?: any) {
  if (buttons && buttons.length > 0) { Alert.alert(title, message, buttons, options); return; }
  const kind: ToastKind = ERR.test(title) ? 'error' : OK.test(title) || OK.test(message || '') ? 'success' : 'info';
  // Offline, a change is only kept on the phone, and the app already says so. Do not also claim it reached the server.
  if (kind === 'success' && !isOnline() && /success|saved|added|created|updated|deleted|marked|recorded|sent/i.test(title + ' ' + (message || ''))) return;
  toast.show({ kind, title, message });
}
