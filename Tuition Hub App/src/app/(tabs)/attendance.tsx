import React, { useEffect, useState } from 'react';
import { sortStudentsByBatchAndId } from '../../utils/sortStudents';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, Alert, Linking } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import GlassCard from '../../components/GlassCard';
import PremiumButton from '../../components/PremiumButton';
import { useTheme } from '../../context/ThemeContext';
import { openSafeUrl } from '../../utils/safeLinking';
import { ScreenHeader, IconButton, ActionRow, RowIcon } from '../../components/ui';
import { swrGet } from '../../api/cache';
import { ScreenSkeleton } from '../../components/ui';
import { notify } from '../../utils/notify';
import { isOnline } from '../../api/network';
import { downloadPdf } from '../../utils/pdfDownload';
// The centre's year runs May to April: January to April belong to the calendar year after the one that started it.
const calendarYearFor = (month: number) => { const n = new Date(); const start = n.getMonth() >= 4 ? n.getFullYear() : n.getFullYear() - 1; return month >= 5 ? start : start + 1; };
import { Modal } from '../../components/KModal';

// toISOString() converts to UTC first, so "today" near midnight can land on
// the wrong calendar day for IST (UTC+5:30) users. Use local date parts instead,
// matching how the web dashboard computes "today" for the same attendance record.
const localDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export default function AttendanceScreen() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const router = require('expo-router').useRouter();

  // Teacher State
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string | null>('ALL');
  const [students, setStudents] = useState<any[]>([]);
  const [sessionFilter, setSessionFilter] = useState<'All' | 'Morning' | 'Evening'>('All');
  const [inactive, setInactive] = useState<any[]>([]); // deactivated students: hidden here, saved as absent (same as the website)
  const [attendanceMarks, setAttendanceMarks] = useState<Record<string, 'P' | 'A' | 'H' | null>>({});
  const [saving, setSaving] = useState(false);
  const [existingAttendance, setExistingAttendance] = useState<Record<string, any>>({});

  // Defaulters & PDF state
  const [showDefaulters, setShowDefaulters] = useState(false);
  const [defaulters, setDefaulters] = useState<any[]>([]);
  const [defaultersMonth, setDefaultersMonth] = useState((new Date().getMonth() + 1).toString());
  const [loadingDefaulters, setLoadingDefaulters] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [emailing, setEmailing] = useState(false);
  // Email each student's attendance for the month shown (same as the website's "send attendance emails")
  const sendAttendanceEmails = () => {
    const monthName = ['January','February','March','April','May','June','July','August','September','October','November','December'][selectedMonth];
    notify(
      `Email ${monthName} ${selectedYear} attendance?`,
      'Every student who has a saved email address and attendance marked this month gets an email with their present and absent days. Emails cannot be taken back. Send now?',
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Send emails', onPress: async () => {
        setEmailing(true);
        try {
          // A big class is emailed in rounds: keep asking until the server says it is finished (nobody is emailed twice).
          let start = 0; let res: any;
          for (;;) {
            res = await client.post('/staff/attendance/send-emails', { month: monthName, year: String(selectedYear), start }, { timeout: 90000 });
            if (res.data?.next === null || res.data?.next === undefined) break;
            start = res.data.next;
          }
          notify('Emails sent', res.data?.message || 'Attendance emails are on their way.');
        } catch (e: any) { notify('Could not send', e?.response?.data?.message || e?.message || 'Something went wrong. Check the internet and try again.'); }
        finally { setEmailing(false); }
      } }]
    );
  };

  // False while only the copy saved on the phone is on screen (until the server answers).
  const [freshData, setFreshData] = useState(false);
  // Detailed month-grid state (teacher)
  const [showGrid, setShowGrid] = useState(false);
  const [gridMonth, setGridMonth] = useState(new Date().getMonth()); // 0-11
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const fetchAttendance = async () => {
    try {
      const endpoint = user?.role === 'student' ? '/student/attendance' : '/teacher/attendance';
      await swrGet(endpoint, (d: any, fromCache: boolean) => {
        setFreshData(!fromCache);
        setData(d); setLoading(false);
        if (user?.role === 'teacher') { setStudents((d.students || []).filter((s: any) => s.isActive !== false)); setInactive((d.students || []).filter((s: any) => s.isActive === false)); setExistingAttendance(d.attendance || {}); }
      });

      if (user?.role === 'teacher') {
        await swrGet('/teacher/batches', (b: any) => {
        setBatches(b.batches || []);
      }, 30000);
      }
    } catch (err) {
      console.error('Failed to fetch attendance', err);
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchAttendance(); }, []);

  // The day being marked. Starts on today; the arrows above the list step to earlier / later days (same as the website).
  const [markDate, setMarkDate] = useState(localDateKey(new Date()));
  const todayKeyNow = localDateKey(new Date());
  const shiftMarkDate = (delta: number) => {
    const [y, m, d] = markDate.split('-').map(Number);
    setMarkDate(localDateKey(new Date(y, m - 1, d + delta)));
  };
  const markDateLabel = (() => {
    const [y, m, d] = markDate.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  })();

  useEffect(() => {
    if (user?.role === 'teacher' && selectedBatch) {
      const today = markDate;
      const todayAttendance = existingAttendance[today] || {};
      const marks: Record<string, 'P' | 'A' | 'H' | null> = {};
      // Same as the website: everyone starts as Present, so only absentees need a tap.
      students.filter(inBatch).forEach(s => {
        marks[s.studentId] = todayAttendance[s.studentId] || 'P';
      });
      setAttendanceMarks(marks);
    }
  }, [selectedBatch, existingAttendance, markDate]);

  const inBatch = (s: any) => selectedBatch === 'ALL' || (typeof s.batch === 'object' ? s.batch?._id : s.batch) === selectedBatch;
  const inSelected = (s: any) => inBatch(s) && (sessionFilter === 'All' || (s.session || 'NA') === sessionFilter);

  const toggleMark = (studentId: string, status: 'P' | 'A' | 'H') => {
    setAttendanceMarks(prev => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const markAll = (status: 'P' | 'A' | 'H') => {
    const batchStudents = students.filter(inSelected);
    const marks: Record<string, 'P' | 'A' | 'H' | null> = {};
    batchStudents.forEach(s => { marks[s.studentId] = status; });
    setAttendanceMarks(marks);
  };

  const saveAttendance = async () => {
    const records: { studentId: string; status: any }[] = Object.entries(attendanceMarks)
      .filter(([_, status]) => status !== null)
      .map(([studentId, status]) => ({ studentId, status }));
    const todayKey = markDate;
    const already = existingAttendance[todayKey] || {};
    const realCount = records.length;
    inactive.filter(inSelected).forEach((s: any) => { if (!already[s.studentId]) records.push({ studentId: s.studentId, status: 'A' }); });

    if (realCount === 0) {
      notify('Error', 'Please mark at least one student.');
      return;
    }
    // Online but still looking at the saved copy: wait for the latest marks first, so an older copy never overwrites newer ones.
    if (!freshData && isOnline()) {
      notify('One moment', 'Loading the latest attendance. Try Save again in a few seconds.');
      fetchAttendance();
      return;
    }

    setSaving(true);
    try {
      const today = markDate;
      await client.post('/teacher/attendance', {
        date: today,
        records,
        batchId: selectedBatch === 'ALL' ? undefined : selectedBatch,
      });
      notify('Success', `Attendance saved for ${realCount} students!`);
      fetchAttendance();
    } catch (err: any) {
      notify('Error', err.response?.data?.error || 'Failed to save attendance');
    } finally { setSaving(false); }
  };

  const fetchDefaulters = async () => {
    setLoadingDefaulters(true);
    try {
      const res = await client.get(`/teacher/defaulters/attendance?month=${defaultersMonth}&year=${calendarYearFor(Number(defaultersMonth))}`);
      setDefaulters(res.data.defaulters || []);
    } catch (err) {
      notify('Error', 'Failed to fetch defaulters');
    } finally {
      setLoadingDefaulters(false);
    }
  };

  useEffect(() => {
    if (showDefaulters) fetchDefaulters();
  }, [defaultersMonth, showDefaulters]);

  const downloadPDF = async (endpoint: string, filename: string) => {
    if (downloading) return;
    setDownloading(true);
    try { await downloadPdf(endpoint, undefined, filename); } finally { setDownloading(false); }
  };

  if (loading) return <ScreenSkeleton />;

  if (user?.role === 'student') {
    const attendanceData = data?.attendanceData || {};
    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const firstDay = new Date(selectedYear, selectedMonth, 1).getDay();

    let presentCount = 0, absentCount = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (attendanceData[dateStr] === 'present') presentCount++;
      if (attendanceData[dateStr] === 'absent') absentCount++;
    }
    const totalMarked = presentCount + absentCount;
    const pct = totalMarked > 0 ? ((presentCount / totalMarked) * 100).toFixed(0) : 0;

    return (
      <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchAttendance(); }} />}>
        <ScreenHeader eyebrow="Your record" title="Attendance" />
        <GlassCard style={[styles.glassCard, { margin: 16, marginTop: 16 }]}>
          <View style={styles.monthNav}>
            <TouchableOpacity accessibilityRole="button" onPress={() => {
              if (selectedMonth === 0) { setSelectedMonth(11); setSelectedYear(y => y - 1); }
              else setSelectedMonth(m => m - 1);
            }}><Text style={[styles.navArrow, { color: colors.pt }]}>◀</Text></TouchableOpacity>
            <Text style={[styles.monthTitle, { color: colors.fg }]}>{monthNames[selectedMonth]} {selectedYear}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => {
              if (selectedMonth === 11) { setSelectedMonth(0); setSelectedYear(y => y + 1); }
              else setSelectedMonth(m => m + 1);
            }}><Text style={[styles.navArrow, { color: colors.pt }]}>▶</Text></TouchableOpacity>
          </View>
        </GlassCard>

        <View style={styles.statsRow}>
          <GlassCard style={styles.statBox}><Text style={[styles.statNum, { color: colors.gt }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{presentCount}</Text><Text style={[styles.statLabel, { color: colors.fdd }]}>PRESENT</Text></GlassCard>
          <GlassCard style={styles.statBox}><Text style={[styles.statNum, { color: colors.rt }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{absentCount}</Text><Text style={[styles.statLabel, { color: colors.fdd }]}>ABSENT</Text></GlassCard>
          <GlassCard style={styles.statBox}><Text style={[styles.statNum, { color: colors.pt }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{pct}%</Text><Text style={[styles.statLabel, { color: colors.fdd }]}>THIS MONTH</Text></GlassCard>
        </View>

        <GlassCard style={[styles.glassCard, { marginHorizontal: 16, marginBottom: 16 }]}>
          <View style={styles.calGrid}>
            {['S','M','T','W','T','F','S'].map((d, i) => (
              <View key={i} style={styles.calHeaderCell}><Text style={[styles.calHeaderText, { color: colors.fdd }]}>{d}</Text></View>
            ))}
            {Array.from({ length: firstDay }).map((_, i) => <View key={`e-${i}`} style={styles.calCell} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const status = attendanceData[dateStr];
              const bgColor = status === 'present' ? 'rgba(5, 150, 105, 0.1)' : status === 'absent' ? 'rgba(220, 38, 38, 0.1)' : status === 'holiday' ? 'rgba(217, 119, 6, 0.1)' : isDark ? colors.bg2 : '#F9FAFB';
              const textColor = status === 'present' ? colors.gt : status === 'absent' ? colors.rt : status === 'holiday' ? '#92400E' : colors.fdd;
              return (
                <View key={day} accessible accessibilityLabel={`${day} ${monthNames[selectedMonth]}${status ? ', ' + status : ', not marked'}`} style={[styles.calCell, { backgroundColor: bgColor }]}>
                  <Text style={[styles.calDayText, { color: textColor }]}>{day}</Text>
                  {status ? <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 8, color: textColor, marginTop: -1 }}>{status === 'present' ? 'P' : status === 'absent' ? 'A' : 'H'}</Text> : null}
                </View>
              );
            })}
          </View>
        </GlassCard>

        <View style={styles.legend}>
          <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: 'rgba(5, 150, 105, 0.5)' }]} /><Text style={[styles.legendText, { color: colors.fdd }]}>Present</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: 'rgba(220, 38, 38, 0.5)' }]} /><Text style={[styles.legendText, { color: colors.fdd }]}>Absent</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: 'rgba(217, 119, 6, 0.5)' }]} /><Text style={[styles.legendText, { color: colors.fdd }]}>Holiday</Text></View>
        </View>
      </ScrollView>
      </View>
    );
  }

  // Batch by batch (5th, 6th ... 10th), then students by ID: same order as the website.
  const batchStudents = students.filter(inSelected).sort(sortStudentsByBatchAndId);
  const shownIds = new Set(batchStudents.map((s: any) => s.studentId));
  const shownMarks = Object.entries(attendanceMarks).filter(([id]) => shownIds.has(id)).map(([, v]) => v);
  const presentCount = shownMarks.filter(v => v === 'P').length;
  const absentCount = shownMarks.filter(v => v === 'A').length;
  const holidayCount = shownMarks.filter(v => v === 'H').length;
  const hasSessions = students.some((s: any) => s.session === 'Morning' || s.session === 'Evening');
  const askWhatsApp = (student: any) => {
    if (!student.mobileNo) return;
    const when = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const msg = `Hi ${student.studentName},\n\nYou were marked absent for the ${student.batch?.name || 'class'} on ${when}.\n\nPlease let us know the reason or catch up on the study material.\n\nThank you!`;
    Linking.openURL(`https://wa.me/91${String(student.mobileNo).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(msg)}`).catch(() => notify('WhatsApp', 'Could not open WhatsApp.'));
  };
  const selectedBatchName = batches.find(b => b._id === selectedBatch)?.name;

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 220 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchAttendance(); }} />}>
        <ScreenHeader
          eyebrow={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          title="Attendance"
          right={<View style={{ flexDirection: 'row', gap: 8 }}>
            <IconButton name="warning-outline" label="Attendance defaulters" onPress={() => setShowDefaulters(true)} />
            <IconButton name="document-text-outline" label="Download defaulters PDF" busy={downloading} onPress={() => downloadPDF(`/teacher/attendance/defaulters/pdf/${calendarYearFor(new Date().getMonth() + 1)}/${new Date().getMonth() + 1}`, 'AttendanceDefaulters.pdf')} />
          </View>}
        />
        <ActionRow items={[{ icon: 'grid-outline', label: 'Bulk entry', onPress: () => router.push('/bulk_attendance' as any) }, { icon: 'calendar-outline', label: 'Full grid', onPress: () => setShowGrid(true) }, { icon: 'mail-outline', label: emailing ? 'Sending...' : 'Email report', onPress: () => { if (!emailing) sendAttendanceEmails(); } }]} />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 12, paddingVertical: 6, paddingHorizontal: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.b, backgroundColor: colors.bgc }}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Previous day" onPress={() => shiftMarkDate(-1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="chevron-back" size={22} color={colors.pt} />
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go to today" disabled={markDate === todayKeyNow} onPress={() => setMarkDate(todayKeyNow)} style={{ flex: 1, alignItems: 'center', minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 13, color: colors.fg }} numberOfLines={1}>{markDateLabel}</Text>
            <Text style={{ fontFamily: 'SpaceMono_400Regular', fontSize: 10, letterSpacing: 1, color: markDate === todayKeyNow ? colors.gt : colors.pt }}>{markDate === todayKeyNow ? 'TODAY' : markDate > todayKeyNow ? 'UPCOMING · TAP FOR TODAY' : 'EARLIER DAY · TAP FOR TODAY'}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Next day" onPress={() => shiftMarkDate(1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="chevron-forward" size={22} color={colors.pt} />
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingHorizontal: 12, marginBottom: 16 }}>
          <TouchableOpacity accessibilityRole="button"
            onPress={() => setSelectedBatch('ALL')}
            style={[styles.batchPill, { backgroundColor: colors.bgc, borderColor: colors.b }, selectedBatch === 'ALL' && { backgroundColor: colors.pm, borderColor: colors.pm }]}
          >
            <Text style={[styles.batchPillText, { color: colors.fdd }, selectedBatch === 'ALL' && { color: '#fff' }]}>All batches ({students.length})</Text>
          </TouchableOpacity>
          {batches.map((batch) => (
            <TouchableOpacity accessibilityRole="button"
              key={batch._id}
              onPress={() => setSelectedBatch(batch._id)}
              style={[styles.batchPill, { backgroundColor: colors.bgc, borderColor: colors.b }, selectedBatch === batch._id && { backgroundColor: colors.pm, borderColor: colors.pm }]}
            >
              <Text style={[styles.batchPillText, { color: colors.fdd }, selectedBatch === batch._id && { color: '#fff' }]}>
                {batch.name} ({batch.studentCount || 0})
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {hasSessions && (
          <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 12 }}>
            {(['All', 'Morning', 'Evening'] as const).map((k) => (
              <TouchableOpacity key={k} accessibilityRole="button" accessibilityState={{ selected: sessionFilter === k }} onPress={() => setSessionFilter(k)}
                style={[styles.batchPill, { marginHorizontal: 0, backgroundColor: colors.bgc, borderColor: colors.b }, sessionFilter === k && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                <Text style={[styles.batchPillText, { color: colors.fdd }, sessionFilter === k && { color: '#fff' }]}>{k === 'All' ? 'All sessions' : k}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={styles.quickActions}>
          <TouchableOpacity accessibilityRole="button" style={[styles.quickBtn, { backgroundColor: colors.bgc, borderColor: colors.b }]} onPress={() => markAll('P')}>
            <Ionicons name="checkmark-circle" size={18} color={colors.gt} />
            <Text style={[styles.quickBtnText, { color: colors.gt }]}>ALL PRESENT</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" style={[styles.quickBtn, { backgroundColor: colors.bgc, borderColor: colors.b }]} onPress={() => markAll('A')}>
            <Ionicons name="close-circle" size={18} color={colors.rt} />
            <Text style={[styles.quickBtnText, { color: colors.rt }]}>ALL ABSENT</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" style={[styles.quickBtn, { backgroundColor: colors.bgc, borderColor: colors.b }]} onPress={() => markAll('H')}>
            <Ionicons name="sunny" size={18} color="#d97706" />
            <Text style={[styles.quickBtnText, { color: '#d97706' }]}>ALL HOLIDAY</Text>
          </TouchableOpacity>
        </View>

        {batchStudents.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.fdd }]}>No students found.</Text>
        ) : (
          batchStudents.map((student, index) => {
            const mark = attendanceMarks[student.studentId];
            const showBatchHead = selectedBatch === 'ALL' && (index === 0 || batchStudents[index - 1]?.batch?.name !== student.batch?.name);
            return (
              <React.Fragment key={index}>
              {showBatchHead ? <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 12, letterSpacing: 1.5, color: colors.pt, marginHorizontal: 20, marginTop: index === 0 ? 0 : 14, marginBottom: 6 }}>{String(student.batch?.name || 'NO BATCH').toUpperCase()}</Text> : null}
              <GlassCard style={styles.studentCard}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.studentName, { color: colors.fg }]} numberOfLines={2}>{student.studentName}</Text>
                  <Text style={[styles.studentMeta, { color: colors.fdd }]}>{student.studentId}{selectedBatch === 'ALL' && student.batch?.name ? `  ·  ${student.batch.name}` : ''}</Text>
                </View>
                {mark === 'A' && student.mobileNo ? (
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Message ${student.studentName}'s parent on WhatsApp`} onPress={() => askWhatsApp(student)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="logo-whatsapp" size={22} color="#16a34a" />
                  </TouchableOpacity>
                ) : <View style={{ width: 44, height: 44 }} />}
                <View style={styles.markButtons}>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${student.studentName || student.studentId}: present`} accessibilityState={{ selected: mark === 'P' }}
                    style={[styles.markBtn, { borderColor: colors.gt, backgroundColor: 'rgba(5,150,105,0.08)' }, mark === 'P' && { backgroundColor: colors.gt }]}
                    onPress={() => toggleMark(student.studentId, 'P')}
                  >
                    <Text style={[styles.markBtnText, { color: colors.fg }, mark === 'P' && { color: '#fff' }]}>P</Text>
                  </TouchableOpacity>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${student.studentName || student.studentId}: absent`} accessibilityState={{ selected: mark === 'A' }}
                    style={[styles.markBtn, { borderColor: colors.rt, backgroundColor: 'rgba(220,38,38,0.08)' }, mark === 'A' && { backgroundColor: colors.rt }]}
                    onPress={() => toggleMark(student.studentId, 'A')}
                  >
                    <Text style={[styles.markBtnText, { color: colors.fg }, mark === 'A' && { color: '#fff' }]}>A</Text>
                  </TouchableOpacity>
                  <TouchableOpacity accessibilityRole="button"
                    accessibilityLabel={`${student.studentName || student.studentId}: holiday`} accessibilityState={{ selected: mark === 'H' }}
                    style={[styles.markBtn, { borderColor: '#d97706', backgroundColor: 'rgba(217,119,6,0.08)' }, mark === 'H' && { backgroundColor: '#d97706' }]}
                    onPress={() => toggleMark(student.studentId, 'H')}
                  >
                    <Text style={[styles.markBtnText, { color: colors.fg }, mark === 'H' && { color: '#fff' }]}>H</Text>
                  </TouchableOpacity>
                </View>
              </GlassCard>
              </React.Fragment>
            );
          })
        )}

      </ScrollView>

      {batchStudents.length > 0 && (
        <View style={[styles.saveBar, { bottom: 74 + Math.max(insets.bottom, 8), backgroundColor: isDark ? '#0b0b14' : '#ffffff', borderColor: colors.b }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.markedCountText, { color: colors.fdd, textAlign: 'left', marginBottom: 6 }]}>{presentCount} present · {absentCount} absent{holidayCount ? ` · ${holidayCount} holiday` : ''}</Text>
            <View style={[styles.progressTrack, { backgroundColor: colors.b }]}><View style={[styles.progressFill, { width: `${Math.round((presentCount / Math.max(batchStudents.length, 1)) * 100)}%`, backgroundColor: colors.gt }]} /></View>
          </View>
          <View style={{ width: 170 }}>
            <PremiumButton title="SAVE" onPress={saveAttendance} loading={saving} icon={<Ionicons name="save-outline" size={18} color="#fff" />} />
          </View>
        </View>
      )}

      <Modal visible={showDefaulters} transparent animationType="slide" onRequestClose={() => setShowDefaulters(false)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={[styles.modalContent, { maxHeight: '95%', height: '85%' }]} intensity={isDark ? 50 : 30}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="warning" size={22} color={colors.rt} style={{ marginRight: 8 }} />
                <Text style={[styles.modalTitle, { color: colors.fg }]}>Attendance Defaulters</Text>
              </View>
              <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setShowDefaulters(false)} />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16, flexGrow: 0, minHeight: 45 }}>
              {Array.from({ length: 12 }).map((_, i) => {
                const monthNum = (i + 1).toString();
                const monthName = new Date(2000, i, 1).toLocaleString('default', { month: 'short' });
                return (
                  <TouchableOpacity accessibilityRole="button" key={monthNum} onPress={() => setDefaultersMonth(monthNum)}
                    style={[styles.monthPill, { backgroundColor: colors.bgc, borderColor: colors.b }, defaultersMonth === monthNum && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                    <Text style={[styles.monthPillText, { color: colors.fdd }, defaultersMonth === monthNum && { color: '#fff' }]}>{monthName}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={{ flex: 1, backgroundColor: isDark ? colors.bg2 : '#ffffff', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.b }}>
              {loadingDefaulters ? (
                <View style={[styles.center, { backgroundColor: 'transparent' }]}><ActivityIndicator color={colors.p} /></View>
              ) : defaulters.length === 0 ? (
                <View style={[styles.center, { backgroundColor: 'transparent' }]}><Text style={{ color: colors.fdd }}>No defaulters found for this month.</Text></View>
              ) : (
                <ScrollView>
                  {defaulters.map((student: any, index: number) => (
                    <View key={index} style={{ flexDirection: 'row', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.bd }}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.studentName, { color: colors.fg }]}>{student.studentName}</Text>
                        <Text style={[styles.studentId, { color: colors.fdd }]}>{student.studentId}{student.standard ? `  ·  ${student.standard}` : ''}  ·  {student.present || 0} present, {student.absent || 0} absent</Text>
                      </View>
                      <View style={{ justifyContent: 'center' }}>
                        <Text style={[styles.percentText, { color: colors.rt, fontFamily: 'Unbounded_700Bold' }]}>{Math.round(Number(student.percentage) || 0)}%</Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            <PremiumButton
              title="DOWNLOAD DEFAULTERS PDF"
              onPress={() => downloadPDF(`/teacher/attendance/defaulters/pdf/${calendarYearFor(Number(defaultersMonth))}/${defaultersMonth}`, `AttendanceDefaulters_${defaultersMonth}.pdf`)}
              loading={downloading}
              style={{ marginTop: 16 }}
            />
          </GlassCard>
        </View>
      </Modal>

      {/* Detailed Month Grid */}
      <Modal visible={showGrid} transparent animationType="slide" onRequestClose={() => setShowGrid(false)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={[styles.modalContent, { maxHeight: '95%', height: '90%' }]} intensity={isDark ? 50 : 30}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="calendar" size={22} color={colors.p} style={{ marginRight: 8 }} />
                <Text style={[styles.modalTitle, { color: colors.fg }]}>Detailed Attendance</Text>
              </View>
              <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setShowGrid(false)} />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12, flexGrow: 0, minHeight: 45 }}>
              {Array.from({ length: 12 }).map((_, i) => {
                const monthName = new Date(2000, i, 1).toLocaleString('default', { month: 'short' });
                return (
                  <TouchableOpacity accessibilityRole="button" key={i} onPress={() => setGridMonth(i)}
                    style={[styles.monthPill, { backgroundColor: colors.bgc, borderColor: colors.b }, gridMonth === i && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                    <Text style={[styles.monthPillText, { color: colors.fdd }, gridMonth === i && { color: '#fff' }]}>{monthName}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {(() => {
              // Parse the "YYYY-MM-DD" key directly instead of via `new Date(d)` — that
              // parses as UTC midnight, and .getMonth()/.getDate() read back in local time,
              // which shifts day-1 dates into the wrong month in timezones behind UTC.
              const gridDates = Object.keys(existingAttendance)
                .filter((d) => Number(d.slice(5, 7)) - 1 === gridMonth)
                .sort();
              if (gridDates.length === 0) {
                return <View style={[styles.center, { backgroundColor: 'transparent' }]}><Text style={{ color: colors.fdd }}>No attendance records for this month.</Text></View>;
              }
              return (
                <ScrollView horizontal style={{ flex: 1 }}>
                  <ScrollView>
                    <View>
                      {/* Header row */}
                      <View style={{ flexDirection: 'row' }}>
                        <View style={[styles.gridNameCell, { borderColor: colors.b }]}>
                          <Text style={[styles.gridHeaderText, { color: colors.fdd }]}>STUDENT</Text>
                        </View>
                        {gridDates.map((d) => (
                          <View key={d} style={[styles.gridCell, { borderColor: colors.b }]}>
                            <Text style={[styles.gridHeaderText, { color: colors.fdd }]}>{Number(d.slice(8, 10))}</Text>
                          </View>
                        ))}
                        <View style={[styles.gridCell, { borderColor: colors.b, width: 52 }]}>
                          <Text style={[styles.gridHeaderText, { color: colors.fdd }]}>%</Text>
                        </View>
                      </View>
                      {/* Student rows */}
                      {batchStudents.map((student) => {
                        let present = 0, counted = 0;
                        const cells = gridDates.map((d) => {
                          const status = existingAttendance[d]?.[student.studentId] || '-';
                          if (status === 'P') { present++; counted++; }
                          if (status === 'A') counted++;
                          return { d, status };
                        });
                        const pct = counted > 0 ? Math.round((present / counted) * 100) : null;
                        return (
                          <View key={student.studentId} style={{ flexDirection: 'row' }}>
                            <View style={[styles.gridNameCell, { borderColor: colors.b }]}>
                              <Text style={[styles.gridNameText, { color: colors.fg }]} numberOfLines={1}>{student.studentName}</Text>
                            </View>
                            {cells.map(({ d, status }) => (
                              <View key={d} style={[styles.gridCell, { borderColor: colors.b },
                                status === 'P' && { backgroundColor: 'rgba(5,150,105,0.18)' },
                                status === 'A' && { backgroundColor: 'rgba(220,38,38,0.18)' },
                                status === 'H' && { backgroundColor: 'rgba(217,119,6,0.18)' },
                              ]}>
                                <Text style={[styles.gridCellText, {
                                  color: status === 'P' ? colors.gt : status === 'A' ? colors.rt : status === 'H' ? '#d97706' : colors.fdd
                                }]}>{status}</Text>
                              </View>
                            ))}
                            <View style={[styles.gridCell, { borderColor: colors.b, width: 52 }]}>
                              <Text style={[styles.gridCellText, { color: pct !== null && pct < 75 ? colors.rt : colors.gt }]}>
                                {pct === null ? '—' : `${pct}%`}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </ScrollView>
                </ScrollView>
              );
            })()}
          </GlassCard>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  glassCard: { padding: 0 },
  monthNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  navArrow: { fontSize: 18, paddingVertical: 13, paddingHorizontal: 16, minWidth: 48, textAlign: 'center' },
  monthTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 16 },
  statsRow: { flexDirection: 'row', paddingHorizontal: 16, marginVertical: 16, gap: 10 },
  statBox: { flex: 1, padding: 14, alignItems: 'center' },
  statNum: { fontFamily: 'Unbounded_900Black', fontSize: 22 },
  statLabel: { fontFamily: 'SpaceMono_400Regular', fontSize: 9, marginTop: 4, letterSpacing: 2 },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 8 },
  calHeaderCell: { width: '14.28%', alignItems: 'center', paddingVertical: 8 },
  calHeaderText: { fontFamily: 'SpaceMono_700Bold', fontSize: 11 },
  calCell: { width: '14.28%', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 8, marginVertical: 2 },
  calDayText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  // Detailed grid
  gridNameCell: { width: 120, paddingVertical: 10, paddingHorizontal: 8, borderWidth: 0.5, justifyContent: 'center' },
  gridCell: { width: 38, paddingVertical: 10, borderWidth: 0.5, alignItems: 'center', justifyContent: 'center' },
  gridHeaderText: { fontFamily: 'SpaceMono_700Bold', fontSize: 9, letterSpacing: 0.5 },
  gridNameText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  gridCellText: { fontFamily: 'SpaceMono_700Bold', fontSize: 10 },

  legend: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginBottom: 24 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendText: { fontFamily: 'Inter_500Medium', fontSize: 12 },

  teacherBar: { flexDirection: 'row', padding: 16, paddingTop: 60, alignItems: 'center' },
  teacherBarTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 13, color: '#fff' },
  teacherBarSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, color: 'rgba(255,255,255,0.70)', marginTop: 2 },
  modeBtn: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, alignItems: 'center', gap: 6 },
  modeBtnText: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, color: '#fff', letterSpacing: 1 },
  teacherBanner: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center' },
  teacherBannerTitle: { fontFamily: 'Unbounded_900Black', fontSize: 22, },
  teacherBannerDate: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 8, letterSpacing: 1 },
  iconBtn: { padding: 8 },
  batchPill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, marginHorizontal: 4 },
  batchPillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },
  quickActions: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 12, gap: 10 },
  quickBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingVertical: 12 },
  quickBtnText: { fontFamily: 'SpaceMono_700Bold', fontSize: 9.5, letterSpacing: 0.4 },
  studentCard: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 14, alignItems: 'center' },
  studentName: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  studentMeta: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 2 },
  markButtons: { flexDirection: 'row', gap: 10 },
  markBtn: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 2 },
  markBtnText: { fontFamily: 'Unbounded_700Bold', fontSize: 14 },
  saveBar: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 18, borderWidth: 1, elevation: 6, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  markedCountText: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, textAlign: 'center', marginBottom: 8 },
  emptyText: { textAlign: 'center', marginTop: 40, fontFamily: 'Inter_400Regular', fontStyle: 'italic' },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.60)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 18 },
  monthPill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, marginHorizontal: 4 },
  monthPillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },
  percentText: { fontFamily: 'Unbounded_700Bold', fontSize: 14 },
  studentId: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 4 },
});
