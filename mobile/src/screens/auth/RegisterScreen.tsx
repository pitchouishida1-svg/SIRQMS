import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

const FALLBACK_SCHOOLS = [
  { id: 1, code: 'ESG' },
  { id: 2, code: 'ISTA' },
  { id: 3, code: 'ISA' },
  { id: 4, code: 'ISBB' },
];
const defaultLevelOptions = () => ['1','HND','Licence','Master'];
const getLevelOptionsForSchool = (schoolId: number | null, schools: any[]) => {
  if (!schoolId) return defaultLevelOptions();
  const s = (schools || []).find((x:any) => x.id === schoolId) || FALLBACK_SCHOOLS.find((x) => x.id === schoolId);
  if (!s) return defaultLevelOptions();
  if ((s.code || '').toUpperCase() === 'ISA') return ['Preparatory','1','HND','Licence','Master'];
  return defaultLevelOptions();
};
const getLevelLabel = (level: string, section: string) => {
  if (level === 'HND') return section === 'French' ? 'BTS' : 'HND';
  if (level === 'Preparatory') return section === 'French' ? 'Préparatoire' : 'Preparatory';
  return level;
};

export default function RegisterScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [studentId, setStudentId] = useState('');
  const [section, setSection] = useState('English'); // default English or French
  const [level, setLevel] = useState<string | null>('1'); // default level

  // Schools and programs from backend
  const [schools, setSchools] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [selectedSchool, setSelectedSchool] = useState<number | null>(null);
  const [selectedProgram, setSelectedProgram] = useState<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);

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
    fetchSchools();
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
          setPrograms(res.data.data.programs || res.data.data || []);
        }
      } catch (e) {
        console.error('Failed to load programs', e);
      }
    };
    fetchPrograms();
    // set sensible default academic level based on school code
    try {
      const s = (schools || []).find((x:any) => x.id === selectedSchool);
      if (s && s.code === 'ISA') {
        setLevel('Preparatory');
      } else {
        setLevel('1');
      }
    } catch (e) {}
  }, [selectedSchool]);

  const handleRegister = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !username.trim() || !password) {
      Alert.alert(t('error'), t('err_required'));
      return;
    }

    setLoading(true);
    try {
      const payload = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        username: username.trim(),
        password,
        student_id: studentId.trim() || undefined,
        school_id: selectedSchool || undefined,
        program_id: selectedProgram || undefined,
        section,
        level,
      };

      const res = await api.post('/auth/register', payload);
      if (res.data.success) {
        await setAuth(res.data.data.token, res.data.data.user);
      } else {
        Alert.alert(t('error'), res.data.message || 'Registration failed');
      }
    } catch (e: any) {
      Alert.alert(t('error'), e.response?.data?.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>← {t('back') || 'Back to Login'}</Text>
          </TouchableOpacity>
          <Text style={styles.appName}>IUG SIRQMS</Text>
          <Text style={styles.subtitle}>{t('register_subtitle') || 'Create Student Account'}</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>{t('first_name') || 'First Name'} *</Text>
              <TextInput
                style={styles.input}
                value={firstName}
                onChangeText={setFirstName}
                placeholder="John"
                placeholderTextColor={Colors.textLight}
              />
            </View>
            <View style={[styles.inputGroup, { flex: 1, marginLeft: Spacing.sm }]}>
              <Text style={styles.label}>{t('last_name') || 'Last Name'} *</Text>
              <TextInput
                style={styles.input}
                value={lastName}
                onChangeText={setLastName}
                placeholder="Doe"
                placeholderTextColor={Colors.textLight}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('email_address') || 'Email Address'} *</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="john.doe@iug.cm"
              autoCapitalize="none"
              keyboardType="email-address"
              placeholderTextColor={Colors.textLight}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('username') || 'Username'} *</Text>
            <TextInput
              style={styles.input}
              value={username}
              onChangeText={setUsername}
              placeholder="johndoe"
              autoCapitalize="none"
              placeholderTextColor={Colors.textLight}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('password') || 'Password'} *</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry
              placeholderTextColor={Colors.textLight}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('registration_id') || 'Student Registration ID (Matricule)'}</Text>
            <TextInput
              style={styles.input}
              value={studentId}
              onChangeText={setStudentId}
              placeholder="e.g., IUG26S0012"
              autoCapitalize="characters"
              placeholderTextColor={Colors.textLight}
            />
          </View>

          {/* School Selection */}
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

          {/* Program Selection */}
          {selectedSchool !== null && programs.length > 0 && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('program') || 'Academic Program'}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                {programs.map((prog) => (
                  <TouchableOpacity
                    key={prog.id}
                    style={[styles.chip, selectedProgram === prog.id && styles.chipActive]}
                    onPress={() => setSelectedProgram(prog.id)}
                  >
                    <Text style={[styles.chipText, selectedProgram === prog.id && styles.chipTextActive]}>
                      {prog.code || (i18n.language.startsWith('fr') ? prog.name_fr : prog.name_en)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Section & Level Selection */}
          <View style={styles.row}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>{t('section') || 'Section'}</Text>
              <View style={styles.toggleRow}>
                {['English', 'French'].map((sec) => (
                  <TouchableOpacity
                    key={sec}
                    style={[styles.toggleBtn, section === sec && styles.toggleBtnActive]}
                    onPress={() => setSection(sec)}
                  >
                    <Text style={[styles.toggleText, section === sec && styles.toggleTextActive]}>{sec === 'French' ? (i18n.language.startsWith('fr') ? 'Français' : 'French') : 'English'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={[styles.inputGroup, { flex: 1, marginLeft: Spacing.sm }]}>
              <Text style={styles.label}>{t('level') || 'Academic Level'}</Text>
              <View style={styles.toggleRow}>
                {getLevelOptionsForSchool(selectedSchool, schools).map((lev) => (
                  <TouchableOpacity
                    key={lev}
                    style={[styles.toggleBtn, level === lev && styles.toggleBtnActive, { paddingHorizontal: 6 }]}
                    onPress={() => setLevel(lev)}
                  >
                    <Text style={[styles.toggleText, level === lev && styles.toggleTextActive]}>{getLevelLabel(lev, section)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{t('register') || 'Register Account'}</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:      { flex: 1, backgroundColor: Colors.primary },
  scroll:    { flexGrow: 1, alignItems: 'center', paddingVertical: Spacing.xl, paddingHorizontal: Spacing.base },
  header:    { alignItems: 'center', marginBottom: Spacing.lg, width: '100%' },
  backBtn:   { alignSelf: 'flex-start', marginBottom: Spacing.md },
  backText:  { color: Colors.accent, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  appName:   { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, color: '#fff', letterSpacing: 1 },
  subtitle:  { fontSize: Typography.sizes.base, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  card:      { width: '100%', maxWidth: 460, backgroundColor: Colors.card, borderRadius: Radius.xl,
               padding: Spacing.lg, ...Shadow.lg },
  row:       { flexDirection: 'row' },
  inputGroup:{ marginBottom: Spacing.md },
  label:     { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold,
               color: Colors.text, marginBottom: 6 },
  input:     { backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1,
               borderColor: Colors.border, paddingHorizontal: Spacing.md, paddingVertical: 10,
               fontSize: Typography.sizes.base, color: Colors.text },
  chipScroll:{ marginVertical: 4 },
  chipRow:   { alignItems: 'center', paddingVertical: 4 },
  schoolSelector:{ marginTop: 4 },
  helperText:{ fontSize: Typography.sizes.xs, color: Colors.textLight, marginTop: 6 },
  chip:      { paddingHorizontal: 14, paddingVertical: 10, borderRadius: Radius.full,
               backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, marginRight: 10 },
  chipActive:{ backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText:  { fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.medium },
  chipTextActive:{ color: '#fff', fontWeight: Typography.weights.semibold },
  toggleRow: { flexDirection: 'row', backgroundColor: Colors.inputBg, borderRadius: Radius.md, padding: 3, borderWidth: 1, borderColor: Colors.border },
  toggleBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radius.sm },
  toggleBtnActive:{ backgroundColor: '#fff', ...Shadow.sm },
  toggleText:{ fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.medium },
  toggleTextActive:{ color: Colors.primary, fontWeight: Typography.weights.bold },
  btn:       { backgroundColor: Colors.primary, borderRadius: Radius.md, paddingVertical: 14,
               alignItems: 'center', marginTop: Spacing.md, ...Shadow.sm },
  btnDisabled:{ opacity: 0.6 },
  btnText:   { color: '#fff', fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold },
});
