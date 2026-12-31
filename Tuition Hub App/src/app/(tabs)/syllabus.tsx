import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, Alert } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import GlassCard from '../../components/GlassCard';
import { useTheme } from '../../context/ThemeContext';
import { ScreenHeader, IconButton, HeaderButton, RowIcon } from '../../components/ui';
import { swrGet } from '../../api/cache';
import { ScreenSkeleton } from '../../components/ui';
import { notify } from '../../utils/notify';
import { useListView } from '../../components/ListTools';

export default function SyllabusScreen() {
  const { user } = useAuth();
  const [data, setData] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string | null>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { colors, isDark } = useTheme();

  const fetchSyllabus = async () => {
    try {
      const endpoint = user?.role === 'student' ? '/student/syllabus' : '/teacher/syllabus';
      const response = await client.get(endpoint);
      setData(response.data.records || response.data.syllabus || []);

      if (user?.role === 'teacher') {
        await swrGet('/teacher/batches', (b: any) => {
        setBatches(b.batches || []);
      }, 30000);
      }
    } catch (err) {
      console.error('Failed to fetch syllabus', err);
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchSyllabus(); }, []);

  // The website stores just two values: "completed" and "incomplete". The app uses the same, so both always agree.
  const isDone = (s: any) => String(s || '').toLowerCase() === 'completed';

  // A student ticks a chapter as revised (their own list, separate from what the teacher has taught).
  const toggleMine = async (subject: string, chapterNo: number, mine: boolean) => {
    const nextStatus = mine ? 'incomplete' : 'completed';
    setData((prev) => prev.map((r: any) => r.subject === subject ? { ...r, myStatuses: { ...(r.myStatuses || {}), [String(chapterNo)]: nextStatus } } : r));
    try {
      await client.post('/student/syllabus/update', { subject, chapterNo, status: nextStatus });
    } catch (err: any) {
      setData((prev) => prev.map((r: any) => r.subject === subject ? { ...r, myStatuses: { ...(r.myStatuses || {}), [String(chapterNo)]: mine ? 'completed' : 'incomplete' } } : r));
      notify('Could not save', err?.response?.data?.error || 'Please try again.');
    }
  };

  const toggleChapterStatus = async (subject: string, chapterNo: number, currentStatus: string, recordBatch?: any) => {
    if (user?.role !== 'teacher') return;
    const nextStatus = isDone(currentStatus) ? 'incomplete' : 'completed';

    try {
      await client.post('/teacher/syllabus/update', {
        batchId: (recordBatch && (typeof recordBatch === 'object' ? recordBatch._id : recordBatch)) || selectedBatch,
        subject,
        chapterNo,
        status: nextStatus
      });
      fetchSyllabus();
    } catch (err) {
      notify('Error', 'Failed to update syllabus status');
    }
  };

  // Teacher: change how many chapters a subject has (same as the website's + / - buttons)
  const changeCount = async (record: any, action: 'add' | 'remove') => {
    const batchId = typeof record.batch === 'object' ? record.batch?._id : record.batch;
    try {
      await client.post('/staff/syllabus/update-count', { batchId, subject: record.subject, action });
      fetchSyllabus();
    } catch (e: any) { notify('Could not change', e?.response?.data?.message || 'Something went wrong.'); }
  };

  const batchRecords = user?.role === 'teacher' && selectedBatch && selectedBatch !== 'ALL'
    ? (data || []).filter((s: any) => typeof s.batch === 'object' ? s.batch._id === selectedBatch : s.batch === selectedBatch)
    : (data || []);
  const list = useListView(batchRecords, { text: (r: any) => r.subject || '', name: (r: any) => r.subject || '' }, ['name'], 'Search subjects');
  const filteredRecords = list.rows;

  if (loading) return <ScreenSkeleton />;

  const getStatusColor = (status: string) => {
    if (isDone(status)) return '#10b981'; // Green
    return 'rgba(12,12,12,0.15)'; // Gray
  };

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchSyllabus(); }} />}>
        
        <ScreenHeader eyebrow={user?.role === 'teacher' ? 'Tap a chapter to mark it taught' : 'Tap the circle when you have revised a chapter'} title={user?.role === 'teacher' ? 'Syllabus' : 'Syllabus Tracker'} />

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

        {list.tools}
        {list.none}
        {filteredRecords.length === 0 && batchRecords.length > 0 ? null : filteredRecords.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="book-outline" size={48} color={colors.pt} />
            <Text style={[styles.emptyText, { color: colors.fdd }]}>No syllabus data found.</Text>
          </View>
        ) : (
          filteredRecords.map((record: any, index: number) => {
            const totalChapters = record.totalChapters || 10;
            const statuses = record.chapterStatuses || {};
            const mineMap = record.myStatuses || {};
            const isStudent = user?.role === 'student';
            
            let completed = 0;
            let revised = 0;
            const chapterViews = [];
            for (let i = 1; i <= totalChapters; i++) {
              const status = isDone(statuses[i.toString()]) ? 'Taught in class' : 'Not taught yet';
              if (isDone(statuses[i.toString()])) completed++;
              const mine = isDone(mineMap[i.toString()]);
              if (mine) revised++;
              
              chapterViews.push(
                <TouchableOpacity accessibilityRole="button" 
                  key={i} 
                  style={[styles.chapterRow, { borderBottomColor: colors.b }]}
                  disabled={isStudent ? false : user?.role !== 'teacher'}
                  accessibilityLabel={isStudent ? `Chapter ${i}, ${mine ? 'revised' : 'not revised'}` : undefined}
                  onPress={() => isStudent ? toggleMine(record.subject, i, mine) : toggleChapterStatus(record.subject, i, isDone(statuses[i.toString()]) ? 'completed' : 'incomplete', record.batch)}
                >
                  <Text style={[styles.chapterNum, { color: colors.fg }]}>Ch {i}</Text>
                  <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
                    <View style={[styles.statusDot, { backgroundColor: getStatusColor(status) }]} />
                    <Text style={[styles.chapterStatus, { color: colors.fdd }]}>{status}</Text>
                  </View>
                  {user?.role === 'teacher' && (
                    <Ionicons name="swap-horizontal" size={16} color={colors.fdd} />
                  )}
                  {isStudent && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 }}>
                      <Text style={[styles.chapterStatus, { color: mine ? '#10b981' : colors.fdd }]}>{mine ? 'Revised' : 'Revise'}</Text>
                      <Ionicons name={mine ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={mine ? '#10b981' : colors.fdd} />
                    </View>
                  )}
                </TouchableOpacity>
              );
            }

            const progress = Math.round(((isStudent ? revised : completed) / totalChapters) * 100);

            return (
              <GlassCard key={index} style={styles.card}>
                <View style={styles.subjectHeader}>
                  <View>
                    <Text style={[styles.subjectTitle, { color: colors.fg }]}>{record.subject}{selectedBatch === 'ALL' && record.batch?.name ? `  ·  ${record.batch.name}` : ''}</Text>
                    <Text style={[styles.subjectProgress, { color: colors.fdd }]}>{isStudent ? `Taught ${completed}/${totalChapters}  ·  Revised ${revised}/${totalChapters}` : `${completed}/${totalChapters} Chapters`}</Text>
                  </View>
                  <View style={[styles.progressBadge, { backgroundColor: isDark ? colors.bg2 : '#EDE8F5' }]}>
                    <Text style={[styles.progressText, { color: colors.p }]}>{progress}%</Text>
                  </View>
                </View>
                {user?.role === 'teacher' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: colors.fdd }}>Chapters in this subject</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                      <RowIcon name="remove-circle-outline" size={28} color={totalChapters > 1 ? colors.pt : colors.fdd} label={`Remove the last chapter of ${record.subject}`} onPress={() => { if (totalChapters > 1) changeCount(record, 'remove'); }} />
                      <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 14, color: colors.fg, minWidth: 28, textAlign: 'center' }}>{totalChapters}</Text>
                      <RowIcon name="add-circle-outline" size={28} color={colors.pt} label={`Add a chapter to ${record.subject}`} onPress={() => changeCount(record, 'add')} />
                    </View>
                  </View>
                ) : null}

                {/* Progress Bar */}
                <View style={[styles.progressBarBg, { backgroundColor: isDark ? colors.bg2 : 'rgba(12,12,12,0.05)' }]}>
                  <View style={[styles.progressBarFill, { backgroundColor: colors.pm, width: `${progress}%` }]} />
                </View>

                <View style={[styles.chapterList, { borderTopColor: colors.b }]}>
                  {chapterViews}
                </View>
              </GlassCard>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  glassCard: { padding: 20 },
  sectionTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 16 },
  metaText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12, marginTop: 4 },
  banner: { margin: 16, borderRadius: 20, padding: 24, marginBottom: 16, flexDirection: 'row', alignItems: 'center' },
  bannerTitle: { fontFamily: 'Unbounded_900Black', fontSize: 22, color: '#fff' },
  bannerSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, color: 'rgba(255,255,255,0.70)', marginTop: 8, letterSpacing: 1 },
  iconBox: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  batchPill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, marginHorizontal: 4 },
  batchPillActive: { },
  batchPillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },
  batchPillTextActive: { color: '#fff' },
  emptyContainer: { justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 16, marginTop: 12 },
  
  card: { marginHorizontal: 16, marginBottom: 16, padding: 20 },
  subjectHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  subjectTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 16 },
  subjectProgress: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 4 },
  progressBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  progressText: { fontFamily: 'Unbounded_700Bold', fontSize: 12 },
  progressBarBg: { height: 6, borderRadius: 3, marginBottom: 16, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 3 },
  
  chapterList: { borderTopWidth: 1, paddingTop: 8 },
  chapterRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  chapterNum: { fontFamily: 'SpaceMono_700Bold', fontSize: 12, width: 50 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  chapterStatus: { fontFamily: 'Inter_400Regular', fontSize: 13 },
});
