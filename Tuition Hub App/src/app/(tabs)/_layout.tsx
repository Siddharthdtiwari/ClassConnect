import React from 'react';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useStaffRole } from '../../hooks/useStaffRole';

type IconName = keyof typeof Ionicons.glyphMap;

// One tab icon: filled when active, with the website's lime marker on top.
function TabIcon({ name, active, color }: { name: IconName; active: IconName; color: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', width: 56 }}>
      <View style={{ position: 'absolute', top: -9, width: 22, height: 3, borderRadius: 3, backgroundColor: color === colors.fdd ? 'transparent' : colors.l }} />
      <Ionicons name={color === colors.fdd ? name : active} size={23} color={color} />
    </View>
  );
}

const TABS: { name: string; title: string; icon: IconName; active: IconName }[] = [
  { name: 'dashboard', title: 'Dashboard', icon: 'grid-outline', active: 'grid' },
  { name: 'attendance', title: 'Attendance', icon: 'calendar-outline', active: 'calendar' },
  { name: 'tests', title: 'Scores', icon: 'stats-chart-outline', active: 'stats-chart' },
  { name: 'fees', title: 'Fees', icon: 'wallet-outline', active: 'wallet' },
  { name: 'students', title: 'Students', icon: 'people-outline', active: 'people' },
  { name: 'more', title: 'More', icon: 'ellipsis-horizontal-circle-outline', active: 'ellipsis-horizontal-circle' },
];

// Everything else is reached from More (or from a dashboard shortcut).
const HIDDEN = ['leaderboard', 'timetable', 'content', 'solutions', 'profile', 'batches', 'teachers', 'syllabus', 'reports', 'bulk_attendance', 'bulk_fees', 'money', 'attendance_detail', 'take_test', 'bulk_tests', 'bulk_students', 'notices'];

export default function TabsLayout() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 8);
  const { user } = useAuth();
  const staff = useStaffRole();
  // Fees belong to students and to owner/admin. A plain teacher gets Students in that spot instead.
  const plainTeacher = user?.role === 'teacher' && staff.known && !staff.isManager;
  const shown = TABS.filter((t) => (t.name === 'students' ? plainTeacher : t.name === 'fees' ? !plainTeacher : true));
  const hidden = [...HIDDEN, ...TABS.filter((t) => !shown.includes(t)).map((t) => t.name)];

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        // Must stay opaque: each screen's own background is what masks the inactive tabs underneath it.
        sceneStyle: { backgroundColor: colors.bg },
        tabBarStyle: {
          backgroundColor: isDark ? '#0b0b14' : '#ffffff',
          borderTopWidth: 1,
          borderTopColor: colors.b,
          position: 'absolute',
          bottom: 0, left: 0, right: 0,
          height: 74 + bottom,
          paddingBottom: bottom + 8,
          paddingTop: 12,
          elevation: 0,
        },
        tabBarActiveTintColor: colors.pt,
        tabBarInactiveTintColor: colors.fdd,
        tabBarLabelStyle: { fontFamily: 'Inter_600SemiBold', fontSize: 10.5, marginTop: 2 },
        tabBarHideOnKeyboard: true,
      }}
    >
      {shown.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color }) => <TabIcon name={t.icon} active={t.active} color={String(color)} />,
            tabBarAccessibilityLabel: t.title,
          }}
        />
      ))}
      {hidden.map((n) => <Tabs.Screen key={n} name={n} options={{ href: null }} />)}
    </Tabs>
  );
}
