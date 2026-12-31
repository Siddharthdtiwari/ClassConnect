import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, TextInput, Alert, Image } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import GlassCard from '../../components/GlassCard';
import GlassInput from '../../components/GlassInput';
import PremiumButton from '../../components/PremiumButton';
import { useTheme } from '../../context/ThemeContext';
import { ScreenHeader, IconButton, HeaderButton, RowIcon } from '../../components/ui';
import { notify } from '../../utils/notify';
import { Modal } from '../../components/KModal';
import { cget } from '../../api/cache';
import { deleteWithUndo } from '../../utils/deleteUndo';
import { useListView } from '../../components/ListTools';
import { FormSheet, FormSection, FieldLabel } from '../../components/FormSheet';

export default function TeachersScreen() {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add Teacher Form
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [subjects, setSubjects] = useState('');
  const [password, setPassword] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [saving, setSaving] = useState(false);
  const { colors, isDark } = useTheme();

  const list = useListView(teachers, { text: (t: any) => `${t.teacherName || t.name || ''} ${t.teacherId || ''} ${(t.subjects || []).join(' ')}`, name: (t: any) => t.teacherName || t.name || '' }, ['name'], 'Search teachers');

  const fetchTeachers = async () => {
    try {
      const res = await cget('/teacher/teachers');
      setTeachers(res.data.teachers || []);
    } catch (err) {
      console.error('Failed to fetch teachers', err);
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchTeachers(); }, []);

  const handleSaveTeacher = async () => {
    if (!name || !email) {
      notify('Error', 'Name and Email are required.');
      return;
    }
    const subjectList = subjects.split(',').map((x) => x.trim()).filter(Boolean);
    if (subjectList.length === 0) {
      notify('Error', 'Enter at least one subject (separate several with commas).');
      return;
    }
    if (!isEditing && !teacherId.trim()) {
      notify('Error', 'Teacher ID is required (this is what the teacher types to log in).');
      return;
    }
    if (password && (password.length < 8 || password.length > 72)) {
      notify('Error', 'Password must be 8 to 72 characters.');
      return;
    }
    if (!isEditing && !password) {
      notify('Error', 'Password is required for new teachers.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing) {
        await client.put(`/teacher/teachers/${editingId}`, { teacherName: name, email, subjects: subjectList, password: password || undefined });
        notify('Success', 'Teacher updated successfully!');
      } else {
        await client.post('/teacher/teachers', { teacherName: name, teacherId: teacherId.trim(), email, subjects: subjectList, password });
        notify('Success', 'Teacher added successfully!');
      }
      setShowModal(false);
      setName(''); setEmail(''); setPassword(''); setTeacherId(''); setSubjects('');
      fetchTeachers();
    } catch (err: any) {
      notify('Error', err.response?.data?.error || 'Failed to save teacher');
    } finally {
      setSaving(false);
    }
  };

  const openAddModal = () => {
    setIsEditing(false);
    setEditingId('');
    setName('');
    setEmail('');
    setPassword('');
    setTeacherId('');
    setSubjects('');
    setShowModal(true);
  };

  const openEditModal = (t: any) => {
    setIsEditing(true);
    setEditingId(t._id);
    setName(t.teacherName || t.name || '');
    setEmail(t.email || '');
    setTeacherId(t.teacherId || '');
    setSubjects(Array.isArray(t.subjects) ? t.subjects.join(', ') : '');
    setPassword('');
    setShowModal(true);
  };

  const handleDeleteTeacher = (id: string) => {
    const t = teachers.find((x: any) => x._id === id);
    const prev = teachers;
    deleteWithUndo({
      kind: 'teacher', name: `${t?.teacherName || t?.name || 'Teacher'}${t?.teacherId ? ' (' + t.teacherId + ')' : ''}`,
      remove: () => setTeachers(teachers.filter((x: any) => x._id !== id)),
      restore: () => setTeachers(prev),
      commit: () => client.delete(`/teacher/teachers/${id}`),
      after: () => fetchTeachers(),
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchTeachers(); }} />}>
        
        {/* Header Banner */}
        <ScreenHeader eyebrow="Add or edit co-teachers" title="Teachers" right={<HeaderButton label="+ Add" onPress={openAddModal} />} />

        {list.tools}
        {list.none}
        {teachers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="school-outline" size={48} color={colors.pt} />
            <Text style={[styles.emptyText, { color: colors.fdd }]}>Tap the + button to register a new teacher.</Text>
          </View>
        ) : (
          list.rows.map((t: any, index: number) => (
            <GlassCard key={index} style={styles.teacherRow}>
              <View style={[styles.avatar, { backgroundColor: colors.bg2 }]}>
                <Text style={[styles.avatarText, { color: colors.pt }]}>{(t.teacherName || t.name || 'T').charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1, paddingLeft: 12 }}>
                <Text style={[styles.teacherName, { color: colors.fg }]}>{t.teacherName || t.name}</Text>
                <Text style={[styles.teacherEmail, { color: colors.fdd }]} numberOfLines={1}>{t.email}</Text>
                {Array.isArray(t.subjects) && t.subjects.length ? <Text style={[styles.teacherEmail, { color: colors.pt }]} numberOfLines={1}>{t.subjects.join(', ')}</Text> : null}
              </View>
              <RowIcon name="pencil" size={20} color={colors.fdd} label="Edit" onPress={() => openEditModal(t)} />
              <RowIcon name="trash" size={20} color={colors.rt} label="Delete" onPress={() => handleDeleteTeacher(t._id)} />
            </GlassCard>
          ))
        )}
      </ScrollView>

      {/* Add Teacher Modal */}
      <FormSheet
        visible={showModal}
        title={isEditing ? 'Edit Teacher' : 'Register Teacher'}
        onClose={() => setShowModal(false)}
        footer={<PremiumButton title={isEditing ? 'SAVE CHANGES' : 'REGISTER TEACHER'} onPress={handleSaveTeacher} loading={saving} />}
      >
        <FormSection title="Who" hint="Required">
          <FieldLabel required>Full name</FieldLabel>
          <GlassInput value={name} onChangeText={setName} placeholder="e.g. Jane Smith" returnKeyType="next" />
          <FieldLabel required>Subjects</FieldLabel>
          <GlassInput value={subjects} onChangeText={setSubjects} placeholder="e.g. Maths, Science" />
        </FormSection>
        <FormSection title="Login">
          <FieldLabel required>Teacher ID</FieldLabel>
          <GlassInput value={teacherId} onChangeText={setTeacherId} autoCapitalize="characters" editable={!isEditing} placeholder="e.g. TCH12" />
          <FieldLabel required={!isEditing}>{isEditing ? 'New password (optional)' : 'Password'}</FieldLabel>
          <GlassInput value={password} onChangeText={setPassword} placeholder={isEditing ? 'Leave blank to keep current' : 'Setup a login password'} secureTextEntry />
        </FormSection>
        <FormSection title="Contact">
          <FieldLabel required>Email</FieldLabel>
          <GlassInput value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="teacher@example.com" />
        </FormSection>
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { margin: 16, borderRadius: 20, padding: 24, marginBottom: 16, flexDirection: 'row', alignItems: 'center' },
  bannerTitle: { fontFamily: 'Unbounded_900Black', fontSize: 22, color: '#fff' },
  bannerSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, color: 'rgba(255,255,255,0.70)', marginTop: 8, letterSpacing: 1 },
  addBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { justifyContent: 'center', alignItems: 'center', paddingTop: 80, paddingHorizontal: 40 },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 16, marginTop: 12, textAlign: 'center' },
  
  teacherRow: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 10, padding: 16, borderRadius: 16, alignItems: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontFamily: 'Unbounded_900Black', fontSize: 18 },
  teacherName: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  teacherEmail: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 4 },
  
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.50)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 18 },
  fieldLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 2, marginBottom: 8, marginLeft: 2 },
});
