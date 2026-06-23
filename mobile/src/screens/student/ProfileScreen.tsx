import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Image
} from 'react-native';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';
import api, { BASE_URL } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { confirmLogout, logoutCurrentUser } from '../../services/auth';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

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

    setUpdating(true);
    try {
      const res = await api.put('/profile', {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim()
      });

      if (res.data.success) {
        // Update user in store (retain token)
        await useAuthStore.getState().updateUser({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim()
        });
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
});
