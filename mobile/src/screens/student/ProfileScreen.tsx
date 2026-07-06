import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Image,
  Modal, FlatList
} from 'react-native';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';
import api, { BASE_URL } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { confirmLogout, logoutCurrentUser } from '../../services/auth';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

const FALLBACK_SCHOOLS = [
  { id: 1, code: 'ESG' },
  { id: 2, code: 'ISTA' },
  { id: 3, code: 'ISA' },
  { id: 4, code: 'ISBB' },
];

export default function ProfileScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const setAuth = useAuthStore((s) => s.setAuth);

  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [updating, setUpdating] = useState(false);
  const [uploadingPic, setUploadingPic] = useState(false);

  // Schools and programs for students
  const [schools, setSchools] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [selectedSchool, setSelectedSchool] = useState<number | null>(user?.school_id || null);
  const [selectedProgram, setSelectedProgram] = useState<number | null>(user?.program_id || null);
  const [programDropdownOpen, setProgramDropdownOpen] = useState(false);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);
  const [initialProgramLoaded, setInitialProgramLoaded] = useState(false);

  useEffect(() => {
    const fetchSchools = async () => {
      setLoadingDropdowns(true);
      try {
        const res = await api.get('/schools');
        if (res.data.success) {
          setSchools(res.data.data.schools || res.data.data || []);
        }
      } catch (e) {
        console.error('Failed to load schools', e);
      } finally {
        setLoadingDropdowns(false);
      }
    };

    const loadProfile = async () => {
      try {
        const res = await api.get('/profile');
        if (res.data.success && res.data.data?.profile) {
          const prof = res.data.data.profile;
          setFirstName(prof.first_name || '');
          setLastName(prof.last_name || '');
          setEmail(prof.email || '');
          if (prof.school_id) setSelectedSchool(Number(prof.school_id));
          if (prof.program_id) {
            setSelectedProgram(Number(prof.program_id));
            setInitialProgramLoaded(true);
          }
          
          // Also patch the auth store
          await useAuthStore.getState().updateUser({
            school_id: prof.school_id ? Number(prof.school_id) : null,
            program_id: prof.program_id ? Number(prof.program_id) : undefined,
            student_id: prof.student_id,
            level: prof.level,
            section: prof.section,
          });
        }
      } catch (e) {
        console.error('Failed to load profile details', e);
      }
    };

    fetchSchools();
    loadProfile();
  }, []);

  useEffect(() => {
    if (!selectedSchool) {
      setPrograms([]);
      setSelectedProgram(null);
      return;
    }
    const fetchPrograms = async () => {
      try {
        const res = await api.get(`/schools/${selectedSchool}/programs`);
        if (res.data.success) {
          const prgs = res.data.data.programs || res.data.data || [];
          setPrograms(prgs);
          
          if (initialProgramLoaded) {
            const hasProg = prgs.some((p: any) => p.id === selectedProgram);
            if (!hasProg) {
              setSelectedProgram(null);
            }
          } else {
            setInitialProgramLoaded(true);
          }
        }
      } catch (e) {
        console.error('Failed to load programs', e);
      }
    };
    fetchPrograms();
  }, [selectedSchool]);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const rootUrl = BASE_URL.replace('/api', '');
  const profilePicUri = user?.profile_picture_url 
    ? `${rootUrl}/${user.profile_picture_url}?token=${token}` 
    : null;

  const handleUpdateProfile = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      Alert.alert(t('error') || 'Error', i18n.language.startsWith('fr') ? 'Veuillez remplir tous les champs du profil' : 'Please fill in all profile fields');
      return;
    }

    if (user?.role === 'student' && selectedSchool && !selectedProgram) {
      Alert.alert(
        t('error') || 'Error',
        i18n.language.startsWith('fr')
          ? 'Veuillez choisir votre programme académique pour l\'école sélectionnée.'
          : 'Please choose your academic program for the selected school.'
      );
      return;
    }

    setUpdating(true);
    try {
      const payload: any = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim()
      };

      if (user?.role === 'student') {
        payload.school_id = selectedSchool;
        payload.program_id = selectedProgram;
      }

      const res = await api.put('/profile', payload);

      if (res.data.success) {
        // Update user in store (retain token)
        const updatedFields: any = {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim()
        };

        if (user?.role === 'student') {
          updatedFields.school_id = selectedSchool;
          updatedFields.program_id = selectedProgram || undefined;
          
          const matchedSchool = schools.find(s => s.id === selectedSchool) || FALLBACK_SCHOOLS.find(s => s.id === selectedSchool);
          updatedFields.school = selectedSchool ? {
            id: selectedSchool,
            code: matchedSchool?.code,
            name_en: matchedSchool?.name_en,
            name_fr: matchedSchool?.name_fr,
            logo_url: matchedSchool?.logo_url,
          } : null;
        }

        await useAuthStore.getState().updateUser(updatedFields);
        Alert.alert(t('success') || 'Success', i18n.language.startsWith('fr') ? 'Profil mis à jour avec succès' : 'Profile updated successfully');
      } else {
        Alert.alert(t('error') || 'Error', res.data.message || (i18n.language.startsWith('fr') ? 'Échec de la mise à jour' : 'Update failed'));
      }
    } catch (e: any) {
      Alert.alert(t('error') || 'Error', e.response?.data?.message || t('err_network') || 'Network error');
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (!currentPassword) {
      Alert.alert(t('error') || 'Error', i18n.language.startsWith('fr') ? 'Veuillez entrer votre mot de passe actuel' : 'Please enter your current password');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert(t('error') || 'Error', t('err_password_short') || 'Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      Alert.alert(t('error') || 'Error', t('err_passwords_match') || "Passwords don't match");
      return;
    }

    setUpdating(true);
    try {
      const res = await api.put('/profile', {
        current_password: currentPassword,
        password: newPassword
      });

      if (res.data.success) {
        Alert.alert(t('success') || 'Success', i18n.language.startsWith('fr') ? 'Mot de passe mis à jour avec succès' : 'Password updated successfully');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
      } else {
        Alert.alert(t('error') || 'Error', res.data.message || (i18n.language.startsWith('fr') ? 'Échec de la mise à jour du mot de passe' : 'Failed to update password'));
      }
    } catch (e: any) {
      Alert.alert(t('error') || 'Error', e.response?.data?.message || t('err_network') || 'Network error');
    } finally {
      setUpdating(false);
    }
  };

  const handlePickAndUploadPicture = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'image/*',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        
        if (asset.size && asset.size > 5 * 1024 * 1024) {
          Alert.alert(t('error') || 'Error', i18n.language.startsWith('fr') ? 'La taille de l\'image doit être inférieure à 5 Mo' : 'Image size must be less than 5MB');
          return;
        }

        setUploadingPic(true);
        const formData = new FormData();
        if (Platform.OS === 'web' && asset.file) {
          formData.append('file', asset.file);
        } else {
          formData.append('file', {
            uri: asset.uri,
            name: asset.name || 'profile.jpg',
            type: asset.mimeType || 'image/jpeg',
          } as any);
        }

        const res = await api.post('/profile/picture', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        if (res.data.success) {
          const newPicUrl = res.data.data.profile_picture_url;
          await useAuthStore.getState().updateUser({ profile_picture_url: newPicUrl });
          Alert.alert(t('success') || 'Success', i18n.language.startsWith('fr') ? 'Photo de profil mise à jour avec succès' : 'Profile picture updated successfully');
        } else {
          Alert.alert(t('error') || 'Error', res.data.message || (i18n.language.startsWith('fr') ? 'Échec de l\'envoi de l\'image' : 'Failed to upload image'));
        }
      }
    } catch (err) {
      console.error('Error picking profile picture:', err);
      Alert.alert(t('error') || 'Error', i18n.language.startsWith('fr') ? 'Échec de la sélection ou de l\'envoi de l\'image' : 'Failed to pick or upload image');
    } finally {
      setUploadingPic(false);
    }
  };

  const changeLanguage = async (lang: string) => {
    i18n.changeLanguage(lang);
    try {
      const res = await api.put('/profile', { language_pref: lang });
      if (res.data.success) {
        await useAuthStore.getState().updateUser({ language_pref: lang });
      }
    } catch (e) {
      console.warn('Failed to update language_pref in profile:', e);
    }
  };

  const handleLogout = async () => {
    await logoutCurrentUser();
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>← {t('back') || 'Back'}</Text>
          </TouchableOpacity>
          <Text style={styles.title}>{t('profile_settings_title') || t('profile') || 'Profile Settings'}</Text>
        </View>

        {/* User Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            {profilePicUri ? (
              <Image 
                source={{ uri: profilePicUri }} 
                style={styles.avatarImage} 
                resizeMode="cover"
              />
            ) : (
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>
                  {((firstName || '').slice(0, 1) + (lastName || '').slice(0, 1)).toUpperCase()}
                </Text>
              </View>
            )}
            <TouchableOpacity 
              style={styles.editAvatarBtn} 
              onPress={handlePickAndUploadPicture}
              disabled={uploadingPic}
            >
              {uploadingPic ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.editAvatarIcon}>📸</Text>
              )}
            </TouchableOpacity>
          </View>
          <Text style={styles.userName}>{firstName} {lastName}</Text>
          <Text style={styles.userRole}>
            {user?.role === 'student' ? `IUG ${t('student_label') || 'Student'}` : user?.role?.toUpperCase()}
          </Text>
        </View>

        {/* Language Selector */}
        <View style={styles.card}>
          <Text style={styles.sectionHeading}>{t('language_preference') || 'Language Preference'}</Text>
          <View style={styles.toggleRow}>
            <TouchableOpacity
              style={[styles.toggleBtn, i18n.language.startsWith('en') && styles.toggleActive]}
              onPress={() => changeLanguage('en')}
            >
              <Text style={[styles.toggleBtnText, i18n.language.startsWith('en') && styles.toggleBtnTextActive]}>
                🇬🇧 English
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, i18n.language.startsWith('fr') && styles.toggleActive]}
              onPress={() => changeLanguage('fr')}
            >
              <Text style={[styles.toggleBtnText, i18n.language.startsWith('fr') && styles.toggleBtnTextActive]}>
                🇫🇷 Français
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Profile Info Details */}
        <View style={styles.card}>
          <Text style={styles.sectionHeading}>{t('personal_information') || 'Personal Information'}</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('first_name') || 'First Name'}</Text>
            <TextInput
              style={styles.input}
              value={firstName}
              onChangeText={setFirstName}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('last_name') || 'Last Name'}</Text>
            <TextInput
              style={styles.input}
              value={lastName}
              onChangeText={setLastName}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('email_address') || 'Email Address'}</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          {user?.student_id && (
            <View style={styles.readOnlyField}>
              <Text style={styles.readOnlyLabel}>{t('registration_id') || 'Registration ID (Matricule)'}</Text>
              <Text style={styles.readOnlyValue}>{user.student_id}</Text>
            </View>
          )}

          {user?.role === 'student' && (
            <View style={{ borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: Spacing.md, marginTop: Spacing.sm }}>
              <Text style={[styles.sectionHeading, { marginBottom: Spacing.sm }]}>{t('academic_information') || (i18n.language.startsWith('fr') ? 'Informations Académiques' : 'Academic Information')}</Text>

              {/* School selection */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t('school') || 'School / Institute'}</Text>
                {loadingDropdowns ? (
                  <ActivityIndicator color={Colors.primary} style={{ margin: 10 }} />
                ) : (
                  <View style={styles.schoolSelector}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chipRow}>
                      {(schools.length ? schools : FALLBACK_SCHOOLS).map((school) => (
                        <TouchableOpacity
                          key={school.id}
                          style={[styles.chip, selectedSchool === school.id && styles.chipActive]}
                          onPress={() => setSelectedSchool(school.id)}
                        >
                          <Text style={[styles.chipText, selectedSchool === school.id && styles.chipTextActive]}>
                            {school.code || school.name_en}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                    <Text style={styles.helperText}>
                      {selectedSchool 
                        ? `${i18n.language.startsWith('fr') ? 'Sélectionné' : 'Selected'}: ${(schools.find((s) => s.id === selectedSchool) || FALLBACK_SCHOOLS.find((s) => s.id === selectedSchool))?.code}` 
                        : (i18n.language.startsWith('fr') ? 'Veuillez choisir votre école.' : 'Please choose your school before selecting program.')}
                    </Text>
                  </View>
                )}
              </View>

              {/* Program selection */}
              {selectedSchool !== null && programs.length > 0 && (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>{t('program') || 'Academic Program'}</Text>
                  <TouchableOpacity
                    style={styles.dropdownButton}
                    activeOpacity={0.7}
                    onPress={() => setProgramDropdownOpen(true)}
                  >
                    <Text style={[styles.dropdownButtonText, !selectedProgram && { color: Colors.textLight }]}>
                      {selectedProgram
                        ? (programs.find((p) => p.id === selectedProgram)?.name_en || programs.find((p) => p.id === selectedProgram)?.code)
                        : (t('select_program') || (i18n.language.startsWith('fr') ? 'Sélectionner un programme' : 'Select Program'))}
                    </Text>
                    <Text style={styles.dropdownIcon}>▼</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          <TouchableOpacity
            style={[styles.saveBtn, updating && styles.btnDisabled]}
            onPress={handleUpdateProfile}
            disabled={updating}
          >
            {updating ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>{t('save_profile_changes') || 'Save Profile Changes'}</Text>}
          </TouchableOpacity>
        </View>

        {/* Change Password Card */}
        <View style={styles.card}>
          <Text style={styles.sectionHeading}>{t('change_password') || 'Change Password'}</Text>
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('current_password') || 'Current Password'}</Text>
            <TextInput
              style={styles.input}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              placeholder={t('enter_current_password') || 'Enter current password'}
              placeholderTextColor={Colors.textLight}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('new_password') || 'New Password'}</Text>
            <TextInput
              style={styles.input}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder={t('enter_new_password') || 'Enter new password (min 6 chars)'}
              placeholderTextColor={Colors.textLight}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('confirm_password') || 'Confirm New Password'}</Text>
            <TextInput
              style={styles.input}
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              secureTextEntry
              placeholder={t('confirm_new_password') || 'Confirm new password'}
              placeholderTextColor={Colors.textLight}
            />
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, updating && styles.btnDisabled]}
            onPress={handleUpdatePassword}
            disabled={updating}
          >
            {updating ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>{t('update_password') || 'Update Password'}</Text>}
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={() => confirmLogout(handleLogout)}>
          <Text style={styles.logoutBtnText}>{t('logout_account') || 'Logout Account'}</Text>
        </TouchableOpacity>

        {/* Program Selection Modal */}
        <Modal
          visible={programDropdownOpen}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setProgramDropdownOpen(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.dropdownModalContainer}>
              <View style={styles.dropdownHeader}>
                <Text style={styles.dropdownTitle}>
                  {t('select_program') || (i18n.language.startsWith('fr') ? 'Sélectionner un programme' : 'Select Program')}
                </Text>
                <TouchableOpacity onPress={() => setProgramDropdownOpen(false)}>
                  <Text style={styles.dropdownClose}>✕</Text>
                </TouchableOpacity>
              </View>
              <FlatList
                data={programs}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[
                      styles.dropdownItem,
                      selectedProgram === item.id && styles.dropdownItemActive,
                    ]}
                    onPress={() => {
                      setSelectedProgram(item.id);
                      setProgramDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selectedProgram === item.id && styles.dropdownItemTextActive,
                      ]}
                    >
                      {i18n.language.startsWith('fr') ? item.name_fr || item.name_en : item.name_en} ({item.level})
                    </Text>
                  </TouchableOpacity>
                )}
              />
            </View>
          </View>
        </Modal>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: Colors.bg },
  scroll:      { paddingBottom: 40, paddingHorizontal: Spacing.base },
  header:      { paddingVertical: Spacing.xl },
  backBtn:     { marginBottom: Spacing.xs },
  backText:    { color: Colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  title:       { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, color: Colors.text },
  profileCard: { backgroundColor: Colors.card, borderRadius: Radius.xl, padding: Spacing.xl, ...Shadow.md, alignItems: 'center', marginBottom: Spacing.lg },
  avatarContainer: { position: 'relative', marginBottom: Spacing.md },
  avatarImage: { width: 80, height: 80, borderRadius: 40, borderWidth: 2, borderColor: Colors.primary, ...Shadow.sm },
  avatarCircle:{ width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', ...Shadow.sm },
  avatarText:  { fontSize: 28, fontWeight: Typography.weights.black, color: '#fff' },
  editAvatarBtn: { position: 'absolute', right: -4, bottom: -4, backgroundColor: Colors.primary, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff', ...Shadow.sm },
  editAvatarIcon: { fontSize: 14, color: '#fff' },
  userName:    { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.text },
  userRole:    { fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginTop: 2 },
  card:        { backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.lg, ...Shadow.sm, marginBottom: Spacing.lg },
  sectionHeading:{ fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: Colors.textSecondary, marginBottom: Spacing.md },
  toggleRow:   { flexDirection: 'row', gap: 8, backgroundColor: Colors.inputBg, padding: 4, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  toggleBtn:   { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: Radius.sm },
  toggleActive:{ backgroundColor: '#fff', ...Shadow.sm },
  toggleBtnText:{ fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.semibold },
  toggleBtnTextActive:{ color: Colors.primary },
  inputGroup:  { marginBottom: Spacing.md },
  label:       { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: Colors.textSecondary, marginBottom: 6 },
  input:       { backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, fontSize: Typography.sizes.sm, color: Colors.text },
  readOnlyField:{ marginBottom: Spacing.md, padding: Spacing.md, backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  readOnlyLabel:{ fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: Colors.textLight, marginBottom: 4 },
  readOnlyValue:{ fontSize: Typography.sizes.sm, color: Colors.textSecondary, fontWeight: Typography.weights.semibold },
  saveBtn:     { backgroundColor: Colors.primary, borderRadius: Radius.md, paddingVertical: 14, alignItems: 'center', ...Shadow.sm, marginTop: Spacing.md },
  btnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
  logoutBtn:   { backgroundColor: '#ffebee', borderRadius: Radius.md, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: '#ffcdd2', marginTop: Spacing.md },
  logoutBtnText:{ color: Colors.danger, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
  chipScroll:{ marginVertical: 4 },
  chipRow:   { alignItems: 'center', paddingVertical: 4 },
  schoolSelector:{ marginTop: 4 },
  helperText:{ fontSize: Typography.sizes.xs, color: Colors.textLight, marginTop: 6 },
  chip:      { paddingHorizontal: 14, paddingVertical: 10, borderRadius: Radius.full,
               backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, marginRight: 10 },
  chipActive:{ backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText:  { fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.medium },
  chipTextActive:{ color: '#fff', fontWeight: Typography.weights.semibold },
  dropdownButton: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.inputBg,
  },
  dropdownButtonText: {
    color: Colors.text,
    fontSize: Typography.sizes.sm,
    flex: 1,
  },
  dropdownIcon: {
    color: Colors.textLight,
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  dropdownModalContainer: {
    backgroundColor: '#fff',
    borderRadius: Radius.md,
    maxHeight: '80%',
    overflow: 'hidden',
    ...Shadow.md,
  },
  dropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  dropdownTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: '600',
    color: Colors.text,
  },
  dropdownClose: {
    fontSize: 20,
    color: Colors.textLight,
    paddingHorizontal: 8,
  },
  dropdownItem: {
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  dropdownItemActive: {
    backgroundColor: Colors.primary + '10',
  },
  dropdownItemText: {
    fontSize: Typography.sizes.sm,
    color: Colors.text,
  },
  dropdownItemTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
});
