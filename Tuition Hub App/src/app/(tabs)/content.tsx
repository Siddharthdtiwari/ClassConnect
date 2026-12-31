import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, Linking, TextInput, Alert } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as DocumentPicker from 'expo-document-picker';
import GlassCard from '../../components/GlassCard';
import PremiumButton from '../../components/PremiumButton';
import GlassInput from '../../components/GlassInput';
import { useTheme } from '../../context/ThemeContext';
import { openSafeUrl } from '../../utils/safeLinking';
import { swrGet } from '../../api/cache';
import { ScreenSkeleton, RowIcon, ScreenHeader, IconButton } from '../../components/ui';
import { openDoc } from '../../utils/docs';
import { notify } from '../../utils/notify';
import { Modal } from '../../components/KModal';
import { deleteWithUndo } from '../../utils/deleteUndo';
import { useListView } from '../../components/ListTools';

export default function ContentScreen() {
  const { user } = useAuth();
  // Pick several materials and repost them together into the current academic year
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [reposting, setReposting] = useState(false);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Teacher State
  const [showModal, setShowModal] = useState(false);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string | null>('ALL');
  const [saving, setSaving] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<any>(null);

  // Form State
  const [subject, setSubject] = useState('');
  const [materialType, setMaterialType] = useState('Note');
  const [description, setDescription] = useState('');
  const [link, setLink] = useState('');
  const [materialFile, setMaterialFile] = useState<any>(null);
  const [formBatch, setFormBatch] = useState('');
  const { colors, isDark } = useTheme();

  const fetchContent = async () => {
    try {
      const endpoint = user?.role === 'student' ? '/student/content' : '/teacher/materials';
      await swrGet(endpoint, (d: any) => { setData(d); setLoading(false); });

      if (user?.role === 'teacher') {
        await swrGet('/teacher/batches', (b: any) => {
        setBatches(b.batches || []);
      }, 30000);
      }
    } catch (err) {
      console.error('Failed to fetch content', err);
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchContent(); }, []);

  const resetForm = () => {
    setSubject('');
    setDescription('');
    setLink('');
    setMaterialFile(null);
    setMaterialType('Note');
    setEditingMaterial(null);
  };

  const openEditModal = (material: any) => {
    setEditingMaterial(material);
    setSubject(material.subject || '');
    setMaterialType(material.materialType || 'Note');
    setDescription(material.description || '');
    setLink('');
    setMaterialFile(null);
    setShowModal(true);
  };

  const handleSaveMaterial = async () => {
    if (!subject || (!editingMaterial && !link && !materialFile)) {
      notify('Error', 'Subject and either a Link or a File are required.');
      return;
    }
    if (!editingMaterial && !formBatch) { notify('Pick a batch', 'Choose which batch this is for.'); return; }

    setSaving(true);
    try {
      let formData = new FormData();
      formData.append('batchId', (editingMaterial ? (typeof editingMaterial.batch === 'object' ? editingMaterial.batch?._id : editingMaterial.batch) : formBatch) || selectedBatch || '');
      formData.append('subject', subject);
      formData.append('materialType', materialType);
      formData.append('description', description);
      if (link) formData.append('link', link);

      if (materialFile) {
        formData.append('file', {
          uri: materialFile.uri,
          name: materialFile.name,
          type: materialFile.mimeType || 'application/octet-stream',
        } as any);
      }

      if (editingMaterial) {
        await client.put(`/teacher/materials/${editingMaterial._id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        notify('Success', 'Study material updated!');
      } else {
        await client.post('/teacher/materials', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        notify('Success', 'Study material shared successfully!');
      }
      setShowModal(false);
      resetForm();
      setRefreshing(true);
      fetchContent();
    } catch (err: any) {
      notify('Error', err.response?.data?.message || err.response?.data?.error || 'Failed to save study material');
    } finally {
      setSaving(false);
    }
  };

  const repostPicked = () => {
    if (!picked.length) return;
    const n = picked.length;
    notify('Repost to current year', `Copy ${n} material${n === 1 ? '' : 's'} into the matching batch of the current academic year? Ones already there are skipped.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Repost', onPress: async () => {
        setReposting(true);
        try {
          const res = await client.post('/staff/materials/repost-multiple', { ids: picked });
          setPicking(false); setPicked([]); setRefreshing(true); fetchContent();
          notify('Reposted', res.data?.message || 'Done.');
        } catch (err: any) { notify('Could not repost', err.response?.data?.message || 'Failed to repost materials.'); }
        finally { setReposting(false); }
      } },
    ]);
  };

  const handleRepostMaterial = (material: any) => {
    notify(
      'Repost to current year',
      `Copy "${material.subject}" into the matching batch of the current academic year?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Repost', onPress: async () => {
          try {
            const res = await client.post(`/teacher/materials/repost-single/${material._id}`);
            notify('Success', res.data?.message || 'Material reposted.');
            setRefreshing(true);
            fetchContent();
          } catch (err: any) {
            notify('Error', err.response?.data?.message || 'Failed to repost material.');
          }
        }}
      ]
    );
  };

  const handleDeleteMaterial = (id: string) => {
    const m = (data?.materials || []).find((x: any) => x._id === id);
    const prev = data;
    deleteWithUndo({
      kind: 'material', name: `${m?.subject || 'Material'}${m?.materialType ? ' (' + m.materialType + ')' : ''}`,
      remove: () => setData({ ...data, materials: (data?.materials || []).filter((x: any) => x._id !== id) }),
      restore: () => setData(prev),
      commit: () => client.delete(`/teacher/materials/${id}`),
      after: () => fetchContent(),
    });
  };

  const allMaterials = data?.materials || [];
  const batchMaterials = user?.role === 'teacher' && selectedBatch && selectedBatch !== 'ALL'
    ? allMaterials.filter((m: any) => typeof m.batch === 'object' ? m.batch._id === selectedBatch : m.batch === selectedBatch)
    : allMaterials;
  const list = useListView(batchMaterials, { text: (m: any) => `${m.subject || ''} ${m.title || ''} ${m.materialType || ''}`, name: (m: any) => m.subject || m.title || '', date: (m: any) => m.createdAt }, ['newest', 'name', 'oldest'], 'Search materials');
  const materials = list.rows;

  if (loading) return <ScreenSkeleton />;

  const getFileIcon = (filename: string): string => {
    if (!filename) return 'link-outline';
    const ext = filename.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return 'document-text-outline';
    if (['doc', 'docx'].includes(ext || '')) return 'document-outline';
    if (['ppt', 'pptx'].includes(ext || '')) return 'easel-outline';
    if (['jpg', 'jpeg', 'png', 'gif'].includes(ext || '')) return 'image-outline';
    if (['mp4', 'avi', 'mov'].includes(ext || '')) return 'videocam-outline';
    return 'link-outline';
  };

  const getFileColor = (filename: string): string => {
    if (!filename) return '#5d3a9b';
    const ext = filename.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return '#dc2626';
    if (['doc', 'docx'].includes(ext || '')) return '#2563eb';
    if (['ppt', 'pptx'].includes(ext || '')) return '#ea580c';
    if (['jpg', 'jpeg', 'png', 'gif'].includes(ext || '')) return '#059669';
    return '#5d3a9b';
  };

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchContent(); }} />}>
        
        {/* Teacher Banner */}
        {user?.role === 'teacher' ? (
          <ScreenHeader eyebrow="Share resources and links" title="Study Materials" right={<View style={{ flexDirection: 'row', gap: 8 }}><IconButton name={picking ? 'close' : 'copy-outline'} label={picking ? 'Stop selecting' : 'Select materials to repost'} onPress={() => { setPicking(!picking); setPicked([]); }} /><IconButton name="add" label="Share a resource" onPress={() => { resetForm(); setFormBatch(selectedBatch && selectedBatch !== 'ALL' ? selectedBatch : ''); setShowModal(true); }} /></View>} />
        ) : (
          <ScreenHeader eyebrow={`${materials.length} resource${materials.length === 1 ? '' : 's'} available`} title="Study Materials" />
        )}

        {/* Batch Selector for Teacher */}
        {user?.role === 'teacher' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingHorizontal: 12, marginBottom: 16 }}>
            <TouchableOpacity accessibilityRole="button" onPress={() => setSelectedBatch('ALL')} style={[styles.batchPill, { backgroundColor: colors.bgc, borderColor: colors.b }, selectedBatch === 'ALL' && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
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
        )}

        {list.tools}
        {list.none}
        {materials.length === 0 && batchMaterials.length > 0 ? null : materials.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="library-outline" size={48} color={colors.pt} />
            <Text style={[styles.emptyText, { color: colors.fdd }]}>No study materials available yet.</Text>
          </View>
        ) : (
          materials.map((material: any, index: number) => (
            <TouchableOpacity accessibilityRole="button" key={index} activeOpacity={0.7}
              onPress={() => {
                if (picking) { setPicked(picked.includes(material._id) ? picked.filter((x) => x !== material._id) : [...picked, material._id]); return; }
                const target = material.fileUrl || material.filePath || material.url || material.link;
                if (!openDoc(target, material.subject || material.title || 'Study material')) openSafeUrl(target);
              }}
            >
              <GlassCard style={styles.materialCard}>
                <View style={[styles.fileIconBox, { backgroundColor: `${getFileColor(material.fileName || material.filePath)}15` }]}>
                  <Ionicons name={getFileIcon(material.fileName || material.filePath) as any} size={24} color={getFileColor(material.fileName || material.filePath)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.materialTitle, { color: colors.fg }]} numberOfLines={2}>{material.subject || material.title || 'Untitled'}</Text>
                  <Text style={[styles.materialMeta, { color: colors.fdd }]}>{material.materialType || 'General'} • {material.description || 'No description'}</Text>
                  <Text style={[styles.materialDate, { color: colors.fdd }]}>{new Date(material.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                </View>
                {user?.role === 'teacher' && picking ? (
                  <Ionicons name={picked.includes(material._id) ? 'checkbox' : 'square-outline'} size={26} color={picked.includes(material._id) ? colors.pm : colors.fdd} />
                ) : user?.role === 'teacher' ? (
                  <View style={{ flexDirection: 'row' }}>
                    <RowIcon name="pencil" size={19} color={colors.p} label="Edit" onPress={() => openEditModal(material)} />
                    <RowIcon name="refresh-circle-outline" size={21} color={colors.pm} label="Repost to this year" onPress={() => handleRepostMaterial(material)} />
                    <RowIcon name="trash" size={19} color={colors.rt} label="Delete" onPress={() => handleDeleteMaterial(material._id)} />
                  </View>
                ) : (
                  <Ionicons name="open-outline" size={20} color={colors.fdd} />
                )}
              </GlassCard>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
      {picking ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 90 }}>
          <PremiumButton title={picked.length ? `REPOST ${picked.length} TO THIS YEAR` : 'TICK MATERIALS TO REPOST'} onPress={repostPicked} loading={reposting} />
        </View>
      ) : null}

      {user?.role === 'teacher' && (
        <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
          <View style={styles.modalOverlay}>
            <GlassCard style={styles.modalContent} intensity={isDark ? 50 : 30}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.fg }]}>{editingMaterial ? 'Edit Resource' : 'Share Resource'}</Text>
                <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setShowModal(false)} />
              </View>

              {!editingMaterial ? (
                <>
                  <Text style={[styles.fieldLabel, { color: colors.fdd }]}>BATCH</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                    {batches.filter((b: any) => b.isActive !== false).map((b: any) => (
                      <TouchableOpacity key={b._id} accessibilityRole="button" accessibilityState={{ selected: formBatch === b._id }} onPress={() => setFormBatch(b._id)}
                        style={[styles.batchPill, { minHeight: 44, justifyContent: 'center', backgroundColor: colors.bgc, borderColor: colors.b }, formBatch === b._id && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                        <Text style={[styles.batchPillText, { color: colors.fdd }, formBatch === b._id && { color: '#fff' }]}>{b.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              ) : null}
              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>SUBJECT / TOPIC</Text>
              <GlassInput value={subject} onChangeText={setSubject} placeholder="e.g. Physics Notes Ch-3" />

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>MATERIAL TYPE</Text>
              <View style={styles.typeRow}>
                {['Note', 'Assignment', 'Video', 'Other'].map(t => (
                  <TouchableOpacity accessibilityRole="button" key={t} onPress={() => setMaterialType(t)}
                    style={[styles.typePill, { backgroundColor: colors.bgc, borderColor: colors.b }, materialType === t && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                    <Text style={[styles.typePillText, { color: colors.fdd }, materialType === t && { color: '#fff' }]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>
                {editingMaterial ? 'REPLACE FILE/LINK (Optional — leave empty to keep current)' : 'RESOURCE LINK OR FILE UPLOAD'}
              </Text>
              
              <TouchableOpacity accessibilityRole="button" onPress={async () => {
                try {
                  const res = await DocumentPicker.getDocumentAsync({});
                  if (!res.canceled) setMaterialFile(res.assets[0]);
                } catch (err) {}
              }} style={[styles.uploadBtn, { backgroundColor: isDark ? 'rgba(124,58,237,0.1)' : 'rgba(124,58,237,0.05)', borderColor: isDark ? 'rgba(124,58,237,0.2)' : 'rgba(124,58,237,0.15)' }]}>
                <Ionicons name="document-text" size={20} color={colors.p} />
                <Text style={[styles.uploadBtnText, { color: colors.p }]}>{materialFile ? materialFile.name : 'Upload File (PDF/Doc/Image)'}</Text>
              </TouchableOpacity>
              
              <Text style={[styles.fieldLabel, { alignSelf: 'center', marginVertical: 8, color: colors.fdd }]}>OR PASTE LINK</Text>
              <GlassInput value={link} onChangeText={setLink} placeholder="https://..." autoCapitalize="none" />

              <Text style={[styles.fieldLabel, { color: colors.fdd }]}>DESCRIPTION (Optional)</Text>
              <GlassInput value={description} onChangeText={setDescription} placeholder="Brief details about this resource" />

              <PremiumButton
                title={editingMaterial ? 'SAVE CHANGES' : 'SHARE WITH CLASS'}
                onPress={handleSaveMaterial}
                loading={saving}
                style={{ marginTop: 16 }}
              />
            </GlassCard>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  glassCard: { padding: 20 },
  sectionTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 16 },
  metaText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12, marginTop: 4 },
  emptyContainer: { justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 16, marginTop: 12 },
  materialCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  fileIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  materialTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  materialMeta: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, marginTop: 4 },
  materialDate: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, marginTop: 2 },

  // Teacher specific
  teacherBanner: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center' },
  teacherBannerTitle: { fontFamily: 'Unbounded_900Black', fontSize: 22, },
  teacherBannerSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, marginTop: 4, letterSpacing: 1.2, textTransform: 'uppercase' },
  addBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  batchPill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, marginHorizontal: 4 },
  batchPillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.50)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 18 },
  fieldLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 2, marginBottom: 8, marginLeft: 2 },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 20, flexWrap: 'wrap' },
  typePill: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  typePillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 11 },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, marginBottom: 8, borderWidth: 1 },
  uploadBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 14, marginLeft: 8 },
});
