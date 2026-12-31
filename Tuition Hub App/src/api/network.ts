import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

let online = true;
const subs = new Set<(o: boolean) => void>();
NetInfo.addEventListener((s) => {
  const o = s.isConnected !== false && s.isInternetReachable !== false;
  if (o !== online) { online = o; subs.forEach((f) => f(o)); }
});
NetInfo.fetch().then((s) => { online = s.isConnected !== false && s.isInternetReachable !== false; subs.forEach((f) => f(online)); }).catch(() => {});

export const isOnline = () => online;
export const onNetwork = (f: (o: boolean) => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function useOnline() {
  const [o, setO] = useState(online);
  useEffect(() => { setO(online); return onNetwork(setO); }, []);
  return o;
}
