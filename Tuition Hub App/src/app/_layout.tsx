import { Slot, useRouter, useSegments } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { startUpdates, routeFor, watchForeground } from '../utils/push';
import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { View, StatusBar } from 'react-native';
import { enableScreens } from 'react-native-screens';
import { useFonts, Unbounded_700Bold, Unbounded_900Black } from '@expo-google-fonts/unbounded';
import { SpaceMono_400Regular, SpaceMono_700Bold } from '@expo-google-fonts/space-mono';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import AnimatedSplash from '../components/AnimatedSplash';
import DocViewerHost from '../components/DocViewer';
import ToastHost from '../components/ToastHost';
import UpdateNotice from '../components/UpdateNotice';
import OfflineBanner from '../components/OfflineBanner';
import StatusMask from '../components/StatusMask';
import { initOutbox } from '../api/outbox';

SplashScreen.preventAutoHideAsync();

// Real native screens: inactive tabs get display:none, so nothing bleeds through from a tab visited earlier.
enableScreens(true);

const RootLayoutNav = () => {
  const { user, isLoading, adding } = useAuth();
  const { colors, isDark } = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const [splashDone, setSplashDone] = useState(false);

  const [fontsLoaded] = useFonts({
    Unbounded_700Bold, Unbounded_900Black,
    SpaceMono_400Regular, SpaceMono_700Bold,
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
  });

  // Hand over from the (blank) native splash to our animated one as soon as fonts are in.
  useEffect(() => { if (fontsLoaded) SplashScreen.hideAsync(); }, [fontsLoaded]);

  const ready = fontsLoaded && !isLoading;
  useEffect(() => initOutbox(), []);

  // Already signed in when the app opens: make sure this phone is registered for notifications, and open the right screen on tap.
  useEffect(() => { if (user) startUpdates(user.role); }, [user?.id]);
  useEffect(() => watchForeground(), []);
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const to = routeFor((r.notification.request.content.data as any)?.screen);
      if (to) setTimeout(() => router.push(to as any), 300);
    });
    return () => sub.remove();
  }, []);
  // Tapped while the app was closed: the tap happened before the listener above existed, so ask for it once the app is ready.
  const coldTapHandled = useRef(false);
  useEffect(() => {
    if (!ready || !user || coldTapHandled.current) return;
    coldTapHandled.current = true;
    (async () => {
      try {
        const last = Notifications.getLastNotificationResponse();
        if (!last) return;
        // The same tap stays "last" on later starts, so remember which one was already opened.
        const id = String(last.notification.request.identifier);
        if ((await AsyncStorage.getItem('last_tap_id')) === id) return;
        await AsyncStorage.setItem('last_tap_id', id);
        const to = routeFor((last.notification.request.content.data as any)?.screen);
        if (to) setTimeout(() => router.push(to as any), 600);
      } catch { /* nothing to open */ }
    })();
  }, [ready, user?.id]);

  useEffect(() => {
    if (!ready) return;
    const inAuthGroup = (segments[0] as string) === '(auth)';
    const inTabsGroup = (segments[0] as string) === '(tabs)';
    if (!user && !inAuthGroup) router.replace('/');
    else if (user && !inTabsGroup && !adding) router.replace('/(tabs)/dashboard');
  }, [user, ready, segments, adding]);

  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />
      {/* The app boots underneath the splash, so data is loading while the logo builds. */}
      {/* keyed by account: switching child starts every screen fresh, so nothing of the other child is left on screen */}
      {!isLoading && <View key={user?.id || 'out'} style={{ flex: 1 }}><Slot /></View>}
      <DocViewerHost />
      <StatusMask />
      <ToastHost />
      <UpdateNotice />
      <OfflineBanner />
      {!splashDone && <AnimatedSplash ready={ready} onDone={() => setSplashDone(true)} />}
    </View>
  );
};

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RootLayoutNav />
      </AuthProvider>
    </ThemeProvider>
  );
}
