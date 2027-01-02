import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import client from '../../api/client';
import { LinearGradient } from 'expo-linear-gradient';
import GlassCard from '../../components/GlassCard';
import { useTheme } from '../../context/ThemeContext';
import { notify } from '../../utils/notify';
import { cget } from '../../api/cache';
import { ScreenHeader, HeaderButton, ScreenSkeleton } from '../../components/ui';

export default function BulkAttendanceScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<any>(null);
  
  // Only the months of the academic year (May to April). The first load lets the server pick the month (this month, or the
  // nearest end of the year); after that the arrows follow the server's previous/next month.
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  
  // local matrix state: dateStr -> studentId -> status (P, A, H, '')
  const [attendanceMatrix, setAttendanceMatrix] = useState<Record<string, Record<string, string>>>({});
  const [hasChanges, setHasChanges] = useState(false);
  const { colors, isDark } = useTheme();

  const fetchBulkAttendance = async () => {
    try {
      setLoading(true);
      const res = await cget(selectedMonth ? `/teacher/bulk_attendance?month=${selectedMonth}` : '/teacher/bulk_attendance');
      setData(res.data);
      if (!selectedMonth) { setSelectedMonth(res.data.selectedMonth); setSelectedYear(res.data.selectedYear); }
      setAttendanceMatrix(res.data.attendanceMap || {});
      setHasChanges(false);
    } catch (err) {
      console.error(err);
      notify('Error', 'Failed to fetch bulk attendance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBulkAttendance();
  }, [selectedMonth, selectedYear]);

  const cycleStatus = (dateStr: string, studentId: string) => {
    setAttendanceMatrix(prev => {
      const newMatrix = { ...prev };
      if (!newMatrix[dateStr]) newMatrix[dateStr] = {};
      
      const current = newMatrix[dateStr][studentId] || '';
      let next = 'P';
      if (current === 'P') next = 'A';
      else if (current === 'A') next = 'H';
      else if (current === 'H') next = '';
      
      newMatrix[dateStr] = { ...newMatrix[dateStr], [studentId]: next };
      return newMatrix;
    });
    setHasChanges(true);
  };

  // Deactivated students are not shown (the website hides them too).
  const [inactiveKeys, setInactiveKeys] = useState<Set<string>>(new Set());
  useEffect(() => {
    cget('/teacher/attendance').then((r: any) => {
      setInactiveKeys(new Set((r.data?.students || []).filter((s: any) => s.isActive === false).map((s: any) => `${s.studentId}|${typeof s.batch === 'object' ? s.batch?._id : s.batch}`)));
    }).catch(() => {});
  }, []);
  const visibleStudents: any[] = (data?.students || []).filter((s: any) => s.isActive !== false && !inactiveKeys.has(`${s.studentId}|${s.batch}`));

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: any = {};
      
      // Convert matrix to payload format expected by backend:
      // dateStr: [{studentId, batch, status}]
      
      data.daysArray.forEach((dateStr: string) => {
        visibleStudents.forEach((student: any) => {
          const status = attendanceMatrix[dateStr]?.[student.studentId];
          const before = data?.attendanceMap?.[dateStr]?.[student.studentId];
          // A cell that had a saved mark and is now blank is sent as "" so the server removes that mark.
          if (status || before) {
            if (!payload[dateStr]) payload[dateStr] = [];
            payload[dateStr].push({
              studentId: student.studentId,
              batch: student.batch,
              status: status || ''
            });
          }
        });
      });

      await client.post('/teacher/bulk_save_attendance', { attendanceData: payload });
      notify('Success', 'Bulk attendance saved!');
      setHasChanges(false);
    } catch (err) {
      notify('Error', 'Failed to save bulk attendance');
    } finally {
      setSaving(false);
    }
  };

  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const moveMonth = (delta: number) => {
    if (hasChanges) { notify('Unsaved changes', 'Save this month first, or the marks you changed will be lost.', [{ text: 'Stay', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => { setHasChanges(false); shift(delta); } }]); return; }
    shift(delta);
  };
  const shift = (delta: number) => {
    const t = delta < 0 ? data?.prev : data?.next;
    if (!t) return;
    setSelectedMonth(t.month); setSelectedYear(t.year);
  };
  const CELL = 44, ROW = 48, NAME = 118;

  if (loading && !data) {
    return <ScreenSkeleton />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScreenHeader eyebrow="Matrix spreadsheet entry" title="Bulk Attendance" right={<HeaderButton label={saving ? 'Saving' : 'Save'} onPress={() => { if (hasChanges && !saving) handleSave(); }} />} />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 8 }}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Previous month" disabled={!data?.prev} onPress={() => moveMonth(-1)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: data?.prev ? 1 : 0.3 }}>
          <Ionicons name="chevron-back" size={22} color={colors.fg} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.fg, fontSize: 15 }]}>{data ? `${MONTHS[(data.selectedMonth || 1) - 1]} ${data.selectedYear}` : ''}</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Next month" disabled={!data?.next} onPress={() => moveMonth(1)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: data?.next ? 1 : 0.3 }}>
          <Ionicons name="chevron-forward" size={22} color={colors.fg} />
        </TouchableOpacity>
      </View>
      <Text style={[styles.subtitle, { color: colors.fdd, marginHorizontal: 16, marginBottom: 10 }]}>Tap a box to cycle: P (present), A (absent), H (holiday), blank.{hasChanges ? '  Unsaved changes.' : ''}</Text>

      <ScrollView bounces={false} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 120 }}>
        <GlassCard style={[styles.table, { padding: 0, marginHorizontal: 16, flexDirection: 'row' }]} intensity={isDark ? 40 : 20}>
          {/* Names stay in place while the days scroll sideways */}
          <View style={{ width: NAME, borderRightWidth: 1, borderRightColor: colors.b }}>
            <View style={[styles.headerRow, { height: 40, justifyContent: 'center', paddingHorizontal: 8, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(124,58,237,0.05)', borderBottomColor: colors.pm }]}>
              <Text style={[styles.headerText, { color: colors.p }]}>Student</Text>
            </View>
            {visibleStudents.map((student: any) => (
              <View key={student.studentId} style={{ height: ROW, justifyContent: 'center', paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: colors.b }}>
                <Text style={[styles.studentName, { color: colors.fg }]} numberOfLines={1}>{student.studentName}</Text>
                <Text style={[styles.studentId, { color: colors.fdd }]}>{student.studentId}</Text>
              </View>
            ))}
          </View>
          <ScrollView horizontal bounces={false} showsHorizontalScrollIndicator>
            <View>
              <View style={[styles.headerRow, { height: 40, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(124,58,237,0.05)', borderBottomColor: colors.pm }]}>
                {data?.daysArray.map((date: string) => (
                  <View key={date} style={{ width: CELL, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderRightColor: colors.b }}>
                    <Text style={[styles.headerText, { color: colors.p }]}>{Number(date.split('-')[2])}</Text>
                  </View>
                ))}
              </View>
              {visibleStudents.map((student: any) => (
                <View key={student.studentId} style={{ flexDirection: 'row', height: ROW, borderBottomWidth: 1, borderBottomColor: colors.b }}>
                  {data?.daysArray.map((date: string) => {
                    const status = attendanceMatrix[date]?.[student.studentId] || '';
                    let cellStyle: any = styles.statusEmpty;
                    let textStyle: any = styles.textEmpty;
                    if (status === 'P') { cellStyle = styles.statusP; textStyle = styles.textP; }
                    else if (status === 'A') { cellStyle = styles.statusA; textStyle = styles.textA; }
                    else if (status === 'H') { cellStyle = styles.statusH; textStyle = styles.textH; }
                    return (
                      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${student.studentName}, day ${Number(date.split('-')[2])}, ${status || 'not marked'}`}
                        key={date}
                        style={[{ width: CELL, height: ROW, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderRightColor: colors.b }, cellStyle]}
                        onPress={() => cycleStatus(date, student.studentId)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.statusText, textStyle, !status && { color: colors.fdd }]}>{status || '-'}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        </GlassCard>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 60, paddingHorizontal: 16, paddingBottom: 16, borderBottomWidth: 1 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  title: { fontFamily: 'Unbounded_700Bold', fontSize: 18 },
  subtitle: { fontFamily: 'SpaceMono_400Regular', fontSize: 11 },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  saveBtnText: { fontFamily: 'Unbounded_700Bold', fontSize: 12, color: '#fff' },

  table: { overflow: 'hidden' },
  row: { flexDirection: 'row', borderBottomWidth: 1 },
  headerRow: { flexDirection: 'row', borderBottomWidth: 2 },
  cell: { paddingVertical: 12, paddingHorizontal: 8, borderRightWidth: 1, justifyContent: 'center' },
  headerCell: { alignItems: 'center' },
  stickyCol: { zIndex: 10 },
  
  headerText: { fontFamily: 'SpaceMono_700Bold', fontSize: 10 },
  studentName: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  studentId: { fontFamily: 'SpaceMono_400Regular', fontSize: 9 },

  statusText: { fontFamily: 'Unbounded_700Bold', fontSize: 12 },
  statusEmpty: { },
  textEmpty: { },
  statusP: { backgroundColor: 'rgba(52,211,153,0.1)' },
  textP: { color: '#10b981' },
  statusA: { backgroundColor: 'rgba(248,113,113,0.1)' },
  textA: { color: '#ef4444' },
  statusH: { backgroundColor: 'rgba(99,102,241,0.1)' },
  textH: { color: '#6366f1' },
});
