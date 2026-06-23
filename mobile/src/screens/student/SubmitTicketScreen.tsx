import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';
import * as DocumentPicker from 'expo-document-picker';

export default function SubmitTicketScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const [departments, setDepartments] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedCat, setSelectedCat] = useState<number | null>(null);
  
  // Ticket Type: 'request' or 'complaint'
  const [ticketType, setTicketType] = useState<'request' | 'complaint'>('request');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [loadingCats, setLoadingCats] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Attachment
  const [selectedFile, setSelectedFile] = useState<{ name: string; type: string; uri: string; file?: any } | null>(null);

  const currentLang = i18n.language || 'en';

  useEffect(() => {
    const fetchDepts = async () => {
      setLoadingDepts(true);
      try {
        const res = await api.get('/departments');
        if (res.data.success) {
          setDepartments(res.data.data.departments || res.data.data || []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingDepts(false);
      }
    };
    fetchDepts();
  }, []);

  useEffect(() => {
    if (!selectedDept) {
      setCategories([]);
      setSelectedCat(null);
      return;
    }
    const fetchCategories = async () => {
      setLoadingCats(true);
      try {
        const res = await api.get(`/departments/${selectedDept}/categories`);
        if (res.data.success) {
          // Filter by type if backend didn't already
          const cats = res.data.data.categories || res.data.data || [];
          setCategories(cats);
          setSelectedCat(null);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingCats(false);
      }
    };
    fetchCategories();
  }, [selectedDept]);

  const handleSelectFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setSelectedFile({
          name: asset.name,
          type: asset.mimeType || 'application/octet-stream',
          uri: asset.uri,
          file: asset.file, // exists on Web
        });
      }
    } catch (err) {
      console.error('Error picking document:', err);
      Alert.alert('Error', 'Failed to select file');
    }
  };

  const handleSubmit = async () => {
    if (!selectedDept || !selectedCat || !title.trim() || !description.trim()) {
      Alert.alert(t('error') || 'Error', currentLang === 'fr' ? 'Veuillez remplir tous les champs obligatoires' : 'Please fill in all required fields');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        department_id: selectedDept,
        category_id: selectedCat,
        type: ticketType,
        priority,
        title: title.trim(),
        description: description.trim(),
      };

      const res = await api.post('/tickets', payload);
      if (res.data.success) {
        const ticketId = res.data.data.ticket?.id || res.data.data.id;

        // If file attachment exists, upload it
        if (selectedFile && ticketId) {
          const formData = new FormData();
          if (Platform.OS === 'web' && selectedFile.file) {
            formData.append('file', selectedFile.file);
          } else {
            formData.append('file', {
              uri: selectedFile.uri,
              name: selectedFile.name,
              type: selectedFile.type,
            } as any);
          }

          try {
            await api.post(`/tickets/${ticketId}/attachments`, formData, {
              headers: { 'Content-Type': 'multipart/form-data' }
            });
          } catch (fileErr) {
            console.error('File upload failed', fileErr);
            Alert.alert(currentLang === 'fr' ? 'Avertissement' : 'Warning', currentLang === 'fr' ? 'Ticket soumis, mais l\'envoi de la pièce jointe a échoué.' : 'Ticket submitted, but attachment upload failed.');
          }
        }

        Alert.alert(
          t('success') || 'Success', 
          currentLang === 'fr' 
            ? `Ticket ${res.data.data.ticket?.ticket_number || ''} soumis avec succès !`
            : `Ticket ${res.data.data.ticket?.ticket_number || ''} submitted successfully!`,
          [{ text: 'OK', onPress: () => navigation.navigate('Dashboard') }]
        );
      } else {
        Alert.alert(t('error') || 'Error', res.data.message || (currentLang === 'fr' ? 'Échec de la soumission' : 'Submission failed'));
      }
    } catch (e: any) {
      Alert.alert(t('error') || 'Error', e.response?.data?.message || t('err_network') || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>← {t('back') || 'Back'}</Text>
          </TouchableOpacity>
          <Text style={styles.title}>{t('submit_new_ticket_title') || 'Submit New Ticket'}</Text>
          <Text style={styles.subtitle}>{t('submit_ticket_subtitle') || 'Fill in details to open a request or complaint'}</Text>
        </View>

        <View style={styles.card}>
          {/* Ticket Type */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('ticket_type_label') || 'Ticket Type *'}</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleBtn, ticketType === 'request' && styles.toggleActive]}
                onPress={() => setTicketType('request')}
              >
                <Text style={[styles.toggleBtnText, ticketType === 'request' && styles.toggleBtnTextActive]}>
                  {t('request_label') || '📝 Request (Requête)'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, ticketType === 'complaint' && styles.toggleActiveDanger]}
                onPress={() => setTicketType('complaint')}
              >
                <Text style={[styles.toggleBtnText, ticketType === 'complaint' && styles.toggleBtnTextActiveDanger]}>
                  {t('complaint_label') || '⚠️ Complaint (Plainte)'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Department Selection */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('target_department') || 'Target Department *'}</Text>
            {loadingDepts ? (
              <ActivityIndicator color={Colors.primary} />
            ) : (
              <View style={styles.chipsContainer}>
                {departments.map((dept) => (
                  <TouchableOpacity
                    key={dept.id}
                    style={[styles.chip, selectedDept === dept.id && styles.chipActive]}
                    onPress={() => setSelectedDept(dept.id)}
                  >
                    <Text style={[styles.chipText, selectedDept === dept.id && styles.chipTextActive]}>
                      {currentLang === 'fr' ? dept.name_fr : dept.name_en}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Category Selection */}
          {selectedDept !== null && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('category_label') || 'Category *'}</Text>
              {loadingCats ? (
                <ActivityIndicator color={Colors.primary} />
              ) : categories.length === 0 ? (
                <Text style={styles.emptyText}>{t('no_categories') || 'No categories found for this department'}</Text>
              ) : (
                <View style={styles.chipsContainer}>
                  {categories
                    .filter((cat) => cat.type === ticketType)
                    .map((cat) => (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.chip, selectedCat === cat.id && styles.chipActive]}
                        onPress={() => setSelectedCat(cat.id)}
                      >
                        <Text style={[styles.chipText, selectedCat === cat.id && styles.chipTextActive]}>
                          {currentLang === 'fr' ? cat.name_fr : cat.name_en}
                        </Text>
                      </TouchableOpacity>
                    ))}
                </View>
              )}
            </View>
          )}

          {/* Priority */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('priority_level') || 'Priority Level'}</Text>
            <View style={styles.toggleRow}>
              {(['low', 'medium', 'high'] as const).map((pri) => (
                <TouchableOpacity
                  key={pri}
                  style={[
                    styles.toggleBtn, 
                    priority === pri && styles.toggleActive,
                    priority === pri && pri === 'high' && { backgroundColor: Colors.danger }
                  ]}
                  onPress={() => setPriority(pri)}
                >
                  <Text style={[styles.toggleBtnText, priority === pri && styles.toggleBtnTextActive]}>
                    {t(`priority_${pri}`) || pri.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Title */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('subject_title') || 'Subject / Title *'}</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder={t('subject_placeholder') || 'Brief summary of your inquiry'}
              placeholderTextColor={Colors.textLight}
            />
          </View>

          {/* Description */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('detailed_description') || 'Detailed Description *'}</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder={t('description_placeholder') || 'Describe your issue or request in detail...'}
              placeholderTextColor={Colors.textLight}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
            />
          </View>

          {/* File Upload */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('attach_document') || 'Attach Supporting Document (Optional, Max 10MB)'}</Text>
            <TouchableOpacity style={styles.fileBtn} onPress={handleSelectFile}>
              <Text style={styles.fileBtnText}>📎 {selectedFile ? (t('change_file') || 'Change File') : (t('select_file') || 'Select PDF or Image')}</Text>
            </TouchableOpacity>
            {selectedFile && (
              <View style={styles.fileRow}>
                <Text style={styles.fileName}>{selectedFile.name}</Text>
                <TouchableOpacity onPress={() => setSelectedFile(null)}>
                  <Text style={styles.fileRemove}>❌</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitBtn, submitting && styles.btnDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitBtnText}>{t('submit_ticket') || 'Submit Ticket'}</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: Colors.bg },
  scroll:      { paddingBottom: 40, paddingHorizontal: Spacing.base },
  header:      { paddingVertical: Spacing.xl },
  backBtn:     { marginBottom: Spacing.md },
  backText:    { color: Colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  title:       { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, color: Colors.text },
  subtitle:    { fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginTop: 4 },
  card:        { backgroundColor: Colors.card, borderRadius: Radius.xl, padding: Spacing.lg, ...Shadow.md, marginBottom: 20 },
  inputGroup:  { marginBottom: Spacing.lg },
  label:       { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold, color: Colors.text, marginBottom: 8 },
  toggleRow:   { flexDirection: 'row', gap: 8, backgroundColor: Colors.inputBg, padding: 4, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  toggleBtn:   { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: Radius.sm },
  toggleActive:{ backgroundColor: Colors.primary },
  toggleActiveDanger:{ backgroundColor: Colors.danger },
  toggleBtnText:{ fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.semibold },
  toggleBtnTextActive:{ color: '#fff' },
  toggleBtnTextActiveDanger:{ color: '#fff' },
  chipsContainer:{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:        { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border },
  chipActive:  { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText:    { fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.medium },
  chipTextActive:{ color: '#fff', fontWeight: Typography.weights.semibold },
  input:       { backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, fontSize: Typography.sizes.base, color: Colors.text },
  textArea:    { height: 120 },
  emptyText:   { color: Colors.textLight, fontSize: Typography.sizes.sm, fontStyle: 'italic' },
  fileBtn:     { borderStyle: 'dashed', borderWidth: 2, borderColor: Colors.border, borderRadius: Radius.md, paddingVertical: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.inputBg },
  fileBtnText: { color: Colors.primary, fontWeight: Typography.weights.semibold, fontSize: Typography.sizes.sm },
  fileRow:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.inputBg, borderRadius: Radius.md, padding: Spacing.md, marginTop: Spacing.sm, borderWidth: 1, borderColor: Colors.border },
  fileName:    { fontSize: Typography.sizes.sm, color: Colors.text, fontWeight: Typography.weights.medium, flex: 1 },
  fileRemove:  { fontSize: 16, marginLeft: 8 },
  submitBtn:   { backgroundColor: Colors.primary, borderRadius: Radius.md, paddingVertical: 14, alignItems: 'center', ...Shadow.sm, marginTop: Spacing.md },
  btnDisabled: { opacity: 0.6 },
  submitBtnText:{ color: '#fff', fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold },
});
