import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, ScrollView
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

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

  const loadUsers = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search.trim()) params.search = search.trim();
      if (roleFilter) params.role = roleFilter;

      const res = await api.get('/admin/users', { params });
      console.log('👥 Loaded users:', res.data);
      if (res.data.success) {
        const usersList = res.data.data.users || res.data.data || [];
        setUsers(usersList);
        // Log the first user to see structure
        if (usersList.length > 0) {
          console.log('📊 Sample user structure:', usersList[0]);
          console.log('📊 Sample user keys:', Object.keys(usersList[0]));
          console.log('📊 Sample user school info:', {
            school_id: usersList[0].school_id,
            school_name: usersList[0].school_name,
            school_name_en: usersList[0].school_name_en,
            school_name_fr: usersList[0].school_name_fr
          });
        }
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
        // Always send school_id so any role can be assigned a school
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
    console.log('📋 Starting edit for user:', user);
    console.log('📋 User properties:', Object.keys(user));
    console.log('📋 User school properties:', {
      school_id: user.school_id,
      school_name: user.school_name,
      school_name_en: user.school_name_en,
      school_name_fr: user.school_name_fr
    });
    
    setEditingUser(user);
    setFirstName(user.first_name || '');
    setLastName(user.last_name || '');
    setEmail(user.email || '');
    setUsername(user.username || '');
    setPassword('');
    setRole(user.role || 'staff');
    
    // Find school id and department id by name
    const matchedSchool = schools.find((s) => s.name_en === user.school_name_en || s.name_fr === user.school_name_fr || s.name_en === user.school_name);
    const schoolId = user.school_id ?? (matchedSchool ? matchedSchool.id : null);
    
    console.log('🏫 School selection:', {
      user_school_id: user.school_id,
      user_school_name_en: user.school_name_en,
      matchedSchool,
      finalSchoolId: schoolId
    });
    
    setSelectedSchool(schoolId);
    
    if (user.departments) {
      const firstDeptName = user.departments.split(',')[0].trim();
      const matchedDept = departments.find((d) => d.name_en === firstDeptName || d.name_fr === firstDeptName);
      console.log('🏢 Department selection:', { departments: user.departments, firstDeptName, matchedDept });
      setSelectedDept(matchedDept ? matchedDept.id : null);
    } else {
      setSelectedDept(null);
    }

    setShowAddForm(true);
  };

  const handleUpdateUser = async () => {
    console.log('🔍 Validation check:', {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      username: username.trim(),
      role,
      selectedSchool: selectedSchool + ' (type: ' + typeof selectedSchool + ')',
      schoolsLoading,
      schoolsError,
      editingUser: editingUser?.id
    });

    if (!firstName.trim() || !lastName.trim() || !email.trim() || !username.trim()) {
      Alert.alert('Error', 'Please fill in all required fields (First Name, Last Name, Email, Username)');
      return;
    }

    if (role === 'staff' && !selectedSchool) {
      Alert.alert('Error', 'Please choose a school for the staff member (required field marked with *)');
      return;
    }

    if (schoolsLoading) {
      Alert.alert('Error', 'Schools are still loading. Please wait a moment and try again.');
      return;
    }

    if (schoolsError) {
      Alert.alert('Error', 'Schools failed to load: ' + schoolsError);
      return;
    }

    console.log('✅ All validations passed, proceeding with update');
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

      console.log('📤 Sending update payload:', { 
      userId: editingUser.id, 
      school_id: payload.school_id,
      selectedSchool,
      full_payload: payload 
    });

      const res = await api.put(`/admin/users/${editingUser.id}`, payload);
      
      console.log('📥 Full update response:', res);
      console.log('📥 Update response status:', res.status, res.statusText);
      console.log('📥 Update response data:', res.data);

      if (res.data.success) {
        console.log('✅ Update successful from API');
        // Always refresh the full list after update to ensure consistency
        Alert.alert('✅ ' + t('success'), t('user_updated'));
        setShowAddForm(false);
        setEditingUser(null);
        setFirstName(''); setLastName(''); setEmail(''); setUsername(''); setPassword('');
        setSelectedSchool(null); setSelectedDept(null);
        
        // Force reload of users list
        console.log('🔄 Reloading users list after successful update');
        loadUsers();
      } else {
        console.error('❌ API returned success=false:', res.data);
        Alert.alert(t('error'), 'API Error: ' + (res.data.message || t('err_server')));
      }
    } catch (e: any) {
      console.error('❌ Update error caught:', e);
      console.error('❌ Error response:', e.response?.data);
      console.error('❌ Error message:', e.message);
      Alert.alert(t('error'), e.response?.data?.message || e.message || t('err_network'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUser = async () => {
    if (editingUser) {
      await handleUpdateUser();
    } else {
      await handleCreateUser();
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
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => startEditUser(item)}
          >
            <Text style={styles.actionBtnText}>{t('edit')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, item.is_active ? styles.actionActive : styles.actionInactive]}
            onPress={() => handleToggleActive(item)}
          >
            <Text style={styles.actionBtnText}>{item.is_active ? t('active') : t('activate')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.actionDelete]}
            onPress={() => handleDeactivate(item)}
          >
            <Text style={[styles.actionBtnText, { color: Colors.danger }]}>{t('deactivate')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      {/* Header Search */}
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
              placeholderTextColor={Colors.textLight}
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
            <TextInput style={styles.input} value={firstName} onChangeText={setFirstName} placeholder={t('first_name')} placeholderTextColor={Colors.textLight} />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('last_name_label')}</Text>
            <TextInput style={styles.input} value={lastName} onChangeText={setLastName} placeholder={t('last_name')} placeholderTextColor={Colors.textLight} />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('email_label')}</Text>
            <TextInput style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="email@iug.cm" placeholderTextColor={Colors.textLight} />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('username_label')}</Text>
            <TextInput style={styles.input} value={username} onChangeText={setUsername} autoCapitalize="none" placeholder={t('username')} placeholderTextColor={Colors.textLight} />
          </View>
          {!editingUser && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('password_label')}</Text>
              <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry placeholder="••••••••" placeholderTextColor={Colors.textLight} />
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

          {/* School Assignment - show for ALL roles */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{role === 'staff' ? t('school_required') : t('school_optional')}</Text>
            {schoolsLoading ? (
              <View style={styles.schoolsLoadingContainer}>
                <ActivityIndicator color={Colors.primary} />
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
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>{t('no_users')}</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: Colors.bg },
  header:      { backgroundColor: Colors.card, paddingHorizontal: Spacing.base, paddingTop: 40, paddingBottom: Spacing.md, ...Shadow.sm },
  backBtn:     { marginBottom: Spacing.xs },
  backText:    { color: Colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  headerRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.text },
  addBtn:      { backgroundColor: Colors.primary, borderRadius: Radius.sm, paddingHorizontal: 12, paddingVertical: 6 },
  addBtnText:  { color: '#fff', fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  searchRow:   { marginTop: Spacing.md },
  searchInput: { backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: 8, fontSize: Typography.sizes.sm, color: Colors.text, marginBottom: 8 },
  filterChips: { gap: 6, paddingVertical: 4 },
  filterChip:  { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border },
  filterChipActive:{ backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterChipNone:  { backgroundColor: '#f5f5f5', borderColor: Colors.textLight, borderStyle: 'dashed' },
  filterChipText:{ fontSize: 11, color: Colors.textSecondary },
  filterChipTextActive:{ color: '#fff', fontWeight: Typography.weights.bold },
  list:        { padding: Spacing.base, paddingBottom: 40 },
  card:        { backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.md, marginBottom: 12, ...Shadow.sm },
  cardHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.xs },
  userName:    { fontSize: Typography.sizes.base, fontWeight: Typography.weights.bold, color: Colors.text },
  userSub:     { fontSize: Typography.sizes.xs, color: Colors.textLight },
  roleBadge:   { backgroundColor: '#e3f2fd', borderRadius: Radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  roleBadgeAdmin:{ backgroundColor: '#ffebee' },
  roleBadgeText:{ fontSize: 10, fontWeight: Typography.weights.bold, color: '#0d47a1' },
  roleBadgeTextAdmin:{ color: Colors.danger },
  deptText:    { fontSize: Typography.sizes.xs, color: Colors.textSecondary, marginTop: 4 },
  cardFooter:  { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderColor: Colors.border, paddingTop: Spacing.sm, marginTop: Spacing.sm },
  actionBtn:   { paddingHorizontal: 14, paddingVertical: 6, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, minWidth: 80, alignItems: 'center' },
  actionActive:{ backgroundColor: '#e8f5e9', borderColor: '#c8e6c9' },
  actionInactive:{ backgroundColor: '#fafafa', borderColor: Colors.border },
  actionDelete:{ backgroundColor: '#ffebee', borderColor: '#ffcdd2' },
  actionBtnText:{ fontSize: 11, fontWeight: Typography.weights.bold, color: Colors.textSecondary },
  statusText:  { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, marginTop: Spacing.sm },
  statusActive:{ color: '#2e7d32' },
  statusInactive:{ color: '#b71c1c' },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyBox:    { alignItems: 'center', padding: Spacing.xl },
  emptyText:   { color: Colors.textLight, fontSize: Typography.sizes.sm },
  formContainer:{ flex: 1, padding: Spacing.lg, backgroundColor: Colors.card },
  formTitle:   { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: Spacing.lg },
  inputGroup:  { marginBottom: Spacing.md },
  label:       { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: Colors.textSecondary, marginBottom: 6 },
  input:       { backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, fontSize: Typography.sizes.sm, color: Colors.text },
  toggleRow:   { flexDirection: 'row', backgroundColor: Colors.inputBg, borderRadius: Radius.md, padding: 3, borderWidth: 1, borderColor: Colors.border },
  toggleBtn:   { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radius.sm },
  toggleActive:{ backgroundColor: '#fff', ...Shadow.sm },
  toggleText:  { fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.semibold },
  toggleTextActive:{ color: Colors.primary, fontWeight: Typography.weights.bold },
  deptChips:   { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  deptChip:    { paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.sm, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border },
  deptChipActive:{ backgroundColor: Colors.primary, borderColor: Colors.primary },
  deptChipText:{ fontSize: 10, color: Colors.textSecondary },
  deptChipTextActive:{ color: '#fff', fontWeight: Typography.weights.semibold },
  schoolsLoadingContainer: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.md, paddingHorizontal: Spacing.md, backgroundColor: Colors.inputBg, borderRadius: Radius.md, gap: Spacing.sm },
  schoolsLoadingText: { color: Colors.textSecondary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  schoolsErrorContainer: { paddingVertical: Spacing.md, paddingHorizontal: Spacing.md, backgroundColor: '#ffebee', borderRadius: Radius.md, borderLeftWidth: 4, borderLeftColor: Colors.danger },
  schoolsErrorText: { color: Colors.danger, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  schoolsEmptyContainer: { paddingVertical: Spacing.md, paddingHorizontal: Spacing.md, backgroundColor: Colors.inputBg, borderRadius: Radius.md, alignItems: 'center' },
  schoolsEmptyText: { color: Colors.textSecondary, fontSize: Typography.sizes.sm },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', marginVertical: Spacing.sm },
  checkbox:    { width: 18, height: 18, borderRadius: 3, borderWidth: 1, borderColor: Colors.border, marginRight: Spacing.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.inputBg },
  checkboxChecked:{ backgroundColor: Colors.primary, borderColor: Colors.primary },
  checkboxLabel:{ fontSize: Typography.sizes.sm, color: Colors.text },
  saveBtn:     { backgroundColor: Colors.primary, borderRadius: Radius.md, paddingVertical: 14, alignItems: 'center', ...Shadow.sm, marginTop: Spacing.lg },
  btnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
});
