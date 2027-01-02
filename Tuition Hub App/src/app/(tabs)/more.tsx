import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { pendingCount } from '../../api/outbox';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../../components/GlassCard';
import { useTheme } from '../../context/ThemeContext';
import { ScreenHeader } from '../../components/ui';
import { useStaffRole } from '../../hooks/useStaffRole';
import NotificationTimes, { useNotificationHours } from '../../components/NotificationTimes';
import { formatHour } from '../../utils/push';

export default function MoreScreen() {
  const { user, logout, accounts, switchAccount, startAdding } = useAuth();
  const router = useRouter();
  const isTeacher = user?.role === 'teacher';
  const { colors, isDark } = useTheme();
  const [showTimes, setShowTimes] = React.useState(false);
  const nh = useNotificationHours();

  const studentMenuItems: { icon: any; title: string; subtitle: string; route: string }[] = [
    { icon: 'person-outline' as const, title: 'My Profile', subtitle: 'View and edit your profile', route: '/(tabs)/profile' },
    { icon: 'trophy-outline' as const, title: 'Leaderboard', subtitle: 'See rankings and points', route: '/(tabs)/leaderboard' },
    { icon: 'calendar-outline' as const, title: 'School Exam Timetable', subtitle: 'When your school exams are', route: '/(tabs)/timetable' },
    { icon: 'book-outline' as const, title: 'Study Materials', subtitle: 'Access notes and resources', route: '/(tabs)/content' },
    { icon: 'bulb-outline' as const, title: 'Free Solutions', subtitle: 'Access premium generated solutions', route: '/(tabs)/solutions' },
    { icon: 'library-outline' as const, title: 'Syllabus Tracker', subtitle: 'Track chapter progress', route: '/(tabs)/syllabus' },
    { icon: 'create-outline' as const, title: 'Class Tests', subtitle: 'Download your test papers', route: '/(tabs)/take_test' },
    { icon: 'notifications-outline' as const, title: 'Notifications', subtitle: `Checked at ${formatHour(nh.hours[0])} and ${formatHour(nh.hours[1])}`, route: 'action:notification-times' },
  ];

  const teacherMenuItems = [
    { icon: 'person-outline' as const, title: 'My Profile', subtitle: 'View your teacher profile', route: '/(tabs)/profile' },
    { icon: 'trophy-outline' as const, title: 'Leaderboard', subtitle: 'Rankings by points', route: '/(tabs)/leaderboard' },
    { icon: 'people-outline' as const, title: 'Students', subtitle: 'Add, edit and manage students', route: '/(tabs)/students' },
    { icon: 'megaphone-outline' as const, title: 'Notices', subtitle: 'Send a message to students', route: '/(tabs)/notices' },
    { icon: 'calendar-outline' as const, title: 'School Exam Timetable', subtitle: 'Upload school exam dates', route: '/(tabs)/timetable' },
    { icon: 'book-outline' as const, title: 'Study Materials', subtitle: 'Upload and manage resources', route: '/(tabs)/content' },
    { icon: 'bulb-outline' as const, title: 'Free Solutions', subtitle: 'Access premium generated solutions', route: '/(tabs)/solutions' },
    { icon: 'business-outline' as const, title: 'Manage Batches', subtitle: 'Create and view all batches', route: '/(tabs)/batches' },
    { icon: 'school-outline' as const, title: 'Manage Teachers', subtitle: 'Add new co-teachers', route: '/(tabs)/teachers' },
    { icon: 'library-outline' as const, title: 'Syllabus Tracker', subtitle: 'Update chapter progress', route: '/(tabs)/syllabus' },
    { icon: 'stats-chart-outline' as const, title: 'Reports & Analytics', subtitle: 'Revenue and audit logs', route: '/(tabs)/reports' },
    { icon: 'hardware-chip-outline' as const, title: 'Generate Paper', subtitle: 'Make a question paper with AI', route: '/(tabs)/tests?ai=1' },
    { icon: 'wallet-outline' as const, title: 'Finance & Salaries', subtitle: 'Income, expenses and salaries', route: '/(tabs)/money' },
    { icon: 'calendar-number-outline' as const, title: 'Detailed Attendance', subtitle: 'Days present per student', route: '/(tabs)/attendance_detail' },
    { icon: 'documents-outline' as const, title: 'Bulk Tests', subtitle: 'Create many tests at once', route: '/(tabs)/bulk_tests' },
    { icon: 'people-circle-outline' as const, title: 'Bulk Add Students', subtitle: 'Add many students at once', route: '/(tabs)/bulk_students' },
    { icon: 'notifications-outline' as const, title: 'Notifications', subtitle: `Checked at ${formatHour(nh.hours[0])} and ${formatHour(nh.hours[1])}`, route: 'action:notification-times' },
  ];

  const { isManager } = useStaffRole();
  const managerOnly = ['/(tabs)/teachers', '/(tabs)/reports'];
  const menuItems = isTeacher ? teacherMenuItems.filter((i) => isManager || !managerOnly.includes(i.route)).map((i) => (!isManager && i.route === '/(tabs)/money' ? { ...i, title: 'My Salary', subtitle: 'Your salary payments' } : i)) : studentMenuItems;

  // Short, named groups are quicker to scan than one long list.
  const GROUPS: { title: string; routes: string[] }[] = isTeacher
    ? [
        { title: 'Classroom', routes: ['/(tabs)/students', '/(tabs)/notices', '/(tabs)/bulk_students', '/(tabs)/batches', '/(tabs)/teachers', '/(tabs)/attendance_detail', '/(tabs)/leaderboard'] },
        { title: 'Tests and study', routes: ['/(tabs)/tests?ai=1', '/(tabs)/bulk_tests', '/(tabs)/timetable', '/(tabs)/content', '/(tabs)/syllabus', '/(tabs)/solutions'] },
        { title: 'Money and reports', routes: ['/(tabs)/money', '/(tabs)/reports'] },
        { title: 'Account', routes: ['/(tabs)/profile', 'action:notification-times'] },
      ]
    : [
        { title: 'Learn', routes: ['/(tabs)/content', '/(tabs)/syllabus', '/(tabs)/solutions', '/(tabs)/take_test'] },
        { title: 'Exams', routes: ['/(tabs)/timetable', '/(tabs)/leaderboard'] },
        { title: 'Account', routes: ['/(tabs)/profile', 'action:notification-times'] },
      ];
  const groups = GROUPS.map((g) => ({ title: g.title, items: menuItems.filter((i: any) => g.routes.includes(i.route)) })).filter((g) => g.items.length > 0);

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
    <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
      <ScreenHeader eyebrow="Menu" title="More" />
      {/* User Card */}
      <GlassCard style={styles.userCard}>
        <View style={[styles.avatar, { backgroundColor: isDark ? colors.bg2 : '#EDE8F5', borderColor: colors.b }]}>
          <Text style={[styles.avatarText, { color: colors.p }]}>{user?.name?.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ marginLeft: 16, flex: 1 }}>
          <Text style={[styles.userName, { color: colors.fg }]} numberOfLines={2}>{user?.name}</Text>
          <Text style={[styles.userRole, { color: colors.fdd }]}>{isTeacher ? 'Faculty' : 'Student'}</Text>
        </View>
      </GlassCard>

      {/* One parent, several children: every account signed in on this phone, one tap to switch */}
      {!isTeacher && (
        <View>
          <Text style={[styles.groupTitle, { color: colors.fdd }]}>CHILDREN ON THIS PHONE</Text>
          <GlassCard style={styles.menuCard}>
            {accounts.filter((a) => a.role === 'student').map((a, i, arr) => {
              const on = String(a.id) === String(user?.id);
              return (
                <TouchableOpacity key={a.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={on ? `${a.name}, current account` : `Switch to ${a.name}`}
                  style={[styles.menuItem, { minHeight: 64 }, i < arr.length && { borderBottomWidth: 1, borderBottomColor: colors.b }]}
                  onPress={() => { if (!on) switchAccount(String(a.id)); }}>
                  <View style={[styles.miniAvatar, { backgroundColor: on ? colors.p : (isDark ? colors.bg2 : '#EDE8F5') }]}>
                    <Text style={{ fontFamily: 'Unbounded_700Bold', fontSize: 14, color: on ? '#fff' : colors.p }}>{String(a.name || '?').trim().charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.menuTitle, { color: colors.fg }]} numberOfLines={1}>{a.name}</Text>
                    <Text style={[styles.menuSubtitle, { color: colors.fdd }]} numberOfLines={1}>{a.studentId || ''}{on ? '  ·  Viewing now' : ''}</Text>
                  </View>
                  {on ? <Ionicons name="checkmark-circle" size={22} color={colors.p} /> : <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 11, color: colors.pt }}>SWITCH</Text>}
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add another child" style={[styles.menuItem, { minHeight: 60 }]} onPress={() => { startAdding(); router.replace('/'); }}>
              <Ionicons name="person-add-outline" size={22} color={colors.pm} style={{ marginRight: 14 }} />
              <Text style={[styles.menuTitle, { color: colors.pt, flex: 1 }]}>Add another child</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.fdd} />
            </TouchableOpacity>
          </GlassCard>
        </View>
      )}

      {/* Menu Items, grouped so each list stays short */}
      {groups.map((g) => (
      <View key={g.title}>
      <Text style={[styles.groupTitle, { color: colors.fdd }]}>{g.title.toUpperCase()}</Text>
      <GlassCard style={styles.menuCard}>
        {g.items.map((item, index) => (
          <TouchableOpacity accessibilityRole="button"
            key={item.route + item.title}
            style={[styles.menuItem, index < g.items.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.b }]}
            onPress={() => { if (item.route === 'action:notification-times') { setShowTimes(true); return; } try { router.push(item.route as any); } catch (e) {} }}
          >
            <Ionicons name={item.icon} size={22} color={colors.pm} style={{ marginRight: 14 }} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuTitle, { color: colors.fg }]}>{item.title}</Text>
              <Text style={[styles.menuSubtitle, { color: colors.fdd }]} numberOfLines={2}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.fdd} />
          </TouchableOpacity>
        ))}
      </GlassCard>
      </View>
      ))}

      {/* Logout */}
      <TouchableOpacity accessibilityRole="button" style={[styles.logoutButton, { backgroundColor: isDark ? colors.bg2 : 'rgba(255,255,255,0.80)' }]} onPress={() => {
        const waiting = pendingCount();
        Alert.alert(
          accounts.length > 1 ? 'Log out this account?' : 'Log out?',
          waiting > 0 ? `${waiting} change${waiting === 1 ? '' : 's'} saved on this phone ${waiting === 1 ? 'has' : 'have'} not been sent yet. ${waiting === 1 ? 'It' : 'They'} will be sent when you sign in again with internet.` : 'You will need your ID and password to sign in again.',
          [{ text: 'Cancel', style: 'cancel' }, { text: 'Log out', style: 'destructive', onPress: () => { logout(); } }],
        );
      }}>
        <Ionicons name="log-out-outline" size={20} color={colors.rt} />
        <Text style={[styles.logoutText, { color: colors.rt }]}>{accounts.length > 1 ? 'LOG OUT THIS ACCOUNT' : 'LOG OUT'}</Text>
      </TouchableOpacity>

      <Text style={[styles.versionText, { color: colors.fdd }]}>Tuition Hub</Text>
    </ScrollView>
    <NotificationTimes visible={showTimes} onClose={() => setShowTimes(false)} onSaved={nh.reload} />
    </View>
  );
}

const styles = StyleSheet.create({
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  miniAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  avatarText: { fontFamily: 'Unbounded_900Black', fontSize: 22 },
  userName: { fontFamily: 'Unbounded_700Bold', fontSize: 16 },
  userRole: { fontFamily: 'SpaceMono_400Regular', fontSize: 12, marginTop: 4 },
  groupTitle: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, letterSpacing: 1.4, marginHorizontal: 20, marginTop: 18, marginBottom: 8 },
  menuCard: {
    marginHorizontal: 16,
    overflow: 'hidden',
    padding: 0,
  },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 20 },
  menuTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  menuSubtitle: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 2 },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(220,38,38,0.20)',
    marginHorizontal: 16,
    marginTop: 20,
    padding: 16,
    borderRadius: 14,
    gap: 8,
  },
  logoutText: { fontFamily: 'SpaceMono_700Bold', fontSize: 12, letterSpacing: 1 },
  versionText: { textAlign: 'center', fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 20, marginBottom: 40 },
});
