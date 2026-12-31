import { Alert } from 'react-native';
import { toast } from './toast';
import { notify } from './notify';

/**
 * Asks "Delete <name>?" (naming exactly what goes), then removes it from the screen at once and shows an Undo toast.
 * The real delete is only sent after the toast has gone, so Undo is a true undo, not a cleanup.
 */
export function deleteWithUndo(o: {
  kind: string; name: string; detail?: string; confirmLabel?: string;
  remove: () => void; restore: () => void; commit: () => Promise<any>; after?: () => void;
}) {
  Alert.alert(
    `${o.confirmLabel || 'Delete'} ${o.kind}?`,
    `"${o.name}" will be ${o.confirmLabel ? o.confirmLabel.toLowerCase() + 'd' : 'deleted'}.${o.detail ? ' ' + o.detail : ''}`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: o.confirmLabel || 'Delete', style: 'destructive', onPress: () => {
          o.remove();
          toast.show({
            kind: 'info', title: `${o.confirmLabel ? o.confirmLabel + 'd' : 'Deleted'} "${o.name}"`, duration: 6000,
            action: { label: 'Undo', onPress: o.restore },
            onExpire: async () => {
              try { await o.commit(); o.after?.(); }
              catch (e: any) { o.restore(); notify('Could not delete', e?.response?.data?.error || e?.response?.data?.message || e?.message || 'Something went wrong. It is back in the list.'); }
            },
          });
        },
      },
    ]
  );
}
