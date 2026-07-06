import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api, { BASE_URL } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

export default function LoginScreen({ navigation }: any) {
  const { t } = useTranslation();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const handleLogin = async () => {
    if (!login.trim()) {
      Alert.alert(t('error'), 'Please enter your username or email.'); return;
    }
    setLoading(true);
    try {
      // Send login without password first — backend may return otp_required
      const res = await api.post('/auth/login', {
        login,
        password: password || undefined,
      });

      if (res.data.success && res.data.data?.status === 'otp_required') {
        // First-time user: redirect to OTP verification
        navigation.navigate('OtpVerification', {
          userId: res.data.data.user_id,
          maskedEmail: res.data.data.email,
          language: res.data.data.language,
        });
        return;
      }

      if (res.data.success) {
        await setAuth(res.data.data.token, res.data.data.user);
        try {
          const meRes = await api.get('/auth/me', { headers: { Authorization: 'Bearer ' + res.data.data.token } });
          if (meRes.data.success && meRes.data.data?.user) {
            await setAuth(res.data.data.token, meRes.data.data.user);
          }
        } catch (meErr) {
          console.warn('Failed to fetch /auth/me after login', meErr);
        }
      } else {
        Alert.alert(t('error'), res.data.message || t('err_login'));
      }
    } catch (e: any) {
      const message = e.response?.data?.message
        || (e.code === 'ERR_NETWORK' || !e.response
          ? `Cannot reach the backend at ${BASE_URL}. Make sure Apache/XAMPP is running and the API URL is correct.`
          : t('err_network'));
      console.warn('Login request failed:', BASE_URL, e);
      Alert.alert(t('error'), message);
    } finally {
      setLoading(false);
    }
  };


  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Top logo */}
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
          <Text style={styles.appName}>{t('app_name')}</Text>
          <Text style={styles.subtitle}>Institut Universitaire du Golfe de Guinée</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('login')}</Text>
          <Text style={styles.cardSubtitle}>{t('login_subtitle')}</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('username')}</Text>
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

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('password')}</Text>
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

          <TouchableOpacity style={styles.forgotPassBtn} onPress={() => navigation.navigate('ForgotPassword')}>
            <Text style={styles.forgotPassText}>{t('forgot_password_link') || 'Forgot Password?'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>{t('login')}</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.linkRow} onPress={() => navigation.navigate('Register')}>
            <Text style={styles.linkText}>
              {t('no_account')} <Text style={styles.link}>{t('register')}</Text>
            </Text>
          </TouchableOpacity>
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
  schoolRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: Spacing.sm },
  schoolChip:{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.22)' },
  schoolChipText:{ color: '#fff', fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  schoolChipGreen:{ backgroundColor: Colors.brandGreen },
  schoolChipOrange:{ backgroundColor: Colors.brandOrange },
  schoolChipBlue:{ backgroundColor: Colors.brandBlue },
  schoolChipActive:{ borderWidth: 2, borderColor: '#fff' },
  schoolChipTextActive:{ color: '#fff' },
  levelChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.12)', marginHorizontal: 6 },
  levelChipActive: { backgroundColor: '#fff' },
  card:      { width: '100%', maxWidth: 420, backgroundColor: Colors.brandLight, borderRadius: Radius.xl,
               padding: Spacing.xl, ...Shadow.lg },
  cardTitle: { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: 4 },
  cardSubtitle:{ fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.lg },
  inputGroup:{ marginBottom: Spacing.md },
  label:     { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold,
               color: Colors.text, marginBottom: 6 },
  input:     { backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1,
               borderColor: Colors.border, paddingHorizontal: Spacing.md, paddingVertical: 12,
               fontSize: Typography.sizes.base, color: Colors.text, marginBottom: 0 },
  passwordRow:{ flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyeBtn:    { padding: 12, backgroundColor: Colors.inputBg, borderRadius: Radius.md,
               borderWidth: 1, borderColor: Colors.border },
  eyeText:   { fontSize: 18 },
  btn:       { backgroundColor: Colors.brandGreen, borderRadius: Radius.md, paddingVertical: 14,
               alignItems: 'center', marginTop: Spacing.md, ...Shadow.sm },
  btnDisabled:{ opacity: 0.6 },
  btnText:   { color: '#fff', fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold },
  linkRow:   { alignItems: 'center', marginTop: Spacing.lg },
  linkText:  { color: Colors.brandBlue, fontSize: Typography.sizes.sm },
  link:      { color: Colors.brandBlue, fontWeight: Typography.weights.bold },
  footer:    { color: 'rgba(255,255,255,0.5)', fontSize: Typography.sizes.xs, marginTop: Spacing.xl },
  forgotPassBtn: { alignSelf: 'flex-end', marginTop: 4, marginBottom: Spacing.sm },
  forgotPassText: { color: Colors.brandBlue, fontSize: Typography.sizes.xs, fontWeight: Typography.weights.semibold },
});
