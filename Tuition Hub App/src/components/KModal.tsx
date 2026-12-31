import React, { useEffect, useState } from 'react';
import { Modal as RNModal, ModalProps, View, Keyboard, Platform } from 'react-native';
import ToastHost, { sheetOpened, sheetClosed } from './ToastHost';

/** Height of the on-screen keyboard (0 when closed). */
export function useKeyboardHeight() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const s = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setH(e.endCoordinates?.height || 0));
    const d = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setH(0));
    return () => { s.remove(); d.remove(); };
  }, []);
  return h;
}

/**
 * Drop-in replacement for React Native's Modal. When the keyboard opens, the sheet rises above it,
 * so the box you are typing in is never hidden behind the keyboard.
 */
export function Modal({ children, ...props }: ModalProps) {
  const kb = useKeyboardHeight();
  useEffect(() => { if (!props.visible) return; sheetOpened(); return () => sheetClosed(); }, [props.visible]);
  return (
    <RNModal statusBarTranslucent navigationBarTranslucent {...props}>
      <View style={{ flex: 1, paddingBottom: kb }}>{children}<ToastHost inSheet /></View>
    </RNModal>
  );
}
export default Modal;
