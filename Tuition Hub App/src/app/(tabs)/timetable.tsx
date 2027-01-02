import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, TextInput, Alert } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { istDay } from '../../utils/ist';
import client from '../../api/client';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import GlassCard from '../../components/GlassCard';
import PremiumButton from '../../components/PremiumButton';
import GlassInput from '../../components/GlassInput';
import DateField from '../../components/DateField';
import { useTheme } from '../../context/ThemeContext';
import { swrGet } from '../../api/cache';
import { ScreenSkeleton, RowIcon, ScreenHeader, IconButton } from '../../components/ui';
import { notify } from '../../utils/notify';
import { Modal } from '../../components/KModal';
import { deleteWithUndo } from '../../utils/deleteUndo';
import * as DocumentPicker from 'expo-document-picker';
import { FormSheet, FieldLabel } from '../../components/FormSheet';

export default function TimetableScreen() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Teacher State
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string | null>('ALL');

  // Add/Edit Timetable Form
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [examDate, setExamDate] = useState('');
  const [subject, setSubject] = useState('');
  const [examType, setExamType] = useState('');
  const [chapters, setChapters] = useState('');
  const [saving, setSaving] = useState(false);
  const [formBatch, setFormBatch] = useState('');
  const { colors, isDark } = useTheme();

  const fetchTimetable = async () => {
    try {
      const endpoint = user?.role === 'student' ? '/student/timetable' : '/teacher/timetable';
      await swrGet(endpoint, (d: any) => { setData(d); setLoading(false); });

      if (user?.role === 'teacher') {
        await swrGet('/teacher/batches', (b: any) => {
        setBatches(b.batches || []);
      }, 30000);
      }
    } catch (err) {
      console.error('Failed to fetch timetable', err);
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchTimetable(); }, []);

  const isStudent = user?.role === 'student';
  // Students: add several exams at once, or read them from a photo of the school's timetable (same as the website)
  type Row = { key: number; subject: string; date: string; chapters: string };
  const [multi, setMulti] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [multiType, setMultiType] = useState('Unit Test 1');
  const [multiBusy, setMultiBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const rowKey = React.useRef(1);
  const newRow = (p: Partial<Row> = {}): Row => ({ key: rowKey.current++, subject: '', date: '', chapters: '', ...p });
  const openMulti = () => { setRows([newRow(), newRow()]); setMultiType('Unit Test 1'); setMulti(true); };
  const setRow = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((x) => x.key === key ? { ...x, ...patch } : x));
  const readPhoto = async () => {
    try {
      const pick = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
      if (pick.canceled || !pick.assets?.[0]) return;
      const a = pick.assets[0];
      setReading(true);
      const fd = new FormData();
      fd.append('timetableImage', { uri: a.uri, name: a.name || 'timetable.jpg', type: a.mimeType || 'image/jpeg' } as any);
      const res = await client.post('/student-web/timetable/ocr', fd, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 70000 });
      const list = Array.isArray(res.data?.data) ? res.data.data.slice(0, 30) : [];
      if (!list.length) { notify('Nothing found', 'Could not read any exams from that photo. Try a clearer, straight-on photo, or type them in.'); return; }
      setRows(list.map((x: any) => newRow({ subject: String(x.subject || '').slice(0, 80), date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || '')) ? String(x.date) : '', chapters: String(x.chapters || '').slice(0, 200) })));
      notify('Check the exams', `Found ${list.length} exam${list.length === 1 ? '' : 's'}. Check each one, fix anything wrong, then add them.`);
    } catch (e: any) { notify('Could not read the photo', e?.response?.data?.message || 'Reading a photo needs the internet. Try again, or type the exams in.'); }
    finally { setReading(false); }
  };
  const saveMulti = async () => {
    const filled = rows.filter((x) => x.subject.trim() || x.date);
    if (!filled.length) { notify('Nothing to add', 'Fill in at least one exam.'); return; }
    const bad = filled.findIndex((x) => !x.subject.trim() || !x.date);
    if (bad >= 0) { notify('Missing details', `Exam ${bad + 1} needs both a subject and a date.`); return; }
    setMultiBusy(true);
    try {
      const res = await client.post('/student/timetable', { exams: filled.map((x) => ({ examDate: x.date, subject: x.subject.trim(), examType: multiType, chapters: x.chapters.trim() })) });
      setMulti(false);
      notify('Added', `${res.data?.count || filled.length} exam${(res.data?.count || filled.length) === 1 ? '' : 's'} added.`);
      setRefreshing(true); fetchTimetable();
    } catch (e: any) { notify('Could not add', e?.response?.data?.error || e?.message || 'Something went wrong.'); }
    finally { setMultiBusy(false); }
  };

  const EXAM_TYPES = ['Unit Test 1', 'Unit Test 2', 'Semester 1', 'Semester 2', 'Class Test'];
  const mine = (e: any) => isStudent && e.addedBy === 'student';

  const handleSaveEntry = async () => {
    if (!examDate || !subject) {
      notify('Error', 'Date and Subject are required.');
      return;
    }
    if (!isStudent && !isEditing && !formBatch) { notify('Pick a batch', 'Choose which batch this exam is for.'); return; }
    if (isStudent && !examType) { notify('Exam type', 'Choose the type of exam.'); return; }

    setSaving(true);
    try {
      if (isStudent) {
        const body = { examDate, subject, examType, chapters };
        if (isEditing) await client.put(`/student/timetable/${editingId}`, body);
        else await client.post('/student/timetable', body);
        notify('Success', isEditing ? 'Exam updated.' : 'Exam added.');
      } else if (isEditing) {
        await client.put(`/teacher/timetable/${editingId}`, {
          examDate, subject, examType, chapters
        });
        notify('Success', 'Timetable updated successfully!');
      } else {
        await client.post('/teacher/timetable', {
          batchId: formBatch,
          examDate, subject, examType, chapters
        });
        notify('Success', 'Timetable entry added successfully!');
      }
      setShowModal(false);
      setExamDate(''); setSubject(''); setExamType(''); setChapters('');
      setRefreshing(true);
      fetchTimetable();
    } catch (err: any) {
      notify('Error', err.response?.data?.error || 'Failed to save timetable entry');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = (id: string) => {
    const e = (data?.entries || []).find((x: any) => x._id === id);
    const prev = data;
    deleteWithUndo({
      kind: 'exam', name: `${e?.subject || 'Exam'}${e?.examDate || e?.date ? ' on ' + new Date(e.examDate || e.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}`,
      remove: () => setData({ ...data, entries: (data?.entries || []).filter((x: any) => x._id !== id) }),
      restore: () => setData(prev),
      commit: () => client.delete(`${isStudent ? '/student' : '/teacher'}/timetable/${id}`),
      after: () => fetchTimetable(),
    });
  };

  const openEditModal = (entry: any) => {
    setIsEditing(true);
    setEditingId(entry._id);
    setExamDate(istDay(entry.examDate));
    setSubject(entry.subject);
    setExamType(entry.examType || '');
    setChapters(entry.chapters || '');
    setShowModal(true);
  };

  const openAddModal = () => {
    setFormBatch(selectedBatch && selectedBatch !== 'ALL' ? selectedBatch : '');
    setIsEditing(false);
    setEditingId('');
    setExamDate('');
    setSubject('');
    setExamType(isStudent ? 'Unit Test 1' : '');
    setChapters('');
    setShowModal(true);
  };

  if (loading) return <ScreenSkeleton />;

  const allEntries = data?.entries || [];
  const entries = user?.role === 'teacher' && selectedBatch && selectedBatch !== 'ALL'
    ? allEntries.filter((e: any) => typeof e.batch === 'object' ? e.batch._id === selectedBatch : e.batch === selectedBatch)
    : allEntries;

  // An exam today still counts as upcoming. Soonest first; past ones newest first.
  const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
  const upcoming = entries.filter((e: any) => new Date(e.examDate) >= startOfToday).sort((a: any, b: any) => +new Date(a.examDate) - +new Date(b.examDate));
  const past = entries.filter((e: any) => new Date(e.examDate) < startOfToday).sort((a: any, b: any) => +new Date(b.examDate) - +new Date(a.examDate));
  const batchOf = (e: any) => (selectedBatch === 'ALL' && user?.role === 'teacher' ? (batches.find((b: any) => b._id === (typeof e.batch === 'object' ? e.batch?._id : e.batch))?.name || '') : '');

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchTimetable(); }} />}>
        
        {/* Teacher Banner */}
        <ScreenHeader eyebrow={user?.role === 'teacher' ? 'School exam dates for your batches' : 'Add your school exam dates'} title="School Exams" right={<View style={{ flexDirection: 'row', gap: 8 }}>{isStudent ? <IconButton name="images-outline" label="Add several exams or read them from a photo" onPress={openMulti} /> : null}<IconButton name="add" label="Add a school exam" onPress={openAddModal} /></View>} />

        {/* Batch Selector for Teacher */}
        {user?.role === 'teacher' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingHorizontal: 12, marginBottom: 16 }}>
            <TouchableOpacity accessibilityRole="button" onPress={() => setSelectedBatch('ALL')} style={[styles.batchPill, { backgroundColor: isDark ? colors.bg2 : 'rgba(255,255,255,0.8)', borderColor: colors.b }, selectedBatch === 'ALL' && [styles.batchPillActive, { backgroundColor: colors.pm, borderColor: colors.pm }]]}>
              <Text style={[styles.batchPillText, { color: colors.fdd }, selectedBatch === 'ALL' && styles.batchPillTextActive]}>All batches</Text>
            </TouchableOpacity>
            {batches.map((batch) => (
              <TouchableOpacity accessibilityRole="button"
                key={batch._id}
                onPress={() => setSelectedBatch(batch._id)}
                style={[styles.batchPill, { backgroundColor: isDark ? colors.bg2 : 'rgba(255,255,255,0.8)', borderColor: colors.b }, selectedBatch === batch._id && [styles.batchPillActive, { backgroundColor: colors.pm, borderColor: colors.pm }]]}
              >
                <Text style={[styles.batchPillText, { color: colors.fdd }, selectedBatch === batch._id && styles.batchPillTextActive]}>
                  {batch.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Upcoming */}
        {upcoming.length > 0 && (
          <View style={{ marginTop: 16 }}>
            <Text style={[styles.sectionHeader, { color: colors.fg }]}>Upcoming Exams</Text>
            {upcoming.map((entry: any, index: number) => (
              <GlassCard key={index} style={[styles.examCard, { padding: 0 }]}>
                <View style={[styles.dateBox, { backgroundColor: isDark ? colors.bg2 : '#EDE8F5' }]}>
                  <Text style={[styles.dateDay, { color: colors.p }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{new Date(entry.examDate).getDate()}</Text>
                  <Text style={[styles.dateMonth, { color: colors.pm }]}>{new Date(entry.examDate).toLocaleString('default', { month: 'short' }).toUpperCase()}</Text>
                </View>
                <View style={styles.examInfo}>
                  <Text style={[styles.examSubject, { color: colors.fg }]}>{entry.subject}</Text>
                  <Text style={[styles.examType, { color: colors.fdd }]}>{[entry.examType, batchOf(entry), mine(entry) ? 'Added by you' : ''].filter(Boolean).join('  ·  ')}</Text>
                  <Text style={[styles.examChapters, { color: colors.pm }]}>{entry.chapters || 'All chapters'}</Text>
                </View>
                {(user?.role === 'teacher' || mine(entry)) && (
                  <View style={{ flexDirection: 'row', gap: 12, paddingRight: 10, alignItems: 'center' }}>
                    <RowIcon name="pencil" size={20} color={colors.fdd} label="Edit" onPress={() => openEditModal(entry)} />
                    <RowIcon name="trash" size={20} color={colors.rt} label="Delete" onPress={() => handleDeleteEntry(entry._id)} />
                  </View>
                )}
              </GlassCard>
            ))}
          </View>
        )}

        {/* Past */}
        {past.length > 0 && (
          <View style={{ marginTop: 16 }}>
            <Text style={[styles.sectionHeader, { color: colors.fg }]}>Past Exams</Text>
            {past.map((entry: any, index: number) => (
              <GlassCard key={index} style={[styles.examCard, { padding: 0, opacity: 0.55 }]}>
                <View style={[styles.dateBox, { backgroundColor: isDark ? colors.bg2 : '#EDE8F5' }]}>
                  <Text style={[styles.dateDay, { color: colors.fdd }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{new Date(entry.examDate).getDate()}</Text>
                  <Text style={[styles.dateMonth, { color: colors.fdd }]}>{new Date(entry.examDate).toLocaleString('default', { month: 'short' }).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1, padding: 14, justifyContent: 'center' }}>
                  <Text style={[styles.examSubject, { color: colors.fg }]}>{entry.subject}</Text>
                  <Text style={[styles.examType, { color: colors.fdd }]}>{[entry.examType || 'Internal Exam', batchOf(entry)].filter(Boolean).join('  ·  ')} • Chapters: {entry.chapters || 'All'}</Text>
                </View>
                {(user?.role === 'teacher' || mine(entry)) && (
                  <View style={{ flexDirection: 'row', gap: 12, paddingRight: 10, alignItems: 'center' }}>
                    <RowIcon name="pencil" size={20} color={colors.fdd} label="Edit" onPress={() => openEditModal(entry)} />
                    <RowIcon name="trash" size={20} color={colors.rt} label="Delete" onPress={() => handleDeleteEntry(entry._id)} />
                  </View>
                )}
              </GlassCard>
            ))}
          </View>
        )}

        {entries.length === 0 && (
          <View style={styles.emptyContainer}>
            <Ionicons name="calendar-outline" size={48} color={colors.pt} />
            <Text style={[styles.emptyText, { color: colors.fdd }]}>{isStudent ? 'No exams added yet. Tap + to add your school exam dates.' : 'No exams scheduled yet.'}</Text>
          </View>
        )}
      </ScrollView>

      {isStudent ? (
        <FormSheet visible={multi} title="Add several exams" onClose={() => setMulti(false)}
          footer={<PremiumButton title={(() => { const n = rows.filter((x) => x.subject.trim() || x.date).length; return n === 1 ? 'ADD 1 EXAM' : n > 1 ? `ADD ${n} EXAMS` : 'ADD EXAMS'; })()} onPress={saveMulti} loading={multiBusy} />}>
          <PremiumButton title={reading ? 'READING THE PHOTO...' : 'READ FROM A PHOTO OF THE TIMETABLE'} onPress={readPhoto} loading={reading} style={{ marginBottom: 14 }} />
          <FieldLabel>EXAM TYPE (for all of these)</FieldLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {EXAM_TYPES.map((t) => (
              <TouchableOpacity key={t} accessibilityRole="button" accessibilityState={{ selected: multiType === t }} onPress={() => setMultiType(t)}
                style={[styles.batchPill, { marginHorizontal: 0, minHeight: 44, justifyContent: 'center', backgroundColor: multiType === t ? colors.pm : colors.bgc, borderColor: multiType === t ? colors.pm : colors.b }]}>
                <Text style={[styles.batchPillText, { color: multiType === t ? '#fff' : colors.fdd }]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {rows.map((x, i) => (
            <View key={x.key} style={{ borderWidth: 1, borderColor: colors.b, borderRadius: 14, padding: 12, marginBottom: 10, backgroundColor: colors.bgc }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 11, letterSpacing: 1.5, color: colors.fdd }}>EXAM {i + 1}</Text>
                {rows.length > 1 ? <RowIcon name="close-circle-outline" size={22} color={colors.rt} label={`Remove exam ${i + 1}`} onPress={() => setRows((rs) => rs.filter((y) => y.key !== x.key))} /> : null}
              </View>
              <GlassInput value={x.subject} onChangeText={(t: string) => setRow(x.key, { subject: t })} placeholder="Subject, e.g. Science" />
              <View style={{ height: 8 }} />
              <DateField label={`Exam ${i + 1} date`} value={x.date} onChange={(d: string) => setRow(x.key, { date: d })} placeholder="Pick the date" />
              <View style={{ height: 8 }} />
              <GlassInput value={x.chapters} onChangeText={(t: string) => setRow(x.key, { chapters: t })} placeholder="Chapters (optional)" />
            </View>
          ))}
          {rows.length < 30 ? <PremiumButton title="+ ADD ANOTHER EXAM" onPress={() => setRows((rs) => [...rs, newRow()])} style={{ marginTop: 2 }} /> : null}
        </FormSheet>
      ) : null}

      {/* Add/Edit Exam Modal */}
      {(
        <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
          <View style={styles.modalOverlay}>
            <GlassCard style={styles.modalContent} intensity={isDark ? 50 : 30}>
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.fg }]}>{isEditing ? 'Edit Exam' : isStudent ? 'Add Your Exam' : 'Schedule Exam'}</Text>
                <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setShowModal(false)} />
              </View>

              {!isEditing && !isStudent ? (
                <>
                  <Text style={[styles.fieldLabel, { color: colors.fdd }]}>BATCH</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                    {batches.filter((b: any) => b.isActive !== false).map((b: any) => (
                      <TouchableOpacity key={b._id} accessibilityRole="button" accessibilityState={{ selected: formBatch === b._id }} onPress={() => setFormBatch(b._id)}
                        style={[styles.batchPill, { minHeight: 44, justifyContent: 'center', backgroundColor: colors.bgc, borderColor: colors.b }, formBatch === b._id && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                        <Text style={[styles.batchPillText, { color: colors.fdd }, formBatch === b._id && styles.batchPillTextActive]}>{b.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              ) : null}
              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>EXAM DATE</Text>
              <DateField label="Exam date" value={examDate} onChange={setExamDate} placeholder="Pick the exam date" />

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>SUBJECT</Text>
              <GlassInput value={subject} onChangeText={setSubject} placeholder="e.g. Science" />

              {isStudent ? (
                <>
                  <Text style={[styles.fieldLabel, { color: colors.fdd }]}>EXAM TYPE</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                    {EXAM_TYPES.map((t) => (
                      <TouchableOpacity key={t} accessibilityRole="button" accessibilityState={{ selected: examType === t }} onPress={() => setExamType(t)}
                        style={[styles.batchPill, { marginHorizontal: 0, minHeight: 44, justifyContent: 'center', backgroundColor: examType === t ? colors.pm : colors.bgc, borderColor: examType === t ? colors.pm : colors.b }]}>
                        <Text style={[styles.batchPillText, { color: examType === t ? '#fff' : colors.fdd }]}>{t}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              ) : (
                <>
                  <Text style={[styles.fieldLabel, { color: colors.fdd }]}>EXAM TYPE (Optional)</Text>
                  <GlassInput value={examType} onChangeText={setExamType} placeholder="e.g. Unit Test 1" />
                </>
              )}

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>CHAPTERS (Optional)</Text>
              <GlassInput value={chapters} onChangeText={setChapters} placeholder="e.g. Ch 1, 2, 3" />

              <PremiumButton
                title={isEditing ? 'SAVE CHANGES' : isStudent ? 'ADD EXAM' : 'SCHEDULE EXAM'}
                onPress={handleSaveEntry}
                loading={saving}
                style={{ marginTop: 8 }}
              />
              </ScrollView>
            </GlassCard>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  sectionHeader: { fontFamily: 'Unbounded_700Bold', fontSize: 16, marginHorizontal: 16, marginBottom: 12 },
  examCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 10,
    overflow: 'hidden',
  },
  dateBox: {
    width: 68,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 18,
  },
  dateDay: { fontFamily: 'Unbounded_900Black', fontSize: 22 },
  dateMonth: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 1, marginTop: 2 },
  examInfo: { flex: 1, padding: 14, justifyContent: 'center' },
  examSubject: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  examType: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 3 },
  examChapters: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 4 },
  emptyContainer: { justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 16, marginTop: 12 },

  // Teacher specific
  teacherBanner: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center' },
  teacherBannerTitle: { fontFamily: 'Unbounded_900Black', fontSize: 22, },
  teacherBannerSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, marginTop: 4, letterSpacing: 1.2, textTransform: 'uppercase' },
  addBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  batchPill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, marginHorizontal: 4 },
  batchPillActive: { },
  batchPillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },
  batchPillTextActive: { color: '#fff' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.50)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 18 },
  fieldLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 2, marginBottom: 8, marginLeft: 2 },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  typePill: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  typePillActive: { },
  typePillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 11 },
});
