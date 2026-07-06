import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Image
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

export default function ForgotPasswordScreen({ navigation }: any) {
  const { t } = useTranslation();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [login, setLogin] = useState('');
  const [userId, setUserId] = useState<number | null>(null);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const otpRefs = useRef<(TextInput | null)[]>([]);

  const handleSendOtp = async () => {
    if (!login.trim()) {
      Alert.alert(t('error') || 'Error', t('username_placeholder') || 'Please enter your username or email.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { login: login.trim() });
      if (res.data.success) {
        setUserId(res.data.data.user_id);
        setMaskedEmail(res.data.data.email);
        setStep(2);
      } else {
        Alert.alert(t('error') || 'Error', res.data.message || 'Failed to send recovery email.');
      }
    } catch (e: any) {
      Alert.alert(t('error') || 'Error', e.response?.data?.message || 'Failed to request password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (val: string, idx: number) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[idx] = val;
    setOtp(next);
    if (val && idx < 5) otpRefs.current[idx + 1]?.focus();
    if (!val && idx > 0) otpRefs.current[idx - 1]?.focus();
  };

  const handleResetPassword = async () => {
    const code = otp.join('');
    if (code.length < 6) {
      Alert.alert(t('error') || 'Error', t('invalid_otp_err') || 'Please enter a valid 6-digit OTP code.');
      return;
    }
    if (!password.trim()) {
      Alert.alert(t('error') || 'Error', t('password_length_err') || 'Password must be at least 6 characters.');
      return;
    }
    if (password.length < 6) {
      Alert.alert(t('error') || 'Error', t('password_length_err') || 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert(t('error') || 'Error', t('passwords_mismatch') || 'Passwords do not match. Please verify.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', {
        user_id: userId,
        otp: code,
        password: password.trim()
      });

      if (res.data.success) {
        // Show success screen then auto-redirect to Login
        setStep(3);
        setTimeout(() => {
          navigation.navigate('Login');
        }, 3000);
      } else {
        Alert.alert(t('error') || 'Error', res.data.message || 'Failed to reset password.');
      }
    } catch (e: any) {
      Alert.alert(t('error') || 'Error', e.response?.data?.message || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Top Logo */}
        <View style={styles.logoTopWrapper}>
          <View style={styles.logoTopInner}>
            <Image
              source={{ uri: 'https://univ-iug.sfe-learning.com/assets/images/logo_IUG_1181x1181.png' }}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.appName}>{t('app_name') || 'SIRQMS'}</Text>
          <Text style={styles.subtitle}>Institut Universitaire du Golfe de Guinée</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('forgot_password_title') || 'Reset Password'}</Text>

          {step === 1 ? (
            // STEP 1: Enter Username/Email
            <View>
              <Text style={styles.cardSubtitle}>
                {t('forgot_password_desc') || 'Enter your email or username. We will send you a 6-digit OTP code to verify your identity.'}
              </Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t('username_placeholder') || 'username or email'}</Text>
                <TextInput
                  style={styles.input}
                  value={login}
                  onChangeText={setLogin}
                  placeholder="username or email"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholderTextColor={Colors.textLight}
                />
              </View>

              <TouchableOpacity
                style={[styles.btn, loading && styles.btnDisabled]}
                onPress={handleSendOtp}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{t('send_otp_btn') || 'Send OTP Code'}</Text>}
              </TouchableOpacity>
            </View>
          ) : step === 2 ? (
            // STEP 2: Verify OTP and Set Password
            <View>
              <Text style={styles.cardSubtitle}>
                Code sent to: <Text style={{ fontWeight: 'bold', color: Colors.primary }}>{maskedEmail}</Text>
              </Text>

              {/* OTP Grid */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t('otp_code_label') || '6-digit OTP Code'}</Text>
                <View style={styles.otpContainer}>
                  {otp.map((val, idx) => (
                    <TextInput
                      key={idx}
                      ref={(el) => (otpRefs.current[idx] = el)}
                      style={styles.otpInput}
                      value={val}
                      onChangeText={(v) => handleOtpChange(v, idx)}
                      keyboardType="number-pad"
                      maxLength={1}
                      selectTextOnFocus
                      placeholderTextColor={Colors.textLight}
                    />
                  ))}
                </View>
              </View>

              {/* New Password */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t('new_password_label') || 'New Password'}</Text>
                <View style={styles.passwordRow}>
                  <TextInput
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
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
              </View>

              {/* Confirm Password */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{t('confirm_password_label') || 'Confirm New Password'}</Text>
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="••••••••"
                  secureTextEntry={!showPass}
                  placeholderTextColor={Colors.textLight}
                />
              </View>

              <TouchableOpacity
                style={[styles.btn, loading && styles.btnDisabled]}
                onPress={handleResetPassword}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{t('reset_password_btn') || 'Reset Password'}</Text>}
              </TouchableOpacity>
            </View>
          ) : (
            // STEP 3: Success screen
            <View style={styles.successContainer}>
              <View style={styles.successIconCircle}>
                <Text style={styles.successIcon}>✓</Text>
              </View>
              <Text style={styles.successTitle}>
                {t('reset_success_title') || 'Password Changed!'}
              </Text>
              <Text style={styles.successMsg}>
                {t('reset_success_msg') || 'Your password has been reset successfully. You can now log in with your new password.'}
              </Text>
              <Text style={styles.successRedirect}>
                {t('redirecting_login') || 'Redirecting to login...'}
              </Text>
              <TouchableOpacity
                style={styles.successBtn}
                onPress={() => navigation.navigate('Login')}
              >
                <Text style={styles.successBtnText}>
                  {t('go_to_login') || 'Go to Login →'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Back to Login — hide on success screen */}
          {step !== 3 && (
            <TouchableOpacity style={styles.linkRow} onPress={() => navigation.navigate('Login')}>
              <Text style={styles.linkText}>{t('back_to_login') || 'Back to Login'}</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.footer}>© 2026 IUG – Douala, Cameroon</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:      { flex: 1, backgroundColor: Colors.brandBlue },
  scroll:    { flexGrow: 1, alignItems: 'center', paddingVertical: Spacing.xxxl, paddingHorizontal: Spacing.base },
  logoTopWrapper: { width: '100%', alignItems: 'center', marginTop: Spacing.xl, marginBottom: Spacing.lg },
  logoTopInner: { alignItems: 'center', justifyContent: 'center', width: 140, height: 140, borderRadius: 32, backgroundColor: '#fff', padding: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.15, shadowRadius: 16, elevation: 6 },
  logoImage: { width: '100%', height: '100%', borderRadius: 20 },
  header:    { alignItems: 'center', marginBottom: Spacing.xl, paddingHorizontal: Spacing.sm },
  appName:   { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, color: '#fff', letterSpacing: 1.4 },
  subtitle:  { fontSize: Typography.sizes.sm, color: 'rgba(255,255,255,0.92)', marginTop: 8, textAlign: 'center' },
  card:      { width: '100%', maxWidth: 420, backgroundColor: Colors.brandLight, borderRadius: Radius.xl, padding: Spacing.xl, ...Shadow.lg },
  cardTitle: { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: 4 },
  cardSubtitle:{ fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.lg },
  inputGroup:{ marginBottom: Spacing.md },
  label:     { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold, color: Colors.text, marginBottom: 6 },
  input:     { backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md, paddingVertical: 12, fontSize: Typography.sizes.base, color: Colors.text, marginBottom: 0 },
  passwordRow:{ flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyeBtn:    { padding: 12, backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  eyeText:   { fontSize: 18 },
  btn:       { backgroundColor: Colors.brandGreen, borderRadius: Radius.md, paddingVertical: 14, alignItems: 'center', marginTop: Spacing.md, ...Shadow.sm },
  btnDisabled:{ opacity: 0.6 },
  btnText:   { color: '#fff', fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold },
  linkRow:   { alignItems: 'center', marginTop: Spacing.lg },
  linkText:  { color: Colors.brandBlue, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
  footer:    { color: 'rgba(255,255,255,0.5)', fontSize: Typography.sizes.xs, marginTop: Spacing.xl },
  otpContainer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  otpInput:  { width: 44, height: 48, backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, textAlign: 'center', fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.text },
  // ── Step 3: Success
  successContainer: { alignItems: 'center', paddingVertical: Spacing.md },
  successIconCircle:{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#22c55e', alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.lg, shadowColor: '#22c55e', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 8 },
  successIcon:      { fontSize: 42, color: '#fff', fontWeight: '900', lineHeight: 48 },
  successTitle:     { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, color: Colors.text, textAlign: 'center', marginBottom: Spacing.sm },
  successMsg:       { fontSize: Typography.sizes.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: Spacing.md },
  successRedirect:  { fontSize: Typography.sizes.xs, color: Colors.textLight, textAlign: 'center', fontStyle: 'italic', marginBottom: Spacing.lg },
  successBtn:       { backgroundColor: Colors.brandBlue, borderRadius: Radius.md, paddingVertical: 14, paddingHorizontal: Spacing.xl, alignItems: 'center', ...Shadow.sm },
  successBtnText:   { color: '#fff', fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
});

