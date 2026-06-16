import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { confirmLogout, logoutCurrentUser } from '../../services/auth';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

export default function ProfileScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [updating, setUpdating] = useState(false);

  const handleUpdateProfile = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      Alert.alert('Error', 'Please fill in all profile fields');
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
        const token = useAuthStore.getState().token;
        if (token) {
          await setAuth(token, res.data.data.user || {
            ...user,
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            email: email.trim()
          });
        }
        Alert.alert('Success', 'Profile updated successfully');
      } else {
        Alert.alert('Error', res.data.message || 'Update failed');
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Network error');
    } finally {
      setUpdating(false);
    }
  };

  const changeLanguage = (lang: string) => {
    i18n.changeLanguage(lang);
  };

  const handleLogout = async () => {
    await logoutCurrentUser();
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>{t('profile') || 'Profile Settings'}</Text>
        </View>

        {/* User Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>
              {(firstName.slice(0, 1) + lastName.slice(0, 1)).toUpperCase()}
            </Text>
          </View>
          <Text style={styles.userName}>{firstName} {lastName}</Text>
          <Text style={styles.userRole}>
            {user?.role === 'student' ? 'IUG Student' : user?.role?.toUpperCase()}
          </Text>
        </View>

        {/* Language Selector */}
        <View style={styles.card}>
          <Text style={styles.sectionHeading}>Language Preference</Text>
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
          <Text style={styles.sectionHeading}>Personal Information</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>First Name</Text>
            <TextInput
              style={styles.input}
              value={firstName}
              onChangeText={setFirstName}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Last Name</Text>
            <TextInput
              style={styles.input}
              value={lastName}
              onChangeText={setLastName}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Address</Text>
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
              <Text style={styles.readOnlyLabel}>Registration ID (Matricule)</Text>
              <Text style={styles.readOnlyValue}>{user.student_id}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.saveBtn, updating && styles.btnDisabled]}
            onPress={handleUpdateProfile}
            disabled={updating}
          >
            {updating ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save Profile Changes</Text>}
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={() => confirmLogout(handleLogout)}>
          <Text style={styles.logoutBtnText}>Logout Account</Text>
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
  avatarCircle:{ width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md, ...Shadow.sm },
  avatarText:  { fontSize: 24, fontWeight: Typography.weights.black, color: '#fff' },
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
