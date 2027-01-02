import React, { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, runOnJS, Easing } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useTheme } from '../context/ThemeContext';

// The website's logo loader: the Tuition Hub mark builds itself, then holds.
// It plays while the app boots underneath, so it adds no waiting on top of the load.
const BUILD_MS = 2500; // length of the build animation
const MIN_MS = 2700;   // never leave sooner than this, so the animation is seen in full

export default function AnimatedSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const w = Math.min(width * 0.68, 300);
  const h = w * (234 / 288);
  const opacity = useSharedValue(1);
  const [still, setStill] = useState(false);
  const started = useRef(Date.now());
  const [minPassed, setMinPassed] = useState(false);

  useEffect(() => {
    // The full animation plays the first time after an install or update; after that the logo just shows until the app is ready.
    const stamp = 'splash_seen_' + (Constants.expoConfig?.version || '0');
    let b: any;
    const a = setTimeout(() => setStill(true), BUILD_MS);   // swap to the finished frame so the animation never loops
    AsyncStorage.getItem(stamp).then((seen) => {
      if (seen) { setStill(true); b = setTimeout(() => setMinPassed(true), 400); }
      else { AsyncStorage.setItem(stamp, '1').catch(() => {}); b = setTimeout(() => setMinPassed(true), MIN_MS); }
    }).catch(() => { b = setTimeout(() => setMinPassed(true), MIN_MS); });
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);

  useEffect(() => {
    if (ready && minPassed) {
      opacity.value = withTiming(0, { duration: 260, easing: Easing.out(Easing.quad) }, (fin) => { if (fin) runOnJS(onDone)(); });
    }
  }, [ready, minPassed]);

  const a = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: colors.bg }, a]} pointerEvents="auto" accessibilityLabel="Tuition Hub is loading">
      <Image
        source={still ? require('../../assets/images/logo-final.png') : require('../../assets/images/logo-build.webp')}
        style={{ width: w, height: h }}
        resizeMode="contain"
        fadeDuration={0}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', justifyContent: 'center', zIndex: 100 } });
