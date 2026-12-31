// A tiny toast store: toast.show(...) from anywhere, <ToastHost /> draws it.
export type ToastKind = 'success' | 'error' | 'info';
export interface ToastItem { id: number; kind: ToastKind; title: string; message?: string; action?: { label: string; onPress: () => void }; duration: number; onExpire?: () => void; }
type Listener = (t: ToastItem | null) => void;
let current: ToastItem | null = null;
let timer: any = null;
let seq = 0;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l(current));
export const subscribeToast = (l: Listener) => { listeners.add(l); l(current); return () => { listeners.delete(l); }; };

function finish(item: ToastItem, expired: boolean) {
  if (current?.id !== item.id) return;
  clearTimeout(timer); current = null; emit();
  if (expired) item.onExpire?.();
}
export const toast = {
  show(opts: { kind?: ToastKind; title: string; message?: string; action?: ToastItem['action']; duration?: number; onExpire?: () => void }) {
    if (current) { const prev = current; clearTimeout(timer); current = null; prev.onExpire?.(); } // a new toast finishes the old one (a pending delete is committed)
    const item: ToastItem = { id: ++seq, kind: opts.kind || 'info', title: opts.title, message: opts.message, action: opts.action && { label: opts.action.label, onPress: () => { opts.action!.onPress(); finish(item, false); } }, duration: opts.duration ?? (opts.kind === 'error' ? 5000 : 3200), onExpire: opts.onExpire };
    current = item; emit();
    timer = setTimeout(() => finish(item, true), item.duration);
    return item.id;
  },
  dismiss() { if (current) finish(current, true); },
};
