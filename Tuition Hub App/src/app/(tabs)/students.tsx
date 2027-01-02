import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, TextInput, Alert, Image, Linking } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useLocalSearchParams } from 'expo-router';
import client, { WEB_URL } from '../../api/client';
import { openDoc } from '../../utils/docs';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { downloadPdf } from '../../utils/pdfDownload';
import Papa from 'papaparse';
import GlassCard from '../../components/GlassCard';
import GlassInput from '../../components/GlassInput';
import PremiumButton from '../../components/PremiumButton';
import { useTheme } from '../../context/ThemeContext';
import { openSafeUrl } from '../../utils/safeLinking';
import { ScreenHeader, IconButton, HeaderButton, ScreenSkeleton, RowIcon, ActionRow, Avatar } from '../../components/ui';
import { swrGet } from '../../api/cache';
import { notify } from '../../utils/notify';
import { Modal } from '../../components/KModal';
import { deleteWithUndo } from '../../utils/deleteUndo';
import { useListView } from '../../components/ListTools';
import { FormSheet, FormSection, FieldLabel } from '../../components/FormSheet';
import { useRouter } from 'expo-router';

export default function StudentsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string | null>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Student Profile Dashboard
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Add/Edit Student Form
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mobileNo, setMobileNo] = useState('');
  const [monthlyFee, setMonthlyFee] = useState('');
  const [formBatch, setFormBatch] = useState('');
  const [saving, setSaving] = useState(false);

  // Report-card remark (two short lines the parent sees on the report card): draft with the website's helper, edit, save
  const [remarkOpen, setRemarkOpen] = useState(false);
  const [remark, setRemark] = useState('');
  const [remarkBusy, setRemarkBusy] = useState(false);
  const [remarkNote, setRemarkNote] = useState('');
  const draftRemark = async () => {
    setRemarkBusy(true); setRemarkNote('');
    try {
      const res = await client.post(`/staff/students/${selectedProfile.student._id}/remark/draft`);
      setRemark(String(res.data?.remark || '').slice(0, 320));
      setRemarkNote(res.data?.source === 'ai' ? 'Drafted from marks and attendance. Edit it, then save.' : 'Drafted from marks and attendance (simple rules). Edit it, then save.');
    } catch (e: any) { notify('Could not draft', e?.response?.data?.message || 'Try again in a moment.'); }
    finally { setRemarkBusy(false); }
  };
  const saveRemark = async () => {
    setRemarkBusy(true);
    try {
      const res = await client.post(`/staff/students/${selectedProfile.student._id}/remark`, { remark: remark.trim() });
      setSelectedProfile((p: any) => p ? { ...p, student: { ...p.student, reportRemark: res.data?.remark ?? remark.trim() } } : p);
      setRemarkOpen(false);
      notify('Saved', remark.trim() ? 'Remark saved. It prints on the report card.' : 'Remark cleared.');
    } catch (e: any) { notify('Could not save', e?.response?.data?.message || e?.message || 'Something went wrong.'); }
    finally { setRemarkBusy(false); }
  };
  const [importing, setImporting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const { colors, isDark } = useTheme();

  const fetchStudents = async () => {
    try {
      await Promise.all([
        swrGet('/teacher/students', (d: any) => { setData(d.students || []); setLoading(false); }),
        swrGet('/teacher/batches', (b: any) => {
          setBatches(b.batches || []);
        }, 30000),
      ]);
    } catch (err) {
      console.error('Failed to fetch students', err);
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchStudents(); }, []);
  // Coming from the home-screen search: open that student's profile straight away.
  const { open: openId } = useLocalSearchParams<{ open?: string }>();
  useEffect(() => { if (openId) openProfileModal({ _id: String(openId) }); }, [openId]);

  const handleSaveStudent = async () => {
    if (!studentId.trim() || !studentName.trim() || !mobileNo.trim()) {
      notify('Missing details', 'Name, student ID and mobile number are required.');
      return;
    }
    if (!isEditing && !formBatch) {
      notify('Pick a batch', 'Choose which batch this student joins.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing) {
        await client.put(`/teacher/students/${editingId}`, {
          studentId,
          studentName,
          email,
          mobileNo,
          monthlyFee: Number(monthlyFee) || 0,
          ...(password.trim() ? { password: password.trim() } : {})
        });
        notify('Success', 'Student updated successfully!');
      } else {
        await client.post('/teacher/students', {
          batchId: formBatch,
          studentId,
          studentName,
          email,
          password,
          mobileNo,
          monthlyFee: Number(monthlyFee) || 0
        });
        notify('Success', 'Student added successfully!');
      }
      
      setShowModal(false);
      setStudentId(''); setStudentName(''); setEmail(''); setPassword(''); setMobileNo(''); setMonthlyFee('');
      setRefreshing(true);
      fetchStudents();
    } catch (err: any) {
      notify('Error', err.response?.data?.error || 'Failed to save student');
    } finally {
      setSaving(false);
    }
  };

  const handleBulkImport = async () => {
    if (!selectedBatch || selectedBatch === 'ALL') {
      notify('Pick a batch', 'Select the batch to import students into first.');
      return;
    }
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'text/plain'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets?.[0]) return;

      setImporting(true);
      const csvText = await new File(picked.assets[0].uri).text();
      const parsed = Papa.parse<Record<string, string>>(csvText, { header: true, skipEmptyLines: true });

      const rows = parsed.data.map((r) => ({
        studentName: r.studentName || r.name || '',
        studentId: r.studentId || r.id || '',
        mobileNo: r.mobileNo || r.mobile || '',
        monthlyFee: Number(r.monthlyFee || r.fee) || 0,
        email: r.email || '',
        password: r.password || '',
        batchId: selectedBatch,
      })).filter((r) => r.studentName && r.studentId && r.mobileNo);

      if (rows.length === 0) {
        notify('Nothing to import', 'No valid rows found. The CSV needs studentName, studentId and mobileNo columns.');
        return;
      }

      const res = await client.post('/teacher/students/bulk', rows);
      if (res.data?.success === false) {
        notify('Import failed', res.data.error || 'The server rejected the import.');
        return;
      }

      const inserted = res.data?.inserted ?? rows.length;
      const rowErrors: string[] = res.data?.errors || [];
      if (rowErrors.length > 0) {
        notify(
          `Imported ${inserted} of ${rows.length}`,
          `${rowErrors.length} row${rowErrors.length === 1 ? '' : 's'} skipped:\n${rowErrors.slice(0, 5).join('\n')}${rowErrors.length > 5 ? `\n…and ${rowErrors.length - 5} more` : ''}`
        );
      } else {
        notify('Success', `Imported ${inserted} student${inserted === 1 ? '' : 's'} into this batch.`);
      }
      setRefreshing(true);
      fetchStudents();
    } catch (err: any) {
      notify('Error', err.response?.data?.error || 'Failed to import CSV.');
    } finally {
      setImporting(false);
    }
  };

  const openEditModal = (student: any) => {
    setIsEditing(true);
    setEditingId(student._id);
    setStudentId(student.studentId);
    setStudentName(student.studentName);
    setEmail(student.email || '');
    setPassword('');
    setMobileNo(student.mobileNo || '');
    setMonthlyFee(student.monthlyFee ? student.monthlyFee.toString() : '');
    setShowModal(true);
  };

  const openAddModal = () => {
    setFormBatch(selectedBatch && selectedBatch !== 'ALL' ? selectedBatch : '');
    setIsEditing(false);
    setEditingId('');
    setStudentId('');
    setStudentName('');
    setEmail('');
    setPassword('');
    setMobileNo('');
    setMonthlyFee('');
    setShowModal(true);
  };

  const downloadDirectoryPDF = async () => {
    if (downloading) return;
    setDownloading(true);
    try { await downloadPdf('/teacher/students/directory/pdf', undefined, 'StudentDirectory.pdf'); } finally { setDownloading(false); }
  };

  const handleDeleteStudent = (studentIdStr: string) => {
    const st = (data || []).find((x: any) => x._id === studentIdStr);
    const prev = data;
    setShowProfileModal(false);
    deleteWithUndo({
      kind: 'student', name: `${st?.studentName || 'Student'}${st?.studentId ? ' (' + st.studentId + ')' : ''}`,
      detail: 'Their account is closed; their records are kept.',
      remove: () => setData((data || []).filter((x: any) => x._id !== studentIdStr)),
      restore: () => setData(prev),
      commit: () => client.delete(`/teacher/students/${studentIdStr}`),
      after: () => fetchStudents(),
    });
  };

  const handleToggleActive = async (student: any) => {
    try {
      const res = await client.post(`/teacher/students/${student._id}/toggle-active`);
      const nowActive = typeof res.data?.isActive === 'boolean' ? res.data.isActive : !(student.isActive !== false);
      setSelectedProfile((prev: any) => prev ? { ...prev, student: { ...prev.student, isActive: nowActive } } : prev);
      setRefreshing(true);
      fetchStudents();
    } catch (err: any) {
      notify('Error', err.response?.data?.error || 'Failed to toggle active status');
    }
  };

  // Opens WhatsApp with a ready message for the parent: fee due, absence this month, or the latest marks.
  const waMessage = async (student: any, type: 'fee' | 'absent' | 'marks') => {
    try {
      const res = await client.get(`/teacher/students/${student._id}/whatsapp`, { params: { type } });
      if (res.data?.url) await Linking.openURL(res.data.url);
    } catch (err: any) {
      notify('Cannot send', err?.response?.data?.error || 'Could not prepare the message. Check your internet and try again.');
    }
  };

  const openProfileModal = async (student: any) => {
    setShowProfileModal(true);
    setLoadingProfile(true);
    setSelectedProfile(null);
    try {
      const res = await client.get(`/teacher/student_profile/${student._id}`);
      setSelectedProfile(res.data);
    } catch (err) {
      notify('Could not open', (err as any)?.response?.data?.error || 'Failed to load the student profile.');
      setShowProfileModal(false);
    } finally {
      setLoadingProfile(false);
    }
  };

  const batchStudents = data ? data.filter((s: any) => selectedBatch === 'ALL' || (typeof s.batch === 'object' ? s.batch._id === selectedBatch : s.batch === selectedBatch)) : [];
  const list = useListView(batchStudents, { text: (s: any) => `${s.studentName} ${s.studentId} ${s.mobileNo || ''} ${s.email || ''}`, name: (s: any) => s.studentName || '', date: (s: any) => s.createdAt }, ['name', 'number', 'newest'], 'Search by name, ID or mobile');
  const students = list.rows;

  if (loading) return <ScreenSkeleton />;

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchStudents(); }} />}>
        
        {/* Header Banner */}
        <ScreenHeader eyebrow="Register & view students" title="Students" right={<HeaderButton label="+ Add" onPress={openAddModal} />} />
        <ActionRow items={[{ icon: 'document-text-outline', label: 'Directory PDF', onPress: downloadDirectoryPDF }, { icon: 'document-attach-outline', label: 'Import CSV', onPress: handleBulkImport }, { icon: 'people-circle-outline', label: 'Bulk add', onPress: () => router.push('/bulk_students' as any) }]} />

        {/* Batch Selector */}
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

        {list.tools}
        <Text style={[styles.sectionHeader, { color: colors.fg }]}>Enrolled Students ({students.length})</Text>
        {list.none}

        {students.length === 0 && batchStudents.length > 0 ? null : students.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={48} color={colors.pt} />
            <Text style={[styles.emptyText, { color: colors.fdd }]}>No students in this batch.</Text>
          </View>
        ) : (
          students.map((student: any, index: number) => (
            <TouchableOpacity accessibilityRole="button" key={index} activeOpacity={0.7} onPress={() => openProfileModal(student)}>
              <GlassCard style={[styles.card, student.isActive === false && { opacity: 0.55 }]}>
                {student.profilePhoto ? <Image source={{ uri: student.profilePhoto }} style={styles.avatar} /> : <View style={{ marginRight: 14 }}><Avatar label={student.studentName} size={44} /></View>}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.studentName, { color: colors.fg }]}>{student.studentName}</Text>
                  <Text style={[styles.studentId, { color: colors.fdd }]}>{student.studentId} • {student.mobileNo}{selectedBatch === 'ALL' && student.batch?.name ? ` • ${student.batch.name}` : ''}{student.session === 'Morning' || student.session === 'Evening' ? ` • ${student.session}` : ''}</Text>
                </View>
                {student.isActive === false && (
                  <View style={styles.inactiveBadge}>
                    <Text style={styles.inactiveBadgeText}>INACTIVE</Text>
                  </View>
                )}
                {student.mobileNo ? (
                  <>
                    <RowIcon name="call-outline" size={20} color={colors.pt} label={`Call ${student.studentName}`} onPress={() => Linking.openURL(`tel:${student.mobileNo}`).catch(() => {})} />
                    <RowIcon name="logo-whatsapp" size={20} color="#16a34a" label={`WhatsApp ${student.studentName}`} onPress={() => Linking.openURL(`https://wa.me/91${String(student.mobileNo).replace(/\D/g, '').slice(-10)}`).catch(() => {})} />
                  </>
                ) : null}
                <Ionicons name="pencil" size={18} color={colors.fdd} />
              </GlassCard>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Student Profile Dashboard Modal */}
      <Modal visible={showProfileModal} transparent animationType="slide" onRequestClose={() => setShowProfileModal(false)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={[styles.modalContent, { maxHeight: '95%', height: '90%', padding: 0 }]} intensity={isDark ? 50 : 30}>
            <View style={[styles.modalHeader, { padding: 24, paddingBottom: 16, marginBottom: 0, borderBottomWidth: 1, borderBottomColor: colors.b }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="person" size={22} color={colors.p} style={{ marginRight: 8 }} />
                <Text style={[styles.modalTitle, { color: colors.fg }]}>Student Profile</Text>
              </View>
              <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setShowProfileModal(false)} />
            </View>

            {loadingProfile ? (
              <View style={[styles.center, { backgroundColor: 'transparent' }]}><ActivityIndicator size="large" color={colors.p} /></View>
            ) : selectedProfile ? (
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
                {/* Header Card */}
                <GlassCard style={styles.profileHeaderCard}>
                  {selectedProfile.student.profilePhoto ? <Image source={{ uri: selectedProfile.student.profilePhoto }} style={styles.profileAvatar} /> : <View style={{ marginBottom: 16 }}><Avatar label={selectedProfile.student.studentName} size={80} /></View>}
                  <Text style={[styles.profileName, { color: colors.fg }]}>{selectedProfile.student.studentName}</Text>
                  <Text style={[styles.profileId, { color: colors.fdd }]}>{selectedProfile.student.studentId} • {selectedProfile.student.batch?.name}</Text>
                  
                  <View style={styles.actionRow}>
                    <TouchableOpacity accessibilityRole="button" onPress={() => { setShowProfileModal(false); openEditModal(selectedProfile.student); }} style={[styles.actionBtn, { borderColor: colors.b, backgroundColor: isDark ? colors.bg2 : '#ffffff' }]}>
                      <Ionicons name="pencil" size={16} color={colors.p} />
                      <Text style={[styles.actionBtnText, { color: colors.p }]}>EDIT</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" onPress={() => { setRemark(selectedProfile.student.reportRemark || ''); setRemarkNote(''); setRemarkOpen(true); }} style={[styles.actionBtn, { borderColor: colors.b, backgroundColor: isDark ? colors.bg2 : '#ffffff' }]}>
                      <Ionicons name="chatbox-ellipses" size={16} color={colors.p} />
                      <Text style={[styles.actionBtnText, { color: colors.p }]}>REMARK</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" onPress={() => selectedProfile.links?.report ? openDoc(`${WEB_URL}${selectedProfile.links.report}`, 'Report card') : notify('Not available', 'Open this student once online to load the report.')} style={[styles.actionBtn, { borderColor: colors.b, backgroundColor: isDark ? colors.bg2 : '#ffffff' }]}>
                      <Ionicons name="document-text" size={16} color={colors.p} />
                      <Text style={[styles.actionBtnText, { color: colors.p }]}>REPORT</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" onPress={() => selectedProfile.links?.feeSummary ? openDoc(`${WEB_URL}${selectedProfile.links.feeSummary}`, 'Fee summary') : notify('Not available', 'Open this student once online to load the fee summary.')} style={[styles.actionBtn, { borderColor: colors.b, backgroundColor: isDark ? colors.bg2 : '#ffffff' }]}>
                      <Ionicons name="receipt" size={16} color={colors.p} />
                      <Text style={[styles.actionBtnText, { color: colors.p }]}>FEES</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" onPress={() => waMessage(selectedProfile.student, 'fee')} style={[styles.actionBtn, { borderColor: colors.b, backgroundColor: isDark ? colors.bg2 : '#ffffff' }]}>
                      <Ionicons name="logo-whatsapp" size={16} color="#16a34a" />
                      <Text style={[styles.actionBtnText, { color: colors.p }]}>FEE MSG</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" onPress={() => waMessage(selectedProfile.student, 'absent')} style={[styles.actionBtn, { borderColor: colors.b, backgroundColor: isDark ? colors.bg2 : '#ffffff' }]}>
                      <Ionicons name="logo-whatsapp" size={16} color="#16a34a" />
                      <Text style={[styles.actionBtnText, { color: colors.p }]}>ABSENT MSG</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" onPress={() => waMessage(selectedProfile.student, 'marks')} style={[styles.actionBtn, { borderColor: colors.b, backgroundColor: isDark ? colors.bg2 : '#ffffff' }]}>
                      <Ionicons name="logo-whatsapp" size={16} color="#16a34a" />
                      <Text style={[styles.actionBtnText, { color: colors.p }]}>MARKS MSG</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" onPress={() => handleToggleActive(selectedProfile.student)} style={[styles.actionBtn, { borderColor: colors.b, backgroundColor: isDark ? colors.bg2 : '#ffffff' }]}>
                      <Ionicons name={selectedProfile.student.isActive === false ? 'play' : 'pause'} size={16} color={selectedProfile.student.isActive === false ? colors.lt : colors.pt} />
                      <Text style={[styles.actionBtnText, { color: selectedProfile.student.isActive === false ? colors.lt : colors.pt }]}>
                        {selectedProfile.student.isActive === false ? 'ACTIVATE' : 'DEACTIVATE'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" onPress={() => handleDeleteStudent(selectedProfile.student._id)} style={[styles.actionBtn, { borderColor: 'rgba(220,38,38,0.2)', backgroundColor: isDark ? colors.bg2 : '#ffffff' }]}>
                      <Ionicons name="trash" size={16} color={colors.rt} />
                      <Text style={[styles.actionBtnText, { color: colors.rt }]}>DELETE</Text>
                    </TouchableOpacity>
                  </View>
                </GlassCard>

                {/* Stats Grid */}
                <View style={styles.statsGrid}>
                  <GlassCard style={styles.statBox}>
                    <Text style={[styles.statLabel, { color: colors.fdd }]}>ATTENDANCE</Text>
                    <Text style={[styles.statValue, { color: colors.fg }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{selectedProfile.attendancePercentage}%</Text>
                  </GlassCard>
                  <GlassCard style={styles.statBox}>
                    <Text style={[styles.statLabel, { color: colors.fdd }]}>POINTS</Text>
                    <Text style={[styles.statValue, { color: colors.lt }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{Math.trunc(selectedProfile.student.points || 0)}</Text>
                  </GlassCard>
                  <GlassCard style={styles.statBox}>
                    <Text style={[styles.statLabel, { color: colors.fdd }]}>RANK</Text>
                    <Text style={[styles.statValue, { color: colors.fg }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>#{selectedProfile.studentRank}</Text>
                  </GlassCard>
                </View>

                {/* Recent Scores */}
                <Text style={[styles.sectionHeader, { color: colors.fg }]}>Recent Test Scores</Text>
                {selectedProfile.recentScores.length === 0 ? (
                  <Text style={[styles.emptyTextMini, { color: colors.fdd }]}>No test scores recorded.</Text>
                ) : (
                  selectedProfile.recentScores.slice(0, 5).map((score: any, idx: number) => (
                    <GlassCard key={idx} style={styles.logCard}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.logTitle, { color: colors.pt }]}>{score.testName}</Text>
                        <Text style={[styles.logSub, { color: colors.fdd }]}>{score.subject}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.logValue, { color: score.percentage > 70 ? colors.lt : colors.pt }]}>{score.percentage}%</Text>
                        <Text style={[styles.logSub, { color: colors.fdd }]}>{score.score} marks</Text>
                      </View>
                    </GlassCard>
                  ))
                )}

                {/* Recent Fees */}
                <Text style={[styles.sectionHeader, { color: colors.fg, marginTop: 24 }]}>Recent Fee Payments</Text>
                {selectedProfile.recentFees.length === 0 ? (
                  <Text style={[styles.emptyTextMini, { color: colors.fdd }]}>No fee payments recorded.</Text>
                ) : (
                  selectedProfile.recentFees.slice(0, 5).map((fee: any, idx: number) => (
                    <GlassCard key={idx} style={styles.logCard}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.logTitle, { color: colors.pt }]}>Fee for {fee.month}</Text>
                        <Text style={[styles.logSub, { color: colors.fdd }]}>{fee.method} • {new Date(fee.datePaid).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                      </View>
                      <Text style={[styles.logValue, { color: colors.lt }]}>₹{fee.amount}</Text>
                    </GlassCard>
                  ))
                )}
              </ScrollView>
            ) : null}
          </GlassCard>
        </View>
      </Modal>

      {/* Report-card remark */}
      <FormSheet visible={remarkOpen} title="Report-card remark" onClose={() => setRemarkOpen(false)}
        footer={<PremiumButton title="SAVE REMARK" onPress={saveRemark} loading={remarkBusy} />}>
        <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13, color: colors.fdd, marginBottom: 12 }}>Two short lines for the parent, printed on {selectedProfile?.student?.studentName ? selectedProfile.student.studentName + "'s" : 'the'} report card.</Text>
        <FieldLabel>{`REMARK (${remark.length}/320)`}</FieldLabel>
        <GlassInput value={remark} onChangeText={(t: string) => setRemark(t.slice(0, 320))} multiline numberOfLines={4} placeholder="Draft one, edit it, then save." style={{ minHeight: 100, textAlignVertical: 'top' }} />
        {remarkNote ? <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: colors.fdd, marginTop: 8 }}>{remarkNote}</Text> : null}
        <PremiumButton title="DRAFT FOR ME" onPress={draftRemark} loading={remarkBusy} style={{ marginTop: 12 }} />
      </FormSheet>

      {/* Add Student Modal */}
      <FormSheet
        visible={showModal}
        title={isEditing ? 'Edit Student' : 'Register Student'}
        onClose={() => setShowModal(false)}
        footer={<PremiumButton title={isEditing ? 'SAVE CHANGES' : 'REGISTER STUDENT'} onPress={handleSaveStudent} loading={saving} />}
      >
        {!isEditing ? (
          <FormSection title="Batch" hint="Required">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {batches.filter((b: any) => b.isActive !== false).map((b: any) => (
                <TouchableOpacity key={b._id} accessibilityRole="button" accessibilityState={{ selected: formBatch === b._id }} onPress={() => setFormBatch(b._id)}
                  style={[styles.batchPill, { minHeight: 44, justifyContent: 'center', backgroundColor: colors.bgc, borderColor: colors.b }, formBatch === b._id && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                  <Text style={[styles.batchPillText, { color: colors.fdd }, formBatch === b._id && { color: '#fff' }]}>{b.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </FormSection>
        ) : null}
        <FormSection title="Who" hint="Required">
          <FieldLabel required>Full name</FieldLabel>
          <GlassInput value={studentName} onChangeText={setStudentName} placeholder="e.g. John Doe" returnKeyType="next" />
          <FieldLabel required>Student ID (roll no)</FieldLabel>
          <GlassInput value={studentId} onChangeText={setStudentId} placeholder="e.g. STU1001" autoCapitalize="characters" returnKeyType="next" />
        </FormSection>
        <FormSection title="Contact">
          <FieldLabel required>Mobile number</FieldLabel>
          <GlassInput value={mobileNo} onChangeText={setMobileNo} keyboardType="phone-pad" placeholder="e.g. 9876543210" />
          <FieldLabel>Email (optional)</FieldLabel>
          <GlassInput value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="e.g. student@email.com" />
        </FormSection>
        <FormSection title="Fees and login">
          <FieldLabel>Monthly fee (Rs.)</FieldLabel>
          <GlassInput value={monthlyFee} onChangeText={setMonthlyFee} keyboardType="numeric" placeholder="e.g. 1500" />
          <FieldLabel>{isEditing ? 'New password (optional)' : 'Password'}</FieldLabel>
          <GlassInput value={password} onChangeText={setPassword} placeholder={isEditing ? 'Leave blank to keep current' : 'Leave blank to use the mobile number'} secureTextEntry />
        </FormSection>
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  banner: { margin: 16, borderRadius: 20, padding: 24, marginBottom: 16, flexDirection: 'row', alignItems: 'center' },
  bannerTitle: { fontFamily: 'Unbounded_900Black', fontSize: 22, color: '#fff' },
  bannerSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, color: 'rgba(255,255,255,0.70)', marginTop: 8, letterSpacing: 1 },
  addBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  batchPill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, marginHorizontal: 4 },
  batchPillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },
  sectionHeader: { fontFamily: 'Unbounded_700Bold', fontSize: 16, marginLeft: 16, marginBottom: 12, marginTop: 8 },
  emptyContainer: { justifyContent: 'center', alignItems: 'center', paddingTop: 60, paddingHorizontal: 40 },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 16, marginTop: 12, textAlign: 'center' },
  card: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 10, padding: 16, borderRadius: 16, alignItems: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, marginRight: 14, backgroundColor: '#EDE8F5' },
  studentName: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  studentId: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 4 },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.60)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 18 },
  
  // Profile specific
  profileHeaderCard: { alignItems: 'center', padding: 24, borderRadius: 20, marginBottom: 16 },
  profileAvatar: { width: 80, height: 80, borderRadius: 40, marginBottom: 16, borderWidth: 3, borderColor: '#fff' },
  profileName: { fontFamily: 'Unbounded_700Bold', fontSize: 20, marginBottom: 4 },
  profileId: { fontFamily: 'SpaceMono_400Regular', fontSize: 12, letterSpacing: 1 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 20 },
  inactiveBadge: { backgroundColor: 'rgba(220,38,38,0.12)', borderWidth: 1, borderColor: 'rgba(220,38,38,0.30)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginRight: 10 },
  inactiveBadgeText: { fontFamily: 'SpaceMono_700Bold', fontSize: 9, color: '#dc2626', letterSpacing: 1 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20 },
  actionBtnText: { fontFamily: 'Unbounded_700Bold', fontSize: 10 },
  
  statsGrid: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  statBox: { flex: 1, padding: 16, alignItems: 'center' },
  statLabel: { fontFamily: 'SpaceMono_400Regular', fontSize: 9, letterSpacing: 1, marginBottom: 6 },
  statValue: { fontFamily: 'Unbounded_900Black', fontSize: 20 },
  
  emptyTextMini: { fontFamily: 'Inter_400Regular', fontSize: 13, fontStyle: 'italic', marginBottom: 16 },
  logCard: { flexDirection: 'row', padding: 16, borderRadius: 16, marginBottom: 10, alignItems: 'center' },
  logTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  logSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, marginTop: 4 },
  logValue: { fontFamily: 'Unbounded_700Bold', fontSize: 16 },
  
  fieldLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 2, marginBottom: 8, marginLeft: 2 },
});
