import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

export default function SetPasswordScreen({ route, navigation }: any) {
  const { t } = useTranslation();
  const { userId, setupToken } = route.params;
  const setAuth = useAuthStore((s) => s.setAuth);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSetPassword = async () => {
    if (!password || password.length < 6) {
      Alert.alert(t('error'), 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert(t('error'), 'Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/set-password', {
        user_id: userId,
        setup_token: setupToken,
        password,
      });

      if (res.data.success) {
        const { token, user } = res.data.data;
        await setAuth(token, user);

        // Fetch full profile
        try {
          const meRes = await api.get('/auth/me', { headers: { Authorization: 'Bearer ' + token } });
          if (meRes.data.success && meRes.data.data?.user) {
            await setAuth(token, meRes.data.data.user);
          }
        } catch (_) {}
      } else {
        Alert.alert(t('error'), res.data.message || 'Failed to set password.');
      }
    } catch (e: any) {
      Alert.alert(t('error'), e.response?.data?.message || 'Failed to set password.');
    } finally {
      setLoading(false);
    }
  };

  // Password strength indicator
  const strength = password.length === 0 ? 0
    : password.length < 6 ? 1
    : password.length < 10 && !/[A-Z]/.test(password) ? 2
    : password.length >= 10 && /[A-Z]/.test(password) && /[0-9]/.test(password) ? 4
    : 3;

  const strengthColors = ['#eee', '#ef4444', '#f59e0b', '#3b82f6', '#10b981'];
  const strengthLabels = ['', 'Too short', 'Weak', 'Good', 'Strong'];

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Logo */}
        <View style={styles.logoWrapper}>
          <View style={styles.logoInner}>
            <Image
              source={{ uri: 'https://univ-iug.sfe-learning.com/assets/images/logo_IUG_1181x1181.png' }}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🔑 Create Password</Text>
          <Text style={styles.cardSubtitle}>
            Your OTP has been verified. Now create a secure password to activate your account.
          </Text>

          {/* Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>New Password</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                secureTextEntry={!showPass}
                placeholderTextColor={Colors.textLight}
              />
              <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPass(!showPass)}>
                <Text style={styles.eyeText}>{showPass ? '🙈' : '👁️'}</Text>
              </TouchableOpacity>
            </View>

            {/* Strength bar */}
            {password.length > 0 && (
              <View style={styles.strengthContainer}>
                <View style={styles.strengthBarRow}>
                  {[1, 2, 3, 4].map((i) => (
                    <View
                      key={i}
                      style={[
                        styles.strengthSegment,
                        { backgroundColor: i <= strength ? strengthColors[strength] : Colors.border },
                      ]}
                    />
                  ))}
                </View>
                <Text style={[styles.strengthLabel, { color: strengthColors[strength] }]}>
                  {strengthLabels[strength]}
                </Text>
              </View>
            )}
          </View>

          {/* Confirm Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Confirm Password</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={[styles.input, { flex: 1 }, confirmPassword && confirmPassword !== password && { borderColor: '#ef4444' }]}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="••••••••"
                secureTextEntry={!showConfirm}
                placeholderTextColor={Colors.textLight}
              />
              <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowConfirm(!showConfirm)}>
                <Text style={styles.eyeText}>{showConfirm ? '🙈' : '👁️'}</Text>
              </TouchableOpacity>
            </View>
            {confirmPassword.length > 0 && confirmPassword !== password && (
              <Text style={styles.matchError}>Passwords do not match</Text>
            )}
          </View>

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleSetPassword}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>Activate Account</Text>}
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>© 2026 IUG – Douala, Cameroon</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:           { flex: 1, backgroundColor: Colors.brandBlue },
  scroll:         { flexGrow: 1, alignItems: 'center', paddingVertical: Spacing.xxxl, paddingHorizontal: Spacing.base },
  logoWrapper:    { alignItems: 'center', marginTop: Spacing.xl, marginBottom: Spacing.lg },
  logoInner:      { width: 120, height: 120, borderRadius: 28, backgroundColor: '#fff', padding: 10, ...Shadow.lg, justifyContent: 'center', alignItems: 'center' },
  logoImage:      { width: '100%', height: '100%', borderRadius: 18 },
  card:           { width: '100%', maxWidth: 420, backgroundColor: Colors.brandLight, borderRadius: Radius.xl, padding: Spacing.xl, ...Shadow.lg },
  cardTitle:      { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: 8 },
  cardSubtitle:   { fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.xl, lineHeight: 22 },
  inputGroup:     { marginBottom: Spacing.md },
  label:          { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold, color: Colors.text, marginBottom: 6 },
  input:          { backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md, paddingVertical: 12, fontSize: Typography.sizes.base, color: Colors.text },
  passwordRow:    { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyeBtn:         { padding: 12, backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  eyeText:        { fontSize: 18 },
  strengthContainer:{ marginTop: 8 },
  strengthBarRow: { flexDirection: 'row', gap: 4 },
  strengthSegment:{ flex: 1, height: 4, borderRadius: 2 },
  strengthLabel:  { fontSize: 11, marginTop: 4, fontWeight: Typography.weights.semibold },
  matchError:     { color: '#ef4444', fontSize: Typography.sizes.xs, marginTop: 4 },
  btn:            { backgroundColor: Colors.brandGreen, borderRadius: Radius.md, paddingVertical: 14, alignItems: 'center', marginTop: Spacing.md, ...Shadow.sm },
  btnDisabled:    { opacity: 0.6 },
  btnText:        { color: '#fff', fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold },
  footer:         { color: 'rgba(255,255,255,0.5)', fontSize: Typography.sizes.xs, marginTop: Spacing.xl },
});
