import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, ScrollView, Modal, KeyboardAvoidingView, Platform
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useTheme, Typography, Spacing, Radius, Shadow } from '../../theme';
import { Skeleton } from '../../components/Skeleton';
import { EmptyState } from '../../components/EmptyState';

export default function AdminUsersScreen({ navigation }: any) {
  const { t } = useTranslation();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [departments, setDepartments] = useState<any[]>([]);
  const [schools, setSchools] = useState<any[]>([]);

  // Create/Edit User Modal simulation
  const [showAddForm, setShowAddForm] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'staff' | 'admin'>('staff');
  const [selectedSchool, setSelectedSchool] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  
  const [saving, setSaving] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [schoolsLoading, setSchoolsLoading] = useState(true);
  const [schoolsError, setSchoolsError] = useState<string | null>(null);

  // Email-change modal
  const [emailModalUser, setEmailModalUser] = useState<any | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);

  const { colors } = useTheme();
  const styles = getStyles(colors);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search.trim()) params.search = search.trim();
      if (roleFilter) params.role = roleFilter;

      const res = await api.get('/admin/users', { params });
      if (res.data.success) {
        setUsers(res.data.data.users || res.data.data || []);
      }
    } catch (e) {
      console.error('❌ Error loading users:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadDepts = async () => {
    try {
      const res = await api.get('/departments');
      if (res.data.success) {
        setDepartments(res.data.data.departments || res.data.data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadSchools = async () => {
    setSchoolsLoading(true);
    setSchoolsError(null);
    try {
      const res = await api.get('/schools');
      if (res.data.success) {
        const schoolsList = res.data.data.schools || res.data.data || [];
        setSchools(schoolsList);
        if (schoolsList.length === 0) {
          setSchoolsError('No schools found in system. Please contact administrator.');
        }
      } else {
        setSchoolsError('Failed to load schools: ' + res.data.message);
      }
    } catch (e: any) {
      console.error('Schools load error:', e);
      setSchoolsError('Error loading schools: ' + (e.message || 'Network error'));
    } finally {
      setSchoolsLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
    loadDepts();
    loadSchools();
  }, [search, roleFilter]);

  const handleToggleActive = async (user: any) => {
    try {
      const res = await api.put(`/admin/users/${user.id}`, {
        is_active: user.is_active ? 0 : 1
      });
      if (res.data.success) {
        Alert.alert(t('success'), t('user_active_updated'));
        loadUsers();
      }
    } catch (e: any) {
      Alert.alert(t('error'), e.response?.data?.message || t('err_server'));
    }
  };

  const handleDeactivate = async (user: any) => {
    Alert.alert(
      t('deactivate_user'),
      `${t('deactivate_confirm')} ${user.first_name} ${user.last_name}?`,
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('deactivate'),
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await api.delete(`/admin/users/${user.id}`);
              if (res.data.success) {
                Alert.alert(t('success'), t('user_deactivated'));
                loadUsers();
              }
            } catch (e: any) {
              Alert.alert(t('error'), e.response?.data?.message || t('err_server'));
            }
          }
        }
      ]
    );
  };

  const handleCreateUser = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !username.trim() || !password) {
      Alert.alert(t('error'), t('err_required'));
      return;
    }
    if (role === 'staff' && !selectedSchool) {
      Alert.alert(t('error'), t('school_required'));
      return;
    }
    if (schoolsLoading || schoolsError) {
      Alert.alert(t('error'), t('loading_schools'));
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        username: username.trim(),
        password,
        role,
        school_id: selectedSchool ?? null,
      };
      if (role === 'staff' && selectedDept) {
        payload.department_id = selectedDept;
      }
      const res = await api.post('/admin/users', payload);
      if (res.data.success) {
        Alert.alert('✅ ' + t('success'), t('user_created'));
        setShowAddForm(false);
        setFirstName(''); setLastName(''); setEmail(''); setUsername(''); setPassword('');
        setSelectedSchool(null); setSelectedDept(null);
        loadUsers();
      } else {
        Alert.alert(t('error'), res.data.message || t('err_server'));
      }
    } catch (e: any) {
      Alert.alert(t('error'), e.response?.data?.message || t('err_network'));
    } finally {
      setSaving(false);
    }
  };

  const startEditUser = (user: any) => {
    setEditingUser(user);
    setFirstName(user.first_name || '');
    setLastName(user.last_name || '');
    setEmail(user.email || '');
    setUsername(user.username || '');
    setPassword('');
    setRole(user.role || 'staff');
    
    const matchedSchool = schools.find((s) => s.name_en === user.school_name_en || s.name_fr === user.school_name_fr || s.name_en === user.school_name);
    const schoolId = user.school_id ?? (matchedSchool ? matchedSchool.id : null);
    setSelectedSchool(schoolId);
    
    if (user.departments) {
      const firstDeptName = user.departments.split(',')[0].trim();
      const matchedDept = departments.find((d) => d.name_en === firstDeptName || d.name_fr === firstDeptName);
      setSelectedDept(matchedDept ? matchedDept.id : null);
    } else {
      setSelectedDept(null);
    }
    setShowAddForm(true);
  };

  const handleUpdateUser = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !username.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }
    if (role === 'staff' && !selectedSchool) {
      Alert.alert('Error', 'Please choose a school for the staff member');
      return;
    }
    if (schoolsLoading) {
      Alert.alert('Error', 'Schools are still loading.');
      return;
    }
    if (schoolsError) {
      Alert.alert('Error', 'Schools failed to load: ' + schoolsError);
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        username: username.trim(),
        role,
        school_id: selectedSchool ?? null,
      };
      if (role === 'staff') {
        payload.department_id = selectedDept ?? null;
      }
      const res = await api.put(`/admin/users/${editingUser.id}`, payload);
      
      if (res.data.success) {
        Alert.alert('✅ ' + t('success'), t('user_updated'));
        setShowAddForm(false);
        setEditingUser(null);
        setFirstName(''); setLastName(''); setEmail(''); setUsername(''); setPassword('');
        setSelectedSchool(null); setSelectedDept(null);
        loadUsers();
      } else {
        Alert.alert(t('error'), 'API Error: ' + (res.data.message || t('err_server')));
      }
    } catch (e: any) {
      Alert.alert(t('error'), e.response?.data?.message || e.message || t('err_network'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUser = async () => {
    if (editingUser) await handleUpdateUser();
    else await handleCreateUser();
  };

  const openEmailModal = (user: any) => {
    setEmailModalUser(user);
    setNewEmail(user.email || '');
  };

  const handleUpdateEmail = async () => {
    if (!emailModalUser) return;
    const trimmed = newEmail.trim();
    if (!trimmed) {
      Alert.alert(t('error'), t('err_required'));
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      Alert.alert(t('error'), t('invalid_email') || 'Invalid email format');
      return;
    }
    setEmailSaving(true);
    try {
      const res = await api.put(`/admin/users/${emailModalUser.id}/email`, { email: trimmed });
      if (res.data.success) {
        Alert.alert('✅ ' + t('success'), t('email_updated'));
        setEmailModalUser(null);
        setNewEmail('');
        loadUsers();
      } else {
        Alert.alert(t('error'), res.data.message || t('err_server'));
      }
    } catch (e: any) {
      const msg = e.response?.data?.message || e.message || t('err_network');
      Alert.alert(t('error'), msg);
    } finally {
      setEmailSaving(false);
    }
  };

  const renderItem = ({ item }: { item: any }) => {
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.userName}>{item.first_name} {item.last_name}</Text>
            <Text style={styles.userSub}>@{item.username} • {item.email}</Text>
          </View>
          <View style={[styles.roleBadge, item.role === 'admin' && styles.roleBadgeAdmin]}>
            <Text style={[styles.roleBadgeText, item.role === 'admin' && styles.roleBadgeTextAdmin]}>
              {item.role.toUpperCase()}
            </Text>
          </View>
        </View>

        {(item.school_id || item.school_name_en || item.school_name_fr) && (
          <Text style={styles.deptText}>
            🏫 {t('school_label')}: {item.school_name_en || schools.find((s) => s.id === item.school_id)?.name_en || t('school_unassigned')}
          </Text>
        )}
        {item.role === 'staff' && (
          <Text style={styles.deptText}>🏢 {t('department')}: {item.departments || t('unassigned')}</Text>
        )}

        <Text style={[styles.statusText, item.is_active ? styles.statusActive : styles.statusInactive]}>
          {item.is_active ? t('account_active') : t('account_inactive')}
        </Text>

        <View style={styles.cardFooter}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => startEditUser(item)}>
            <Text style={styles.actionBtnText}>{t('edit')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, styles.actionEmail]} onPress={() => openEmailModal(item)}>
            <Text style={[styles.actionBtnText, { color: colors.primary }]}>✉️ {t('change_email')}</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.cardFooter, { borderTopWidth: 0, paddingTop: 0, marginTop: 0 }]}>
          <TouchableOpacity style={[styles.actionBtn, item.is_active ? styles.actionActive : styles.actionInactive]} onPress={() => handleToggleActive(item)}>
            <Text style={styles.actionBtnText}>{item.is_active ? t('active') : t('activate')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, styles.actionDelete]} onPress={() => handleDeactivate(item)}>
            <Text style={[styles.actionBtnText, { color: colors.danger }]}>{t('deactivate')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>{t('back_to_dashboard')}</Text>
        </TouchableOpacity>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>{t('user_accounts')}</Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => {
            if (showAddForm) {
              setEditingUser(null);
              setFirstName(''); setLastName(''); setEmail(''); setUsername(''); setPassword('');
              setSelectedSchool(null); setSelectedDept(null);
            }
            setShowAddForm(!showAddForm);
          }}>
            <Text style={styles.addBtnText}>{showAddForm ? t('close') : t('new_user')}</Text>
          </TouchableOpacity>
        </View>
        
        {!showAddForm && (
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              placeholder={t('search_users')}
              placeholderTextColor={colors.textLight}
              value={search}
              onChangeText={setSearch}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChips}>
              {[
                { label: t('all_roles'), value: '' },
                { label: t('students'), value: 'student' },
                { label: t('staff'), value: 'staff' },
                { label: t('admins'), value: 'admin' },
              ].map((roleChip) => (
                <TouchableOpacity
                  key={roleChip.value}
                  style={[styles.filterChip, roleFilter === roleChip.value && styles.filterChipActive]}
                  onPress={() => setRoleFilter(roleChip.value)}
                >
                  <Text style={[styles.filterChipText, roleFilter === roleChip.value && styles.filterChipTextActive]}>
                    {roleChip.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      {showAddForm ? (
        <ScrollView style={styles.formContainer} contentContainerStyle={{ paddingBottom: 40 }}>
          <Text style={styles.formTitle}>{editingUser ? `${t('edit_account')}: ${editingUser.first_name} ${editingUser.last_name}` : t('add_staff_admin')}</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('first_name_label')}</Text>
            <TextInput style={styles.input} value={firstName} onChangeText={setFirstName} placeholder={t('first_name')} placeholderTextColor={colors.textLight} />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('last_name_label')}</Text>
            <TextInput style={styles.input} value={lastName} onChangeText={setLastName} placeholder={t('last_name')} placeholderTextColor={colors.textLight} />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('email_label')}</Text>
            <TextInput style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="email@iug.cm" placeholderTextColor={colors.textLight} />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('username_label')}</Text>
            <TextInput style={styles.input} value={username} onChangeText={setUsername} autoCapitalize="none" placeholder={t('username')} placeholderTextColor={colors.textLight} />
          </View>
          {!editingUser && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('password_label')}</Text>
              <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry placeholder="••••••••" placeholderTextColor={colors.textLight} />
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('account_role')}</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity style={[styles.toggleBtn, role === 'staff' && styles.toggleActive]} onPress={() => setRole('staff')}>
                <Text style={[styles.toggleText, role === 'staff' && styles.toggleTextActive]}>{t('staff_member')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.toggleBtn, role === 'admin' && styles.toggleActive]} onPress={() => { setRole('admin'); setSelectedDept(null); }}>
                <Text style={[styles.toggleText, role === 'admin' && styles.toggleTextActive]}>{t('admin')}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{role === 'staff' ? t('school_required') : t('school_optional')}</Text>
            {schoolsLoading ? (
              <View style={styles.schoolsLoadingContainer}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.schoolsLoadingText}>{t('loading_schools')}</Text>
              </View>
            ) : schoolsError ? (
              <View style={styles.schoolsErrorContainer}>
                <Text style={styles.schoolsErrorText}>⚠️ {schoolsError}</Text>
              </View>
            ) : schools.length === 0 ? (
              <View style={styles.schoolsEmptyContainer}>
                <Text style={styles.schoolsEmptyText}>{t('no_schools')}</Text>
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChips}>
                <TouchableOpacity
                  style={[styles.filterChip, selectedSchool === null && styles.filterChipNone]}
                  onPress={() => setSelectedSchool(null)}
                >
                  <Text style={[styles.filterChipText, selectedSchool === null && styles.filterChipTextActive]}>{t('none')}</Text>
                </TouchableOpacity>
                {schools.map((school) => (
                  <TouchableOpacity
                    key={school.id}
                    style={[styles.filterChip, selectedSchool === school.id && styles.filterChipActive]}
                    onPress={() => setSelectedSchool(school.id)}
                  >
                    <Text style={[styles.filterChipText, selectedSchool === school.id && styles.filterChipTextActive]}>
                      {school.code ?? school.name_en}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>

          {role === 'staff' && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('dept_assignment')}</Text>
              <View style={styles.deptChips}>
                {departments.map((dept) => (
                  <TouchableOpacity
                    key={dept.id}
                    style={[styles.deptChip, selectedDept === dept.id && styles.deptChipActive]}
                    onPress={() => setSelectedDept(dept.id)}
                  >
                    <Text style={[styles.deptChipText, selectedDept === dept.id && styles.deptChipTextActive]}>
                      {dept.name_en}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <TouchableOpacity style={[styles.saveBtn, (saving || schoolsLoading || !!schoolsError) && styles.btnDisabled]} onPress={handleSaveUser} disabled={saving || schoolsLoading || !!schoolsError}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>{editingUser ? t('save_changes') : t('create_account')}</Text>}
          </TouchableOpacity>
        </ScrollView>
      ) : loading ? (
        <View style={styles.list}>
          <Skeleton height={140} style={{ marginBottom: 12 }} />
          <Skeleton height={140} style={{ marginBottom: 12 }} />
          <Skeleton height={140} style={{ marginBottom: 12 }} />
          <Skeleton height={140} style={{ marginBottom: 12 }} />
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              iconName="account-multiple-outline"
              title={t('no_users') || "No users found"}
              description=""
            />
          }
        />
      )}

      {/* ── Email Change Modal ─────────────────────────────────── */}
      <Modal
        visible={!!emailModalUser}
        transparent
        animationType="fade"
        onRequestClose={() => { setEmailModalUser(null); setNewEmail(''); }}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t('change_email_title')}</Text>
            {emailModalUser && (
              <Text style={styles.modalSubtitle}>
                {emailModalUser.first_name} {emailModalUser.last_name}
              </Text>
            )}
            <Text style={styles.modalCurrentEmail}>
              {t('current')}: {emailModalUser?.email}
            </Text>

            <Text style={styles.label}>{t('change_email_label')}</Text>
            <TextInput
              style={styles.input}
              value={newEmail}
              onChangeText={setNewEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={t('change_email_placeholder')}
              placeholderTextColor={colors.textLight}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnCancel]}
                onPress={() => { setEmailModalUser(null); setNewEmail(''); }}
                disabled={emailSaving}
              >
                <Text style={styles.modalBtnCancelText}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnConfirm, emailSaving && styles.btnDisabled]}
                onPress={handleUpdateEmail}
                disabled={emailSaving}
              >
                {emailSaving
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.modalBtnConfirmText}>{t('save_changes')}</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  root:        { flex: 1, backgroundColor: colors.bg },
  header:      { backgroundColor: colors.card, paddingHorizontal: Spacing.base, paddingTop: 40, paddingBottom: Spacing.md, ...Shadow.sm },
  backBtn:     { marginBottom: Spacing.xs },
  backText:    { color: colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  headerRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: colors.text },
  addBtn:      { backgroundColor: colors.primary, borderRadius: Radius.sm, paddingHorizontal: 12, paddingVertical: 6 },
  addBtnText:  { color: '#fff', fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  searchRow:   { marginTop: Spacing.md },
  searchInput: { backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: 8, fontSize: Typography.sizes.sm, color: colors.text, marginBottom: 8 },
  filterChips: { gap: 6, paddingVertical: 4 },
  filterChip:  { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border },
  filterChipActive:{ backgroundColor: colors.primary, borderColor: colors.primary },
  filterChipNone:  { backgroundColor: colors.inputBg, borderColor: colors.textLight, borderStyle: 'dashed' },
  filterChipText:{ fontSize: 11, color: colors.textSecondary },
  filterChipTextActive:{ color: '#fff', fontWeight: Typography.weights.bold },
  list:        { padding: Spacing.base, paddingBottom: 40 },
  card:        { backgroundColor: colors.card, borderRadius: Radius.md, padding: Spacing.md, marginBottom: 12, ...Shadow.sm },
  cardHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.xs },
  userName:    { fontSize: Typography.sizes.base, fontWeight: Typography.weights.bold, color: colors.text },
  userSub:     { fontSize: Typography.sizes.xs, color: colors.textLight },
  roleBadge:   { backgroundColor: colors.inputBg, borderRadius: Radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  roleBadgeAdmin:{ backgroundColor: colors.danger + '20' },
  roleBadgeText:{ fontSize: 10, fontWeight: Typography.weights.bold, color: colors.primaryDark },
  roleBadgeTextAdmin:{ color: colors.danger },
  deptText:    { fontSize: Typography.sizes.xs, color: colors.textSecondary, marginTop: 4 },
  cardFooter:  { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderColor: colors.border, paddingTop: Spacing.sm, marginTop: Spacing.sm },
  actionBtn:   { paddingHorizontal: 14, paddingVertical: 6, borderRadius: Radius.sm, borderWidth: 1, borderColor: colors.border, minWidth: 80, alignItems: 'center' },
  actionActive:{ backgroundColor: colors.status.resolved.bg, borderColor: colors.status.resolved.text },
  actionInactive:{ backgroundColor: colors.inputBg, borderColor: colors.border },
  actionDelete:{ backgroundColor: colors.status.rejected.bg, borderColor: colors.status.rejected.text },
  actionBtnText:{ fontSize: 11, fontWeight: Typography.weights.bold, color: colors.textSecondary },
  statusText:  { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, marginTop: Spacing.sm },
  statusActive:{ color: colors.status.resolved.text },
  statusInactive:{ color: colors.status.rejected.text },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  formContainer:{ flex: 1, padding: Spacing.lg, backgroundColor: colors.card },
  formTitle:   { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: colors.text, marginBottom: Spacing.lg },
  inputGroup:  { marginBottom: Spacing.md },
  label:       { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: colors.textSecondary, marginBottom: 6 },
  input:       { backgroundColor: colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: colors.border, padding: Spacing.md, fontSize: Typography.sizes.sm, color: colors.text },
  toggleRow:   { flexDirection: 'row', backgroundColor: colors.inputBg, borderRadius: Radius.md, padding: 3, borderWidth: 1, borderColor: colors.border },
  toggleBtn:   { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radius.sm },
  toggleActive:{ backgroundColor: colors.card, ...Shadow.sm },
  toggleText:  { fontSize: Typography.sizes.xs, color: colors.textSecondary, fontWeight: Typography.weights.semibold },
  toggleTextActive:{ color: colors.primary, fontWeight: Typography.weights.bold },
  deptChips:   { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  deptChip:    { paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.sm, backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border },
  deptChipActive:{ backgroundColor: colors.primary, borderColor: colors.primary },
  deptChipText:{ fontSize: 10, color: colors.textSecondary },
  deptChipTextActive:{ color: '#fff', fontWeight: Typography.weights.semibold },
  schoolsLoadingContainer: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.md, paddingHorizontal: Spacing.md, backgroundColor: colors.inputBg, borderRadius: Radius.md, gap: Spacing.sm },
  schoolsLoadingText: { color: colors.textSecondary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  schoolsErrorContainer: { paddingVertical: Spacing.md, paddingHorizontal: Spacing.md, backgroundColor: colors.status.rejected.bg, borderRadius: Radius.md, borderLeftWidth: 4, borderLeftColor: colors.danger },
  schoolsErrorText: { color: colors.danger, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  schoolsEmptyContainer: { paddingVertical: Spacing.md, paddingHorizontal: Spacing.md, backgroundColor: colors.inputBg, borderRadius: Radius.md, alignItems: 'center' },
  schoolsEmptyText: { color: colors.textSecondary, fontSize: Typography.sizes.sm },
  saveBtn:     { backgroundColor: colors.primary, borderRadius: Radius.md, paddingVertical: 14, alignItems: 'center', ...Shadow.sm, marginTop: Spacing.lg },
  btnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
  actionEmail: { backgroundColor: colors.primary + '15', borderColor: colors.primary + '40' },
  // Modal
  modalOverlay:       { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: Spacing.lg },
  modalCard:          { width: '100%', backgroundColor: colors.card, borderRadius: Radius.lg, padding: Spacing.lg, ...Shadow.lg },
  modalTitle:         { fontSize: Typography.sizes.base, fontWeight: Typography.weights.bold, color: colors.text, marginBottom: 4 },
  modalSubtitle:      { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold, color: colors.primary, marginBottom: 4 },
  modalCurrentEmail:  { fontSize: Typography.sizes.xs, color: colors.textLight, marginBottom: Spacing.md, fontStyle: 'italic' },
  modalActions:       { flexDirection: 'row', gap: 10, marginTop: Spacing.lg },
  modalBtn:           { flex: 1, paddingVertical: 12, borderRadius: Radius.md, alignItems: 'center' },
  modalBtnCancel:     { backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border },
  modalBtnCancelText: { fontSize: Typography.sizes.sm, color: colors.textSecondary, fontWeight: Typography.weights.semibold },
  modalBtnConfirm:    { backgroundColor: colors.primary },
  modalBtnConfirmText:{ fontSize: Typography.sizes.sm, color: '#fff', fontWeight: Typography.weights.bold },
});
