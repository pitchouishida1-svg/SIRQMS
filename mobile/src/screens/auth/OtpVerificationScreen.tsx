import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

export default function OtpVerificationScreen({ route, navigation }: any) {
  const { t } = useTranslation();
  const { userId, maskedEmail, language } = route.params;
  const setAuth = useAuthStore((s) => s.setAuth);

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);

  const refs = useRef<(TextInput | null)[]>([]);

  // Countdown for resend
  useEffect(() => {
    if (countdown <= 0) { setCanResend(true); return; }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleChange = (val: string, idx: number) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[idx] = val;
    setOtp(next);
    if (val && idx < 5) refs.current[idx + 1]?.focus();
    if (!val && idx > 0) refs.current[idx - 1]?.focus();
  };

  const handleVerify = async () => {
    const code = otp.join('');
    if (code.length < 6) {
      Alert.alert(t('error'), 'Please enter the full 6-digit code.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', { user_id: userId, otp: code });
      if (res.data.success) {
        const d = res.data.data;

        if (d.status === 'activated' && d.token) {
          // ── STUDENT FLOW: email verified, account active, log in directly ──
          await setAuth(d.token, d.user);
          try {
            const meRes = await api.get('/auth/me', { headers: { Authorization: 'Bearer ' + d.token } });
            if (meRes.data.success && meRes.data.data?.user) {
              await setAuth(d.token, meRes.data.data.user);
            }
          } catch (_) {}

        } else if (d.status === 'set_password' && d.setup_token) {
          // ── STAFF/ADMIN FLOW: go to SetPassword screen ──
          navigation.replace('SetPassword', {
            userId,
            setupToken: d.setup_token,
          });
        }
      } else {
        Alert.alert(t('error'), res.data.message || 'Invalid OTP');
        setOtp(['', '', '', '', '', '']);
        refs.current[0]?.focus();
      }
    } catch (e: any) {
      Alert.alert(t('error'), e.response?.data?.message || 'Verification failed.');
      setOtp(['', '', '', '', '', '']);
      refs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };


  const handleResend = async () => {
    setResending(true);
    try {
      const res = await api.post('/auth/send-otp', { user_id: userId });
      if (res.data.success) {
        Alert.alert('✅', 'A new code has been sent to your email.');
        setCountdown(60);
        setCanResend(false);
        setOtp(['', '', '', '', '', '']);
        refs.current[0]?.focus();
      } else {
        Alert.alert(t('error'), res.data.message || 'Could not resend OTP.');
      }
    } catch (e: any) {
      Alert.alert(t('error'), e.response?.data?.message || 'Could not resend OTP.');
    } finally {
      setResending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>← {t('back') || 'Back'}</Text>
          </TouchableOpacity>
          <Text style={styles.appName}>IUG SIRQMS</Text>
          <Text style={styles.subtitle}>{t('activation_code') || 'Account Activation'}</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🔐 Activation Code</Text>
          <Text style={styles.cardSubtitle}>
            We've sent a 6-digit code to{'\n'}
            <Text style={styles.emailHighlight}>{maskedEmail}</Text>
          </Text>

          {/* OTP Boxes */}
          <View style={styles.otpRow}>
            {otp.map((digit, idx) => (
              <TextInput
                key={idx}
                ref={(r) => { refs.current[idx] = r; }}
                style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
                value={digit}
                onChangeText={(v) => handleChange(v, idx)}
                keyboardType="number-pad"
                maxLength={1}
                textAlign="center"
                selectTextOnFocus
              />
            ))}
          </View>

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleVerify}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>Verify Code</Text>}
          </TouchableOpacity>

          {/* Resend */}
          <View style={styles.resendRow}>
            {canResend ? (
              <TouchableOpacity onPress={handleResend} disabled={resending}>
                {resending
                  ? <ActivityIndicator size="small" color={Colors.primary} />
                  : <Text style={styles.resendLink}>Resend Code</Text>}
              </TouchableOpacity>
            ) : (
              <Text style={styles.resendTimer}>
                Resend in <Text style={styles.resendTimerBold}>{countdown}s</Text>
              </Text>
            )}
          </View>
        </View>

        <Text style={styles.footer}>© 2026 IUG – Douala, Cameroon</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:          { flex: 1, backgroundColor: Colors.brandBlue },
  scroll:        { flexGrow: 1, alignItems: 'center', paddingVertical: Spacing.xxxl, paddingHorizontal: Spacing.base },
  header:        { alignItems: 'center', marginBottom: Spacing.xxl, marginTop: Spacing.xl, width: '100%', maxWidth: 420, position: 'relative' },
  backBtn:       { position: 'absolute', left: 0, top: 0, padding: Spacing.sm },
  backText:      { color: 'rgba(255,255,255,0.8)', fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
  appName:       { fontSize: Typography.sizes.xxl, fontWeight: Typography.weights.bold, color: '#fff', marginBottom: Spacing.xs, marginTop: Spacing.md },
  subtitle:      { fontSize: Typography.sizes.md, color: 'rgba(255,255,255,0.8)' },
  card:          { width: '100%', maxWidth: 420, backgroundColor: Colors.brandLight, borderRadius: Radius.xl, padding: Spacing.xl, ...Shadow.lg },
  cardTitle:     { fontSize: Typography.sizes.xl, fontWeight: 'bold', color: Colors.text, marginBottom: 8 },
  cardSubtitle:  { fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.xl, lineHeight: 22 },
  emailHighlight:{ color: Colors.primary, fontWeight: Typography.weights.bold },
  otpRow:        { flexDirection: 'row', justifyContent: 'center', marginBottom: Spacing.xl },
  otpBox:        { width: 48, height: 56, marginHorizontal: 4, backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 2, borderColor: Colors.border, fontSize: 24, fontWeight: Typography.weights.bold, color: Colors.text, textAlign: 'center' },
  otpBoxFilled:  { borderColor: Colors.primary, backgroundColor: '#eef1ff' },
  btn:           { backgroundColor: Colors.primary, borderRadius: Radius.md, paddingVertical: 14, alignItems: 'center', ...Shadow.sm },
  btnDisabled:   { opacity: 0.6 },
  btnText:       { color: '#fff', fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold },
  resendRow:     { alignItems: 'center', marginTop: Spacing.lg },
  resendLink:    { color: Colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
  resendTimer:   { color: Colors.textSecondary, fontSize: Typography.sizes.sm },
  resendTimerBold:{ fontWeight: Typography.weights.bold, color: Colors.text },
  footer:        { color: 'rgba(255,255,255,0.5)', fontSize: Typography.sizes.xs, marginTop: Spacing.xl },
});
