import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import client from '../../api/client';
import { LinearGradient } from 'expo-linear-gradient';
import GlassCard from '../../components/GlassCard';
import { useTheme } from '../../context/ThemeContext';
import { notify } from '../../utils/notify';
import { cget } from '../../api/cache';
import { ScrollHint, ScreenHeader, HeaderButton, ScreenSkeleton } from '../../components/ui';
import DateField from '../../components/DateField';
import { todayIST } from '../../utils/ist';

export default function BulkFeesScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<any>(null);
  
  // local matrix state: studentId -> month -> { amount, method, datePaid }
  const [feeMatrix, setFeeMatrix] = useState<Record<string, Record<string, any>>>({});
  const [hasChanges, setHasChanges] = useState(false);
  const [globalMethod, setGlobalMethod] = useState('UPI');
  const [globalDate, setGlobalDate] = useState(todayIST());
  const { colors, isDark } = useTheme();

  const fetchBulkFees = async () => {
    try {
      setLoading(true);
      const res = await cget(`/teacher/bulk_fees`);
      setData(res.data);
      setFeeMatrix(JSON.parse(JSON.stringify(res.data.feeMap || {}))); // a separate copy, so editing never changes the saved original
      setHasChanges(false);
    } catch (err) {
      console.error(err);
      notify('Error', 'Failed to fetch bulk fees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBulkFees();
  }, []);

  const updateCell = (studentId: string, month: string, field: string, value: string) => {
    setFeeMatrix(prev => {
      const cell = { ...(prev[studentId]?.[month] || {}), [field]: value };
      // Auto-fill method and date if amount is typed and they are empty
      if (field === 'amount' && value) {
        if (!cell.method) cell.method = globalMethod;
        if (!cell.datePaid) cell.datePaid = globalDate;
      }
      return { ...prev, [studentId]: { ...(prev[studentId] || {}), [month]: cell } };
    });
    setHasChanges(true);
  };

  const ymd = (v: any) => { const t = String(v || ''); if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t; const d = new Date(v); return isNaN(+d) ? t : d.toISOString().split('T')[0]; };

  const handleSave = async () => {
    const badDate = data.students.some((st: any) => data.months.some((m: string) => { const cur = feeMatrix[st.studentId]?.[m]; return cur?.amount && !/^\d{4}-\d{2}-\d{2}$/.test(ymd(cur.datePaid)); }));
    if (badDate) { notify('Check the dates', 'Every payment needs a date written as YYYY-MM-DD, for example 2026-06-01.'); return; }
    setSaving(true);
    try {
      const updates: any[] = [];
      
      data.students.forEach((student: any) => {
        data.months.forEach((month: string) => {
          const original = data.feeMap[student.studentId]?.[month];
          const current = feeMatrix[student.studentId]?.[month];
          
          if (!current) return;
          
          const isNextYear = ["January", "February", "March", "April"].includes(month);
          const cellYear = isNextYear ? data.selectedYear + 1 : data.selectedYear;

          // Check if deleted
          if (original && (!current.amount || current.amount === '')) {
            updates.push({
              studentId: student.studentId,
              month,
              year: cellYear,
              deleteAction: true
            });
            return;
          }
          
          // Check if added/modified
          if (current.amount && (!original || original.amount !== Number(current.amount) || original.method !== current.method || ymd(original.datePaid) !== ymd(current.datePaid))) {
            updates.push({
              studentId: student.studentId,
              studentName: student.studentName,
              month,
              year: cellYear,
              amount: Number(current.amount),
              method: current.method,
              datePaid: current.datePaid,
              deleteAction: false
            });
          }
        });
      });

      if (updates.length > 0) {
        // Emptying a box removes a real payment and its receipt, so ask first and say how many.
        const removals = updates.filter((u: any) => u.deleteAction).length;
        if (removals > 0) {
          const ok = await new Promise<boolean>((resolve) => Alert.alert(
            'Delete payments?',
            `This will delete ${removals} payment${removals === 1 ? '' : 's'} and ${removals === 1 ? 'its receipt' : 'their receipts'}.`,
            [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) }, { text: 'Delete', style: 'destructive', onPress: () => resolve(true) }],
            { cancelable: true, onDismiss: () => resolve(false) },
          ));
          if (!ok) { setSaving(false); return; }
        }
        await client.post('/teacher/bulk_save', { updates });
        notify('Success', 'Bulk fees saved!');
        fetchBulkFees();
      } else {
        notify('Info', 'No changes to save.');
        setHasChanges(false);
      }
    } catch (err) {
      notify('Error', 'Failed to save bulk fees');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) return <ScreenSkeleton />;

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScreenHeader eyebrow="Matrix payments ledger" title="Bulk Fees" right={<HeaderButton label={saving ? 'Saving' : 'Save'} onPress={() => { if (hasChanges && !saving) handleSave(); }} />} />

      <View style={[styles.controlsBar, { borderBottomColor: colors.b }]}>
        <GlassCard style={[styles.controlBox, { padding: 12 }]} intensity={isDark ? 30 : 10}>
          <Text style={[styles.controlLabel, { color: colors.fdd }]}>DEFAULT METHOD</Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
            {['Cash', 'UPI', 'Razorpay'].map(m => (
              <TouchableOpacity accessibilityRole="button" key={m} onPress={() => setGlobalMethod(m)} style={[styles.pill, { backgroundColor: colors.bgc }, globalMethod === m && { backgroundColor: colors.pm }]}>
                <Text style={[styles.pillText, { color: colors.p }, globalMethod === m && { color: '#fff' }]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </GlassCard>
        <GlassCard style={[styles.controlBox, { padding: 12 }]} intensity={isDark ? 30 : 10}>
          <Text style={[styles.controlLabel, { color: colors.fdd }]}>DEFAULT DATE</Text>
          <DateField label="Default date" value={globalDate} onChange={setGlobalDate} placeholder="Pick a date" />
        </GlassCard>
      </View>

      <ScrollHint />
        <ScrollView horizontal bounces={false} contentContainerStyle={{ padding: 16 }}>
        <ScrollView bounces={false}>
          <GlassCard style={[styles.table, { padding: 0 }]} intensity={isDark ? 40 : 20}>
            {/* Header Row */}
            <View style={[styles.headerRow, { backgroundColor: colors.pm, borderBottomColor: colors.pm }]}>
              <View style={[styles.cell, styles.stickyCol, styles.headerCell, { width: 160, backgroundColor: 'transparent', borderRightColor: colors.b }]}>
                <Text style={[styles.headerText, { color: '#fff' }]}>Student Roster</Text>
              </View>
              {data?.months.map((month: string) => (
                <View key={month} style={[styles.cell, styles.headerCell, { width: 140, borderRightColor: colors.b }]}>
                  <Text style={[styles.headerText, { color: '#fff' }]}>{month}</Text>
                </View>
              ))}
            </View>

            {/* Data Rows */}
            {data?.students.map((student: any) => (
              <View key={student.studentId} style={[styles.row, { borderBottomColor: colors.b }]}>
                <View style={[styles.cell, styles.stickyCol, { width: 160, paddingHorizontal: 12, backgroundColor: 'transparent', borderRightColor: colors.b }]}>
                  <Text style={[styles.studentName, { color: colors.fg }]} numberOfLines={1}>{student.studentName}</Text>
                  <Text style={[styles.studentId, { color: colors.p, backgroundColor: colors.bgc }]}>{student.studentId}</Text>
                </View>
                {data?.months.map((month: string) => {
                  const cellData = feeMatrix[student.studentId]?.[month] || {};
                  const isPaid = !!cellData.amount;
                  
                  return (
                    <View key={month} style={[styles.cell, { width: 140, backgroundColor: isPaid ? (isDark ? 'rgba(52,211,153,0.1)' : 'rgba(52,211,153,0.05)') : 'transparent', borderRightColor: colors.b }]}>
                      <View style={styles.inputWrapper}>
                        <Text style={[styles.rupee, isPaid ? { color: colors.gt } : { color: colors.fdd }]}>₹</Text>
                        <TextInput
                          style={[styles.amountInput, { borderBottomColor: colors.b, color: colors.fg }, isPaid && { color: colors.gt }]}
                          value={cellData.amount ? String(cellData.amount) : ''}
                          onChangeText={(val) => updateCell(student.studentId, month, 'amount', val)}
                          keyboardType="number-pad"
                          placeholder={String(student.monthlyFee)}
                          placeholderTextColor={colors.fdd}
                        />
                      </View>
                      <View style={styles.metaRow}>
                        <TextInput
                          style={[styles.methodInput, { color: colors.fdd }]}
                          value={cellData.method || ''}
                          onChangeText={(val) => updateCell(student.studentId, month, 'method', val)}
                          placeholder="Method"
                          placeholderTextColor={colors.fdd}
                        />
                        <TextInput
                          style={[styles.dateCellInput, { color: colors.fdd }]}
                          value={cellData.datePaid ? ymd(cellData.datePaid) : ''}
                          onChangeText={(val) => updateCell(student.studentId, month, 'datePaid', val)}
                          placeholder="Date"
                          placeholderTextColor={colors.fdd}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}
          </GlassCard>
        </ScrollView>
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

  controlsBar: { flexDirection: 'row', padding: 16, gap: 12, borderBottomWidth: 1 },
  controlBox: { flex: 1 },
  controlLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 9, letterSpacing: 1 },
  pill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  pillText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  dateInput: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginTop: 4, borderBottomWidth: 1, paddingBottom: 2 },

  table: { overflow: 'hidden' },
  row: { flexDirection: 'row', borderBottomWidth: 1 },
  headerRow: { flexDirection: 'row', borderBottomWidth: 2 },
  cell: { paddingVertical: 8, paddingHorizontal: 6, borderRightWidth: 1, justifyContent: 'center' },
  headerCell: { alignItems: 'center' },
  stickyCol: { zIndex: 10 },
  
  headerText: { fontFamily: 'SpaceMono_700Bold', fontSize: 11 },
  studentName: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginBottom: 2 },
  studentId: { fontFamily: 'SpaceMono_400Regular', fontSize: 9, alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },

  inputWrapper: { flexDirection: 'row', alignItems: 'center' },
  rupee: { fontFamily: 'Inter_700Bold', fontSize: 12, position: 'absolute', left: 4 },
  amountInput: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 13, paddingLeft: 16, paddingVertical: 2, borderBottomWidth: 1 },
  metaRow: { flexDirection: 'row', gap: 4, marginTop: 4 },
  methodInput: { flex: 1, minWidth: 0, fontFamily: 'SpaceMono_400Regular', fontSize: 9, padding: 0 },
  dateCellInput: { flex: 1.5, minWidth: 0, fontFamily: 'SpaceMono_400Regular', fontSize: 9, padding: 0 },
});
