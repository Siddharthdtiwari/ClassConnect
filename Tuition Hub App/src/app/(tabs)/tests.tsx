import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as DocumentPicker from 'expo-document-picker';
import { WebView } from 'react-native-webview';
import GlassCard from '../../components/GlassCard';
import PremiumButton from '../../components/PremiumButton';
import GlassInput from '../../components/GlassInput';
import DateField from '../../components/DateField';
import { useTheme } from '../../context/ThemeContext';
import { openSafeUrl } from '../../utils/safeLinking';
import { ScreenHeader, IconButton, RowIcon } from '../../components/ui';
import { useStaffRole } from '../../hooks/useStaffRole';
import { swrGet } from '../../api/cache';
import { sortItems, SortMode } from '../../utils/sort';
import { SortChips } from '../../components/ui';
import { openDoc } from '../../utils/docs';
import { WEB_URL } from '../../api/client';
import { ScreenSkeleton } from '../../components/ui';
import { notify } from '../../utils/notify';
import { Modal } from '../../components/KModal';
import { deleteWithUndo } from '../../utils/deleteUndo';
import { useLocalSearchParams } from 'expo-router';
import { sortStudentsByBatchAndId } from '../../utils/sortStudents';

export default function TestsScreen() {
  const { user } = useAuth();
  const staffRole = useStaffRole();
  // Pick several tests and delete them together (owner/admin, like the website), and email a test's marks to students
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [mailing, setMailing] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add/Edit Test Form
  // Question-paper lock (students cannot open the paper before the chosen time; marks stay visible).
  const [lockTest, setLockTest] = useState<any>(null);
  const [lockDate, setLockDate] = useState('');
  const [lockTime, setLockTime] = useState('10:00');
  const [lockBusy, setLockBusy] = useState(false);
  const istDate = (d: any) => new Date(new Date(d).getTime() + 19800000).toISOString().slice(0, 10);
  const istTime = (d: any) => new Date(new Date(d).getTime() + 19800000).toISOString().slice(11, 16);
  const isLockedNow = (t: any) => !!t?.paperUnlockAt && new Date(t.paperUnlockAt).getTime() > Date.now();
  const lockText = (d: any) => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  const openLock = (t: any) => { setLockTest(t); setLockDate(isLockedNow(t) ? istDate(t.paperUnlockAt) : (t.testDate ? istDate(t.testDate) : '')); setLockTime(isLockedNow(t) ? istTime(t.paperUnlockAt) : '10:00'); };
  const saveLock = async (unlock: boolean) => {
    if (!unlock && (!/^\d{4}-\d{2}-\d{2}$/.test(lockDate) || !/^\d{1,2}:\d{2}$/.test(lockTime))) { notify('Check the time', 'Enter the date as YYYY-MM-DD and the time as HH:MM, for example 10:00.'); return; }
    setLockBusy(true);
    try {
      const hhmm = lockTime.length === 4 ? '0' + lockTime : lockTime;
      const unlockAt = unlock ? null : new Date(`${lockDate}T${hhmm}:00+05:30`).toISOString();
      const r = await client.post(`/teacher/tests/${lockTest._id}/lock`, { unlockAt });
      notify('Done', r.data?.message || (unlock ? 'Paper unlocked' : 'Paper locked'));
      setLockTest(null); fetchData();
    } catch (err: any) {
      notify('Could not change the lock', err.response?.data?.message || 'Please try again.');
    } finally { setLockBusy(false); }
  };

  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [subject, setSubject] = useState('');
  const [testDate, setTestDate] = useState('');
  const [totalMarks, setTotalMarks] = useState('');
  const [testFile, setTestFile] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  // AI Paper Generation
  const params = useLocalSearchParams<{ ai?: string }>();
  const [showAiModal, setShowAiModal] = useState(false);
  useEffect(() => { if (params.ai) setShowAiModal(true); }, [params.ai]);
  const [aiTopic, setAiTopic] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState('Medium');
  const [aiContext, setAiContext] = useState('');
  const [aiMarks, setAiMarks] = useState('20');
  const [generating, setGenerating] = useState(false);
  const [showPaperViewer, setShowPaperViewer] = useState(false);
  const [generatedPaper, setGeneratedPaper] = useState('');

  // Teacher State
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string | null>('ALL');
  const [selectedTest, setSelectedTest] = useState<any>(null);
  const [scoreData, setScoreData] = useState<{ students: any[], scores: any[], test: any } | null>(null);
  const [studentScores, setStudentScores] = useState<Record<string, string>>({});
  const [activeSubject, setActiveSubject] = useState<string>('overall');
  const { colors, isDark } = useTheme();
  const [sortMode, setSortMode] = useState<SortMode>('name');

  const fetchData = async () => {
    try {
      const endpoint = user?.role === 'student' ? '/student/scores' : '/teacher/tests';
      await swrGet(endpoint, (d: any) => { setData(d); setLoading(false); });

      if (user?.role === 'teacher') {
        await swrGet('/teacher/batches', (b: any) => {
        setBatches(b.batches || []);
      }, 30000);
      }
    } catch (err) {
      console.error('Failed to fetch test data', err);
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const handleSaveTest = async () => {
    if (!subject || !testDate || !totalMarks) {
      notify('Error', 'Subject, Date, and Total Marks are required.');
      return;
    }

    setSaving(true);
    try {
      let formData = new FormData();
      formData.append('batchId', selectedBatch || '');
      formData.append('subject', subject);
      formData.append('testDate', testDate);
      formData.append('totalMarks', totalMarks);
      if (testFile) {
        formData.append('questionPaperFile', {
          uri: testFile.uri,
          name: testFile.name,
          type: testFile.mimeType || 'application/pdf',
        } as any);
      }

      if (isEditing) {
        await client.put(`/teacher/tests/${editingId}`, {
          subject, testDate, totalMarks: Number(totalMarks)
        });
        notify('Success', 'Test updated successfully!');
      } else {
        await client.post('/teacher/tests', formData, { 
          headers: { 'Content-Type': 'multipart/form-data' } 
        });
        notify('Success', 'Test created successfully!');
      }
      setShowModal(false);
      setSubject(''); setTestDate(''); setTotalMarks(''); setTestFile(null);
      setRefreshing(true);
      fetchData();
    } catch (err: any) {
      notify('Error', err.response?.data?.error || 'Failed to save test');
    } finally {
      setSaving(false);
    }
  };

  const bulkDelete = () => {
    if (!picked.length) return;
    const n = picked.length;
    notify(`Delete ${n} test${n === 1 ? '' : 's'}?`, `Every mark entered for ${n === 1 ? 'it' : 'them'} is deleted too, and ranking points are recalculated. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: `Delete ${n}`, style: 'destructive', onPress: async () => {
        try {
          await client.post('/staff/tests/bulk-delete', { ids: picked });
          setPicking(false); setPicked([]); setRefreshing(true); fetchData();
          notify('Deleted', `${n} test${n === 1 ? '' : 's'} deleted.`);
        } catch (e: any) { notify('Could not delete', e?.response?.data?.message || e?.message || 'Something went wrong.'); }
      } },
    ]);
  };
  const emailMarks = (test: any) => notify(
    `Email marks for ${test.testName || test.subject}?`,
    'Students with a saved email get their mark by email. Anyone who already has their latest mark is skipped. Emails cannot be taken back.',
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Send emails', onPress: async () => {
      setMailing(test._id);
      try {
        const res = await client.post('/staff/scores/notify', { testId: test._id }, { timeout: 60000 });
        notify('Emails sent', res.data?.message || 'Done.');
      } catch (e: any) { notify('Could not send', e?.response?.data?.message || e?.message || 'Something went wrong.'); }
      finally { setMailing(null); }
    } }]
  );

  const handleDeleteTest = (testId: string) => {
    const t = (data?.tests || []).find((x: any) => x._id === testId);
    const prev = data;
    deleteWithUndo({
      kind: 'test', name: `${t?.testName || t?.subject || 'Test'}${t?.testName && t?.subject ? ' (' + t.subject + ')' : ''}`,
      detail: 'Every mark entered for it is deleted too.',
      remove: () => setData({ ...data, tests: (data?.tests || []).filter((x: any) => x._id !== testId) }),
      restore: () => setData(prev),
      commit: () => client.delete(`/teacher/tests/${testId}`),
      after: () => fetchData(),
    });
  };

  const handleAiGenerate = async () => {
    if (!subject || !aiContext.trim()) {
      notify('Error', 'Subject and textbook context are required — paste the chapter text or questions the paper should be based on.');
      return;
    }
    setGenerating(true);
    try {
      const batchName = batches.find(b => b._id === selectedBatch)?.name || '';
      const res = await client.post('/teacher/ai/generate_paper', {
        contextText: aiContext,
        subject,
        topic: aiTopic,
        totalMarks: aiMarks,
        batchName,
        testDate: new Date().toLocaleDateString('en-IN'),
        instructions: `Difficulty level: ${aiDifficulty}`,
      });
      setGeneratedPaper(res.data.html || '');
      setShowAiModal(false);
      setShowPaperViewer(true);
    } catch (err: any) {
      notify('Error', err.response?.data?.message || 'Failed to generate paper');
    } finally {
      setGenerating(false);
    }
  };

  const openEditModal = (test: any) => {
    setIsEditing(true);
    setEditingId(test._id);
    setSubject(test.subject);
    setTestDate(istDate(test.testDate));
    setTotalMarks(test.totalMarks.toString());
    setShowModal(true);
  };

  const openAddModal = () => {
    if (selectedBatch === 'ALL') { notify('Pick a batch', 'Choose a batch above first, then add the test.'); return; }
    setIsEditing(false);
    setEditingId('');
    setSubject('');
    setTestDate('');
    setTotalMarks('');
    setTestFile(null);
    setShowModal(true);
  };

  const openScoreModal = async (test: any) => {
    setSelectedTest(test);
    setShowScoreModal(true);
    setScoreData(null);
    setStudentScores({});
    
    try {
      const batchId = typeof test.batch === 'object' ? test.batch._id : test.batch;
      const res = await client.get(`/teacher/scores/${batchId}/${test._id}`);
      setScoreData(res.data);
      
      const initialScores: Record<string, string> = {};
      res.data.scores.forEach((s: any) => {
        const v = s.score ?? s.marksObtained;
        initialScores[s.studentId] = v === null || v === undefined ? '' : String(v); // blank means absent (AB), as on the website
      });
      setStudentScores(initialScores);
    } catch (err) {
      console.error('Failed to load scores', err);
      notify('Could not open', (err as any)?.response?.data?.error || 'Failed to load the student list.');
      setShowScoreModal(false);
    }
  };

  const saveScores = async () => {
    if (!selectedTest) return;
    
    const max = Number(selectedTest.totalMarks) || 0;
    const entered = Object.values(studentScores).map((v) => String(v ?? '').trim().replace(',', '.')).filter(Boolean); // some keyboards type a comma for the decimal point
    const bad = entered.find((v) => !/^\d+(\.\d+)?$/.test(v) || (max && Number(v) > max));
    if (bad !== undefined) { notify('Check the marks', `"${bad}" is not a valid mark. Marks are numbers from 0 to ${max}. Leave a box blank for absent.`); return; }
    // Everyone in the list is sent: a blank box is saved as absent, the same as the website.
    const scoresArray = (scoreData?.students || []).map((st: any) => {
      const v = String(studentScores[st.studentId] ?? '').trim().replace(',', '.');
      return { studentId: st.studentId, score: v === '' ? null : Number(v) };
    });

    setSaving(true);
    try {
      await client.post(`/teacher/scores/${selectedTest._id}`, { scores: scoresArray });
      notify('Success', 'Scores updated successfully!');
      setShowScoreModal(false);
      setRefreshing(true);
      fetchData();
    } catch (err: any) {
      notify('Error', err.response?.data?.error || 'Failed to save scores');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <ScreenSkeleton />;

  if (user?.role === 'student') {
    const scoresBySubject = data?.scoresBySubject || {};
    const subjects = Object.keys(scoresBySubject);

    // Get tests for active subject
    let activeTests: any[] = [];
    if (activeSubject === 'overall') {
      subjects.forEach((sub) => {
        (scoresBySubject[sub] || []).forEach((t: any) => {
          activeTests.push({ ...t, subject: sub });
        });
      });
    } else {
      activeTests = (scoresBySubject[activeSubject] || []).map((t: any) => ({ ...t, subject: activeSubject }));
    }

    activeTests = sortItems(activeTests, sortMode, { name: (t: any) => t.testName || '', date: (t: any) => t.testDate, score: (t: any) => (Number(t.score) / (Number(t.total) || 100)) });

    // Summary stats
    const totalTests = activeTests.length;
    const isAbs = (t: any) => t.score === null || t.score === undefined || t.score === '';
    const taken = activeTests.filter((t: any) => !isAbs(t));
    const avgPercent = taken.length > 0
      ? taken.reduce((sum: number, t: any) => sum + ((Number(t.score) / (Number(t.total) || 100)) * 100), 0) / taken.length
      : 0;
    const subjectsCount = activeSubject === 'overall' ? subjects.length : 1;

    const getGrade = (pct: number) => {
      if (pct >= 90) return { label: 'A+', color: '#10b981' };
      if (pct >= 80) return { label: 'A', color: '#10b981' };
      if (pct >= 70) return { label: 'B+', color: '#3b82f6' };
      if (pct >= 60) return { label: 'B', color: '#3b82f6' };
      if (pct >= 50) return { label: 'C', color: '#f59e0b' };
      return { label: 'D', color: '#ef4444' };
    };

    const getBarColor = (pct: number) => pct >= 80 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444';

    return (
      <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100, paddingTop: 0 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchData(); }} />}>
        <ScreenHeader eyebrow="Your results" title="Scores" />

        {/* Subject Filter Pills */}
        <View style={{ paddingHorizontal: 16, marginBottom: 16 }}>
          <Text style={[styles.filterLabel, { color: colors.fdd, borderBottomColor: colors.bd }]}>FILTER BY SUBJECT</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => setActiveSubject('overall')}
              style={[styles.filterPill, { borderColor: colors.b, backgroundColor: colors.bgc },
                activeSubject === 'overall' && { backgroundColor: colors.p, borderColor: colors.p }]}
            >
              <Text style={[styles.filterPillText, { color: colors.fdd },
                activeSubject === 'overall' && { color: '#ffffff' }]}>OVERALL</Text>
            </TouchableOpacity>
            {subjects.map((sub) => (
              <TouchableOpacity accessibilityRole="button"
                key={sub}
                onPress={() => setActiveSubject(sub)}
                style={[styles.filterPill, { borderColor: colors.b, backgroundColor: colors.bgc },
                  activeSubject === sub && { backgroundColor: colors.p, borderColor: colors.p }]}
              >
                <Text style={[styles.filterPillText, { color: colors.fdd },
                  activeSubject === sub && { color: '#ffffff' }]}>{sub.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <SortChips value={sortMode} onChange={setSortMode} options={[{ key: 'name', label: 'Name' }, { key: 'number', label: 'Number' }, { key: 'newest', label: 'Newest' }, { key: 'score', label: 'Top score' }]} />

        {/* Summary Stats */}
        <View style={{ flexDirection: 'row', paddingHorizontal: 16, marginBottom: 16, gap: 10 }}>
          <GlassCard style={[styles.summaryBox, { borderColor: 'rgba(124,58,237,0.20)' }]}>
            <Text style={[styles.summaryLabel, { color: colors.pt }]}>TESTS TAKEN</Text>
            <Text style={[styles.summaryValue, { color: colors.fg }]}>{totalTests}</Text>
          </GlassCard>
          <GlassCard style={[styles.summaryBox, { borderColor: 'rgba(16,185,129,0.20)' }]}>
            <Text style={[styles.summaryLabel, { color: '#10b981' }]}>AVG SCORE</Text>
            <Text style={[styles.summaryValue, { color: getBarColor(avgPercent) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{avgPercent.toFixed(1)}%</Text>
          </GlassCard>
          <GlassCard style={[styles.summaryBox, { borderColor: 'rgba(59,130,246,0.20)' }]}>
            <Text style={[styles.summaryLabel, { color: '#3b82f6' }]}>SUBJECTS</Text>
            <Text style={[styles.summaryValue, { color: colors.fg }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{subjectsCount}</Text>
          </GlassCard>
        </View>

        {/* Test Cards */}
        {activeTests.length === 0 ? (
          <GlassCard style={{ margin: 16, padding: 40, alignItems: 'center' }}>
            <Ionicons name="document-text-outline" size={48} color={colors.fdd} style={{ opacity: 0.4 }} />
            <Text style={[styles.testName, { color: colors.fg, marginTop: 12 }]}>No Scores Yet</Text>
            <Text style={[styles.testTopic, { color: colors.fdd, textAlign: 'center', marginTop: 4 }]}>
              No test scores available for {activeSubject === 'overall' ? 'any subject' : activeSubject} yet.
            </Text>
          </GlassCard>
        ) : (
          <View style={{ paddingHorizontal: 16 }}>
            <Text style={[styles.sectionHeader, { color: colors.pt, borderBottomColor: colors.bd }]}>
              {activeSubject === 'overall' ? 'All Test Results' : `${activeSubject} — Test Results`}
            </Text>
            {activeTests.map((score: any, idx: number) => {
              const total = Number(score.total) || 100;
              const absent = score.score === null || score.score === undefined || score.score === '';
              const sc = Number(score.score) || 0;
              const pct = absent ? 0 : (sc / total) * 100;
              const grade = absent ? { label: 'AB', color: '#ef4444' } : getGrade(pct);
              const barColor = getBarColor(pct);

              return (
                <GlassCard key={idx} style={styles.scoreCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {/* Grade Badge */}
                    <View style={[styles.gradeBadge, { backgroundColor: grade.color + '18', borderColor: grade.color + '40' }]}>
                      <Text style={[styles.gradeText, { color: grade.color }]}>{grade.label}</Text>
                    </View>
                    {/* Test Info */}
                    <View style={{ flex: 1, marginLeft: 12, minWidth: 0 }}>
                      <Text style={[styles.testName, { color: colors.fg }]} numberOfLines={1}>{score.testName}</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 }}>
                        <View style={[styles.subjectTag, { backgroundColor: isDark ? 'rgba(124,58,237,0.15)' : 'rgba(124,58,237,0.08)', borderColor: isDark ? 'rgba(124,58,237,0.30)' : 'rgba(124,58,237,0.15)' }]}>
                          <Text style={[styles.subjectTagText, { color: colors.pt }]}>{score.subject}</Text>
                        </View>
                        {score.hasPaper && score.testId ? (
                          <TouchableOpacity accessibilityRole="button" onPress={() => openDoc(`${WEB_URL}/public/test/${score.testId}/${score.sig}`, score.testName)} style={[styles.subjectTag, { borderColor: colors.b, backgroundColor: colors.bg2, flexDirection: 'row', alignItems: 'center', gap: 4 }]} accessibilityLabel="View question paper">
                            <Ionicons name="document-text-outline" size={12} color={colors.pt} /><Text style={[styles.subjectTagText, { color: colors.pt }]}>Paper</Text>
                          </TouchableOpacity>
                        ) : null}
                        {score.locked && score.unlocksAt ? (
                          <View style={[styles.subjectTag, { borderColor: colors.b, backgroundColor: colors.bg2, flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                            <Ionicons name="lock-closed-outline" size={12} color={colors.fdd} /><Text style={[styles.subjectTagText, { color: colors.fdd }]}>Paper opens {lockText(score.unlocksAt)}</Text>
                          </View>
                        ) : null}
                        {score.topic && score.topic !== 'No topic' && (
                          <Text style={[styles.topicText, { color: colors.fd }]}>TOPIC: <Text style={{ fontFamily: 'Inter_600SemiBold', color: colors.fg }}>{score.topic}</Text></Text>
                        )}
                      </View>
                    </View>
                    {/* Score */}
                    <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
                      <Text style={[styles.scoreValue, { color: colors.fg }]}>{absent ? 'Absent' : sc}{absent ? null : <Text style={[styles.scoreTotal, { color: colors.fdd }]}>/ {total}</Text>}</Text>
                      {absent ? null : <Text style={[styles.scorePct, { color: barColor }]}>{pct.toFixed(1)}%</Text>}
                    </View>
                  </View>
                  {/* Progress Bar */}
                  <View style={[styles.progressTrack, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)', marginTop: 12 }]}>
                    <View style={[styles.progressBar, { width: `${Math.min(pct, 100)}%`, backgroundColor: barColor }]} />
                  </View>
                </GlassCard>
              );
            })}
          </View>
        )}
      </ScrollView>
      </View>
    );
  }

  const allTests = data?.tests || [];
  const tests = sortItems(selectedBatch && selectedBatch !== 'ALL'
    ? allTests.filter((t: any) => (typeof t.batch === 'object' ? t.batch._id === selectedBatch : t.batch === selectedBatch))
    : allTests, sortMode === 'score' ? 'name' : sortMode, { name: (t: any) => t.testName || t.subject || '', date: (t: any) => t.testDate, tie: (x: any, y: any) => sortStudentsByBatchAndId({ batch: batches.find((b: any) => b._id === (typeof x.batch === 'object' ? x.batch?._id : x.batch))?.name }, { batch: batches.find((b: any) => b._id === (typeof y.batch === 'object' ? y.batch?._id : y.batch))?.name }) });

  // All-batches view: tests grouped under a heading per batch, in class order (Pre Primary, 1st ... 10th). The chosen sort still applies inside each batch.
  const batchNameOfTest = (t: any) => (typeof t.batch === 'object' ? t.batch?.name : batches.find((b: any) => b._id === t.batch)?.name) || '';
  const shown = selectedBatch === 'ALL' ? [...tests].sort((x: any, y: any) => sortStudentsByBatchAndId({ batch: batchNameOfTest(x) }, { batch: batchNameOfTest(y) })) : tests;

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchData(); }} />}>
        <ScreenHeader
          eyebrow="Create tests and enter scores"
          title="Tests"
          right={<View style={{ flexDirection: 'row', gap: 8 }}>
            {staffRole.isManager ? <IconButton name={picking ? 'close' : 'checkbox-outline'} label={picking ? 'Stop selecting' : 'Select tests to delete'} onPress={() => { setPicking(!picking); setPicked([]); }} /> : null}
            <IconButton name="hardware-chip-outline" label="Generate a paper with AI" onPress={() => setShowAiModal(true)} />
            <IconButton name="add" label="Add a test" onPress={openAddModal} />
          </View>}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingHorizontal: 12, marginBottom: 16 }}>
          <TouchableOpacity accessibilityRole="button"
            onPress={() => setSelectedBatch('ALL')}
            style={[styles.batchPill, { backgroundColor: colors.bgc, borderColor: colors.b }, selectedBatch === 'ALL' && { backgroundColor: colors.pm, borderColor: colors.pm }]}
          >
            <Text style={[styles.batchPillText, { color: colors.fdd }, selectedBatch === 'ALL' && { color: '#fff' }]}>All batches</Text>
          </TouchableOpacity>
          {batches.map((batch) => (
            <TouchableOpacity accessibilityRole="button"
              key={batch._id}
              onPress={() => setSelectedBatch(batch._id)}
              style={[styles.batchPill, { backgroundColor: colors.bgc, borderColor: colors.b }, selectedBatch === batch._id && { backgroundColor: colors.pm, borderColor: colors.pm }]}
            >
              <Text style={[styles.batchPillText, { color: colors.fdd }, selectedBatch === batch._id && { color: '#fff' }]}>
                {batch.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <SortChips value={sortMode === 'score' ? 'name' : sortMode} onChange={setSortMode} options={[{ key: 'name', label: 'Name' }, { key: 'number', label: 'Number' }, { key: 'newest', label: 'Newest' }, { key: 'oldest', label: 'Oldest' }]} />

        {tests.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.fdd }]}>No tests found.</Text>
        ) : (
          shown.map((test: any, index: number) => (
            <React.Fragment key={index}>
            {selectedBatch === 'ALL' && (index === 0 || batchNameOfTest(shown[index - 1]) !== batchNameOfTest(test)) ? (
              <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 12, letterSpacing: 1.5, color: colors.pt, marginHorizontal: 20, marginTop: index === 0 ? 0 : 14, marginBottom: 8 }}>{String(batchNameOfTest(test) || 'NO BATCH').toUpperCase()}</Text>
            ) : null}
            <GlassCard style={[styles.scoreCard, { marginHorizontal: 16 }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.testName, { color: colors.fg }]} numberOfLines={2}>{test.testName || test.subject}</Text>
                <Text style={[styles.testTopic, { color: colors.fdd }]}>{[test.testName ? test.subject : '', selectedBatch === 'ALL' ? (batches.find((b: any) => b._id === (typeof test.batch === 'object' ? test.batch?._id : test.batch))?.name || '') : '', new Date(test.testDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })].filter(Boolean).join('  ·  ')}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, rowGap: 6 }}>
                <View style={[styles.marksBadge, { backgroundColor: isDark ? 'rgba(124,58,237,0.1)' : '#EDE8F5' }]}>
                  <Text style={[styles.marksText, { color: colors.p }]}>{test.totalMarks} marks</Text>
                </View>
                <TouchableOpacity accessibilityRole="button" onPress={() => openScoreModal(test)} style={[styles.enterScoreBtn, { backgroundColor: colors.pm }]}>
                  <Text style={styles.enterScoreBtnText}>SCORES</Text>
                </TouchableOpacity>
                {test.hasPaper && (
                  <TouchableOpacity accessibilityRole="button" onPress={() => openDoc(`${WEB_URL}/public/test/${test._id}/${test.sig}?s=${test.staffSig || ''}`, test.testName || test.subject)} accessibilityLabel="View question paper">
                    <Ionicons name="document-text" size={20} color={colors.p} />
                  </TouchableOpacity>
                )}
                <RowIcon name={isLockedNow(test) ? 'lock-closed' : 'lock-open-outline'} size={20} color={isLockedNow(test) ? colors.rt : colors.fdd} label={isLockedNow(test) ? `Paper locked until ${lockText(test.paperUnlockAt)}. Change or unlock` : 'Lock the question paper until a set time'} onPress={() => openLock(test)} />
                {picking ? (
                  <RowIcon name={picked.includes(test._id) ? 'checkbox' : 'square-outline'} size={26} color={picked.includes(test._id) ? colors.pm : colors.fdd} label={`${picked.includes(test._id) ? 'Untick' : 'Tick'} ${test.testName || test.subject}`} onPress={() => setPicked(picked.includes(test._id) ? picked.filter((x) => x !== test._id) : [...picked, test._id])} />
                ) : (<>
                <RowIcon name="mail-outline" size={20} color={mailing === test._id ? colors.pm : colors.fdd} label="Email marks to students" onPress={() => { if (!mailing) emailMarks(test); }} />
                <RowIcon name="pencil" size={20} color={colors.fdd} label="Edit" onPress={() => openEditModal(test)} />
                <RowIcon name="trash" size={20} color={colors.rt} label="Delete" onPress={() => handleDeleteTest(test._id)} />
                </>)}
              </View>
            </GlassCard>
            </React.Fragment>
          ))
        )}
      </ScrollView>

      {picking ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 90, flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><PremiumButton title={picked.length ? `DELETE ${picked.length} TEST${picked.length === 1 ? '' : 'S'}` : 'TICK TESTS TO DELETE'} onPress={bulkDelete} /></View>
        </View>
      ) : null}

      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }} keyboardShouldPersistTaps="handled">
            <GlassCard style={styles.modalContent} intensity={isDark ? 50 : 30}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.fg }]}>{isEditing ? 'Edit Test' : 'Create New Test'}</Text>
                <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setShowModal(false)} />
              </View>

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>SUBJECT</Text>
              <GlassInput value={subject} onChangeText={setSubject} placeholder="e.g. Mathematics" />

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>TEST DATE</Text>
              <DateField label="Test date" value={testDate} onChange={setTestDate} placeholder="Pick the test date" />

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>TOTAL MARKS</Text>
              <GlassInput value={totalMarks} onChangeText={setTotalMarks} keyboardType="number-pad" placeholder="e.g. 50" />

              {!isEditing && (
                <TouchableOpacity accessibilityRole="button" onPress={async () => {
                  try {
                    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf' });
                    if (!res.canceled) setTestFile(res.assets[0]);
                  } catch (err) {}
                }} style={[styles.uploadBtn, { backgroundColor: isDark ? 'rgba(124,58,237,0.1)' : 'rgba(124,58,237,0.05)', borderColor: isDark ? 'rgba(124,58,237,0.2)' : 'rgba(124,58,237,0.15)' }]}>
                  <Ionicons name="document-text" size={20} color={colors.p} />
                  <Text style={[styles.uploadBtnText, { color: colors.p }]}>{testFile ? testFile.name : 'Upload Test Paper (PDF)'}</Text>
                </TouchableOpacity>
              )}

              <PremiumButton
                title={isEditing ? 'SAVE CHANGES' : 'CREATE TEST'}
                onPress={handleSaveTest}
                loading={saving}
                style={{ marginTop: 8 }}
              />
            </GlassCard>
          </ScrollView>
        </View>
      </Modal>

      {/* AI Generate Modal */}
      <Modal visible={showAiModal} transparent animationType="slide" onRequestClose={() => setShowAiModal(false)}>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }} keyboardShouldPersistTaps="handled">
            <GlassCard style={styles.modalContent} intensity={isDark ? 50 : 30}>
              <View style={styles.modalHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="hardware-chip" size={20} color={colors.p} style={{ marginRight: 8 }} />
                  <Text style={[styles.modalTitle, { color: colors.fg }]}>AI Generate Paper</Text>
                </View>
                <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setShowAiModal(false)} />
              </View>

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>SUBJECT</Text>
              <GlassInput value={subject} onChangeText={setSubject} placeholder="e.g. Science" />

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>TOPIC / CHAPTERS</Text>
              <GlassInput value={aiTopic} onChangeText={setAiTopic} placeholder="e.g. Thermodynamics, Light" />

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>TOTAL MARKS</Text>
              <GlassInput value={aiMarks} onChangeText={setAiMarks} keyboardType="number-pad" placeholder="e.g. 20" />

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>TEXTBOOK CONTEXT (paste chapter text / questions)</Text>
              <GlassInput
                value={aiContext}
                onChangeText={setAiContext}
                placeholder="Paste the textbook excerpt or question bank the AI should draw from..."
                multiline
                numberOfLines={5}
                style={{ minHeight: 110, textAlignVertical: 'top' }}
              />

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>DIFFICULTY</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                {['Easy', 'Medium', 'Hard'].map(d => (
                  <TouchableOpacity accessibilityRole="button" key={d} style={[styles.diffPill, { backgroundColor: colors.bgc, borderColor: colors.b }, aiDifficulty === d && { backgroundColor: colors.pm, borderColor: colors.pm }]} onPress={() => setAiDifficulty(d)}>
                    <Text style={[styles.diffPillText, { color: colors.fdd }, aiDifficulty === d && { color: '#fff' }]}>{d}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <PremiumButton
                title="GENERATE WITH AI"
                onPress={handleAiGenerate}
                loading={generating}
              />
            </GlassCard>
          </ScrollView>
        </View>
      </Modal>

      {/* Scores Modal */}
      <Modal visible={!!lockTest} transparent animationType="slide" onRequestClose={() => setLockTest(null)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalContent} intensity={isDark ? 50 : 30}>
<ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.fg }]}>{isLockedNow(lockTest) ? 'Paper is locked' : 'Lock question paper'}</Text>
              <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setLockTest(null)} />
            </View>
            <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, color: colors.fdd, marginBottom: 12 }}>{lockTest?.testName} ({lockTest?.subject}). Students cannot open the paper until this time. They can still see their marks.</Text>
            <Text style={[styles.fieldLabel, { color: colors.fdd }]}>OPENS ON</Text>
            <DateField label="Opens on" value={lockDate} onChange={setLockDate} placeholder="Pick the date" />
            <Text style={[styles.fieldLabel, { color: colors.fdd }]}>OPENS AT (24-HOUR, INDIA TIME)</Text>
            <GlassInput value={lockTime} onChangeText={setLockTime} placeholder="e.g. 10:00" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {['08:00', '09:00', '10:00', '11:00', '12:00', '14:00', '16:00'].map((tm) => (
                <TouchableOpacity key={tm} accessibilityRole="button" onPress={() => setLockTime(tm)} style={{ minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: lockTime === tm ? colors.pm : colors.b, backgroundColor: lockTime === tm ? colors.pm : colors.bgc }}>
                  <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: lockTime === tm ? '#fff' : colors.fg }}>{tm}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={{ marginTop: 18 }}>
              <PremiumButton title={isLockedNow(lockTest) ? 'CHANGE TIME' : 'LOCK PAPER'} onPress={() => saveLock(false)} loading={lockBusy} />
            </View>
            {isLockedNow(lockTest) ? (
              <TouchableOpacity accessibilityRole="button" onPress={() => saveLock(true)} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
                <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 14, color: colors.pt }}>Unlock now</Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
</GlassCard>
        </View>
      </Modal>

      <Modal visible={showScoreModal} transparent animationType="slide" onRequestClose={() => setShowScoreModal(false)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalOverlay}>
            <GlassCard style={[styles.modalContent, { maxHeight: '90%' }]} intensity={isDark ? 50 : 30}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={[styles.modalTitle, { color: colors.fg }]}>Enter Scores</Text>
                  <Text style={[styles.testTopic, { color: colors.fdd }]}>{selectedTest?.subject} • {selectedTest?.totalMarks} marks</Text>
                </View>
                <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setShowScoreModal(false)} />
              </View>

              {!scoreData ? (
                <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator size="large" color={colors.p} /></View>
              ) : scoreData.students.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.fdd }]}>No students found.</Text>
              ) : (
                <ScrollView style={{ marginBottom: 16 }}>
                  {scoreData.students.map((student: any) => (
                    <View key={student.studentId} style={[styles.scoreInputRow, { borderBottomColor: colors.bd }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.studentName, { color: colors.fg }]}>{student.studentName}</Text>
                        <Text style={[styles.testTopic, { color: colors.fdd }]}>{student.studentId}</Text>
                      </View>
                      <TextInput
                        style={[styles.scoreInput, { backgroundColor: colors.bgc, borderColor: colors.b, color: colors.pm }]}
                        value={studentScores[student.studentId] || ''}
                        onChangeText={(val) => setStudentScores(prev => ({ ...prev, [student.studentId]: val }))}
                        keyboardType="decimal-pad"
                        placeholder="AB"
                        placeholderTextColor={colors.fdd}
                      />
                      <Text style={[styles.maxMarksText, { color: colors.fdd }]}>/ {selectedTest?.totalMarks}</Text>
                    </View>
                  ))}
                </ScrollView>
              )}

              <PremiumButton
                title="SAVE SCORES"
                onPress={saveScores}
                loading={saving}
              />
            </GlassCard>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* AI Paper Viewer Modal */}
      <Modal visible={showPaperViewer} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowPaperViewer(false)}>
        <View style={[styles.viewerContainer, { backgroundColor: isDark ? colors.bg2 : '#F5F1FC' }]}>
          <View style={[styles.viewerHeader, { backgroundColor: colors.bg2, borderBottomColor: colors.bd }]}>
            <Text style={[styles.viewerTitle, { color: colors.fg }]}>AI Generated Paper</Text>
            <RowIcon name="close" size={24} color={colors.fg} label="Close" onPress={() => setShowPaperViewer(false)} />
          </View>
          {Platform.OS === 'web' ? (
            <ScrollView style={styles.viewerScroll}>
              <View style={[styles.paperContentBox, { backgroundColor: colors.bg2, borderColor: colors.b }]}>
                <Text style={[styles.viewerText, { color: colors.fg }]}>{generatedPaper.replace(/<[^>]+>/g, '')}</Text>
              </View>
            </ScrollView>
          ) : (
            <WebView
              originWhitelist={['about:blank']}
              javaScriptEnabled={false}
              source={{ html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:16px;background:#fff">${generatedPaper}</body></html>` }}
              style={{ flex: 1 }}
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
  emptyText: { fontFamily: 'Inter_400Regular', fontStyle: 'italic', fontSize: 16, textAlign: 'center', marginTop: 20 },
  subjectHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  subjectTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 16 },
  testCount: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 1 },
  scoreCard: { padding: 16, borderRadius: 14, marginBottom: 10 },
  testName: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  testTopic: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, marginTop: 3 },
  scoreValue: { fontFamily: 'Unbounded_700Bold', fontSize: 16 },
  scoreTotal: { fontFamily: 'SpaceMono_400Regular', fontSize: 11 },
  scorePct: { fontFamily: 'SpaceMono_700Bold', fontSize: 11, marginTop: 2 },

  // Filter Pills
  filterLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 2, borderBottomWidth: 1, paddingBottom: 8 },
  filterPill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, marginRight: 8 },
  filterPillText: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 1 },

  // Summary Boxes
  summaryBox: { flex: 1, padding: 14, alignItems: 'center', borderWidth: 1 },
  summaryLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 9, letterSpacing: 2 },
  summaryValue: { fontFamily: 'Unbounded_900Black', fontSize: 22, marginTop: 6 },

  // Grade Badge
  gradeBadge: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  gradeText: { fontFamily: 'Unbounded_700Bold', fontSize: 14 },

  // Subject Tag
  subjectTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, borderWidth: 1 },
  subjectTagText: { fontFamily: 'SpaceMono_700Bold', fontSize: 9, letterSpacing: 1, textTransform: 'uppercase' },
  topicText: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Progress Bar
  progressTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  progressBar: { height: 6, borderRadius: 3 },

  // Section Header
  sectionHeader: { fontFamily: 'Unbounded_700Bold', fontSize: 16, marginBottom: 14, borderBottomWidth: 1, paddingBottom: 10 },
  // Teacher View
  teacherBanner: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center' },
  teacherBannerTitle: { fontFamily: 'Unbounded_900Black', fontSize: 22, },
  teacherBannerSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, marginTop: 4, letterSpacing: 1.2, textTransform: 'uppercase' },
  addBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  batchPill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, marginHorizontal: 4 },
  batchPillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },
  marksBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  marksText: { fontFamily: 'Unbounded_700Bold', fontSize: 11 },
  enterScoreBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  enterScoreBtnText: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, color: '#fff', letterSpacing: 1 },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.50)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 18 },
  fieldLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 2, marginBottom: 8, marginLeft: 2 },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, marginBottom: 16, borderWidth: 1 },
  uploadBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 14, marginLeft: 8 },
  scoreInputRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  studentName: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  scoreInput: { width: 60, height: 40, borderWidth: 1, borderRadius: 8, textAlign: 'center', fontFamily: 'Unbounded_700Bold', fontSize: 14 },
  maxMarksText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12, marginLeft: 8, width: 40 },

  diffPill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10 },
  diffPillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },

  viewerContainer: { flex: 1 },
  viewerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, paddingTop: 60, borderBottomWidth: 1 },
  viewerTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 16 },
  closeBtn: { padding: 4 },
  viewerScroll: { flex: 1, padding: 16 },
  paperContentBox: { padding: 20, borderRadius: 12, borderWidth: 1 },
  viewerText: { fontFamily: 'SpaceMono_400Regular', fontSize: 13, lineHeight: 22 },
});
