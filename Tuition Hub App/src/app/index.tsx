import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, Image, Keyboard, Platform, Pressable, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, FadeInDown, useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { useAuth } from '../context/AuthContext';
import client from '../api/client';
import PremiumButton from '../components/PremiumButton';
import GlassInput from '../components/GlassInput';
import { Tap } from '../components/ui';
import { useTheme } from '../context/ThemeContext';

export default function LoginScreen() {
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [kb, setKb] = useState(0);
  const { login, adding, cancelAdding } = useAuth();
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollView>(null);
  const pwRef = useRef<TextInput>(null);

  // On Android the window does not shrink for the keyboard (edge-to-edge), so we make room ourselves:
  // pad the page by the keyboard's height and shrink the logo, so the fields and the button stay in view.
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      setKb(e.endCoordinates?.height || 0);
      setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 60);
    });
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const logoH = useSharedValue(1);
  useEffect(() => { logoH.value = withTiming(kb ? 0 : 1, { duration: 220, easing: Easing.out(Easing.quad) }); }, [kb]);
  const logoStyle = useAnimatedStyle(() => ({ opacity: 0.25 + 0.75 * logoH.value, transform: [{ scale: 0.55 + 0.45 * logoH.value }], height: 70 + 80 * logoH.value, marginBottom: 6 + 18 * logoH.value }));

  const handleLogin = async () => {
    if (loading) return;
    if (!id.trim() || !password) { setErrorMsg(role === 'student' ? 'Enter your Student ID and password.' : 'Enter your Faculty ID and password.'); return; }
    Keyboard.dismiss();
    setLoading(true);
    setErrorMsg('');
    try {
      const endpoint = role === 'student' ? '/auth/student/login' : '/auth/teacher/login';
      const trimmedId = id.trim().toUpperCase();
      const payload = role === 'student' ? { studentId: trimmedId, password } : { teacherId: trimmedId, password };
      const response = await client.post(endpoint, payload);
      const { token, user } = response.data;
      await login(token, user);
    } catch (error: any) {
      setErrorMsg(error.response?.data?.error || (error.request && !error.response ? 'Cannot reach the server. Check your internet and try again.' : 'Login failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const logoW = Math.min(width * 0.6, 240);

  return (
    <ScrollView
      ref={scroller}
      style={{ flex: 1 }}
      contentContainerStyle={[styles.content, { paddingBottom: kb + 28 }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {/* Centered logo */}
      <Animated.View style={[styles.logoWrap, logoStyle]}>
        <Image source={require('../../assets/images/logo-final.png')} style={{ width: logoW, height: logoW * (234 / 288) }} resizeMode="contain" accessibilityLabel="Tuition Hub" />
      </Animated.View>

      <Animated.View entering={FadeInDown.duration(420)} style={{ alignItems: 'center', marginBottom: 22 }}>
        <Text style={[styles.title, { color: colors.fg }]}>{adding ? 'Add ' : 'Sign '}<Text style={{ color: colors.pt }}>{adding ? 'account' : 'in'}</Text></Text>
        <Text style={[styles.sub, { color: colors.fdd }]}>{adding ? 'Sign in with the other child’s ID' : 'Student and faculty portal'}</Text>
      </Animated.View>

      <Animated.View entering={FadeInDown.duration(420).delay(90)} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.b }]}>
        {/* Role toggle */}
        <View style={[styles.roleContainer, { backgroundColor: colors.bg2 }]} accessibilityRole="tablist">
          {(['student', 'teacher'] as const).map((r) => {
            const on = role === r;
            return (
              <Pressable key={r} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.roleButton, on && { backgroundColor: colors.p }]} onPress={() => { setRole(r); setErrorMsg(''); }}>
                <Text style={[styles.roleText, { color: on ? '#fff' : colors.fdd }]}>{r === 'student' ? 'Student' : 'Faculty'}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.label, { color: colors.fdd }]}>{role === 'student' ? 'STUDENT ID' : 'FACULTY ID'}</Text>
        <GlassInput
          placeholder={role === 'student' ? 'For example TH100' : 'Your faculty ID'}
          value={id}
          onChangeText={setId}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => pwRef.current?.focus()}
          left={<Ionicons name="person-outline" size={18} color={colors.fdd} />}
        />

        <Text style={[styles.label, { color: colors.fdd }]}>PASSWORD</Text>
        <GlassInput
          ref={pwRef}
          placeholder="Enter your password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPw}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={handleLogin}
          left={<Ionicons name="lock-closed-outline" size={18} color={colors.fdd} />}
          right={
            <Tap onPress={() => setShowPw((s) => !s)} label={showPw ? 'Hide password' : 'Show password'}>
              <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.fdd} />
            </Tap>
          }
        />

        {errorMsg ? (
          <Animated.View entering={FadeIn.duration(200)} style={[styles.error, { backgroundColor: isDark ? 'rgba(248,113,113,0.12)' : '#fee2e2' }]} accessibilityLiveRegion="polite">
            <Ionicons name="alert-circle-outline" size={18} color={colors.rt} />
            <Text style={{ color: colors.rt, flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>{errorMsg}</Text>
          </Animated.View>
        ) : null}

        <PremiumButton title="Log in" onPress={handleLogin} loading={loading} style={{ marginTop: 4 }} />
        <Text style={[styles.hint, { color: colors.fdd }]}>Forgot your password? Ask your centre to reset it.</Text>
      </Animated.View>

      {adding ? (
        <Tap onPress={() => { cancelAdding(); router.replace('/(tabs)/more'); }} label="Cancel and go back" style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 12 }}>
          <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 14, color: colors.pt }}>Cancel</Text>
        </Tap>
      ) : null}
      <Text style={[styles.foot, { color: colors.fdd }]}>Powered by ClassConnect</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'flex-start', paddingTop: 64, paddingHorizontal: 20 },
  logoWrap: { alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Unbounded_900Black', fontSize: 28 },
  sub: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', marginTop: 6 },
  card: { borderWidth: 1, borderRadius: 22, padding: 20 },
  roleContainer: { flexDirection: 'row', borderRadius: 99, padding: 4, marginBottom: 20 },
  roleButton: { flex: 1, minHeight: 42, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  roleText: { fontFamily: 'Unbounded_700Bold', fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' },
  label: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, marginBottom: 8, marginLeft: 2, letterSpacing: 1.6 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, marginBottom: 14 },
  hint: { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', marginTop: 14 },
  foot: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, letterSpacing: 1.2, textAlign: 'center', textTransform: 'uppercase', marginTop: 24 },
});
