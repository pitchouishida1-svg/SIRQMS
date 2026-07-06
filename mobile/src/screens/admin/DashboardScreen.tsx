import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Image,
  RefreshControl, Dimensions
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { confirmLogout, logoutCurrentUser } from '../../services/auth';
import { useTheme, Typography, Spacing, Radius, Shadow } from '../../theme';
import { Skeleton } from '../../components/Skeleton';
import { EmptyState } from '../../components/EmptyState';

const { width } = Dimensions.get('window');

const ADMIN_SYSTEM_LOGO = 'https://univ-iug.sfe-learning.com/assets/images/logo_IUG_1181x1181.png';
const SCHOOL_LOGOS: Record<number, any> = {
  1: require('../../../assets/esg_logo.png'),
  2: require('../../../assets/ista_logo.jpg'),
  3: require('../../../assets/isa_logo.png'),
};
const SCHOOL_LOGOS_BY_CODE: Record<string, any> = {
  ESG:  SCHOOL_LOGOS[1],
  ISTA: SCHOOL_LOGOS[2],
  ISA:  SCHOOL_LOGOS[3],
};
const SCHOOL_LABELS: Record<number, { code: string; color: string }> = {
  1: { code: 'ESG',  color: '#2e7d32' },
  2: { code: 'ISTA', color: '#b07d3a' },
  3: { code: 'ISA',  color: '#1565c0' },
};

const StatCard = ({ label, value, color, styles }: { label: string; value: number | string; color: string; styles: any }) => (
  <View style={styles.statCard}>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

export default function AdminDashboard({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const loadData = async () => {
    try {
      const res = await api.get('/dashboard/admin');
      if (res.data.success) {
        setData(res.data.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  if (loading) {
    return (
      <View style={styles.root}>
        <View style={styles.headerBg}>
           <Skeleton width="50%" height={24} style={{marginBottom: 8}} />
           <Skeleton width="30%" height={16} />
        </View>
        <View style={{padding: Spacing.base}}>
          <View style={styles.statsGrid}>
            <Skeleton height={80} style={{flex: 1, minWidth: 140, margin: 4}} />
            <Skeleton height={80} style={{flex: 1, minWidth: 140, margin: 4}} />
            <Skeleton height={80} style={{flex: 1, minWidth: 140, margin: 4}} />
            <Skeleton height={80} style={{flex: 1, minWidth: 140, margin: 4}} />
          </View>
        </View>
      </View>
    );
  }

  const isFr = i18n.language.startsWith('fr');
  const byStatus = data?.by_status || { pending: 0, in_progress: 0, resolved: 0, rejected: 0 };
  const byDept = data?.by_department || [];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
    >
      <View style={styles.headerBg}>
        <View style={styles.headerLogoRow}>
          <View style={styles.headerLogoMark}>
            <Image source={{ uri: ADMIN_SYSTEM_LOGO }} style={styles.headerLogoImage} />
          </View>
          <View style={styles.schoolLogoRow}>
            {([1, 2, 3] as number[]).map((id) => (
              <View key={id} style={styles.schoolLogoChip}>
                <Image source={SCHOOL_LOGOS[id]} style={styles.smallLogo} />
                <Text style={[styles.schoolLogoCode, { color: SCHOOL_LABELS[id].color }]}>
                  {SCHOOL_LABELS[id].code}
                </Text>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.roleText}>{t('system_administrator')}</Text>
            <Text style={styles.userName}>{user?.first_name} {user?.last_name}</Text>
            <Text style={styles.emailText}>{user?.email}</Text>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={() => confirmLogout(logoutCurrentUser)}>
            <Text style={styles.logoutText}>{t('logout')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <StatCard label={t('total_submissions')} value={data?.total_tickets ?? 0} color={colors.primary} styles={styles} />
        <StatCard label={t('pending_approval')} value={byStatus.pending} color="#e65100" styles={styles} />
        <StatCard label={t('in_action')} value={byStatus.in_progress} color="#0d47a1" styles={styles} />
        <StatCard label={t('resolved_label')} value={byStatus.resolved} color="#1b5e20" styles={styles} />
      </View>

      <View style={styles.row}>
        <View style={[styles.kpiCard, { flex: 1, marginRight: 8 }]}>
          <Text style={styles.kpiValue}>{data?.avg_resolution_hours ?? 0} {t('hours')}</Text>
          <Text style={styles.kpiLabel}>{t('avg_response_latency')}</Text>
        </View>
        <View style={[styles.kpiCard, { flex: 1, marginLeft: 8 }]}>
          <Text style={styles.kpiValue}>{data?.resolution_rate ?? 0}%</Text>
          <Text style={styles.kpiLabel}>{t('sla_success_rate')}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>{t('operations_panel')}</Text>
      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('AdminUsers')}>
          <Text style={styles.actionIcon}>👥</Text>
          <Text style={styles.actionLabel}>{t('manage_users')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('StaffReports')}>
          <Text style={styles.actionIcon}>📊</Text>
          <Text style={styles.actionLabel}>{t('system_reports')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Profile')}>
          <Text style={styles.actionIcon}>👤</Text>
          <Text style={styles.actionLabel}>{t('admin_profile')}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>{t('department_performance')}</Text>
      <View style={styles.tableCard}>
        <View style={styles.tableHeader}>
          <Text style={[styles.tableCol, { flex: 2, fontWeight: 'bold' }]}>{t('department')}</Text>
          <Text style={[styles.tableCol, { textAlign: 'center', fontWeight: 'bold' }]}>{t('total')}</Text>
          <Text style={[styles.tableCol, { textAlign: 'center', fontWeight: 'bold', color: '#e65100' }]}>{t('pend')}</Text>
          <Text style={[styles.tableCol, { textAlign: 'center', fontWeight: 'bold', color: '#1b5e20' }]}>{t('res')}</Text>
        </View>
        {byDept.length === 0 ? (
          <Text style={styles.emptyTableText}>{t('no_department_logs')}</Text>
        ) : (
          byDept.map((dept: any, idx: number) => (
            <View key={idx} style={[styles.tableRow, idx % 2 === 1 && { backgroundColor: colors.inputBg }]}>
              <Text style={[styles.tableCol, { flex: 2, color: colors.textSecondary }]} numberOfLines={1}>
                {isFr ? (dept.name_fr || dept.name_en) : dept.name_en}
              </Text>
              <Text style={[styles.tableCol, { textAlign: 'center', fontWeight: 'bold' }]}>{dept.total}</Text>
              <Text style={[styles.tableCol, { textAlign: 'center', color: '#e65100' }]}>{dept.pending}</Text>
              <Text style={[styles.tableCol, { textAlign: 'center', color: '#1b5e20' }]}>{dept.resolved}</Text>
            </View>
          ))
        )}
      </View>

      <Text style={styles.sectionTitle}>{t('school_ticket_summary')}</Text>
      <View style={styles.tableCard}>
        <View style={styles.tableHeader}>
          <Text style={[styles.tableCol, { flex: 2, fontWeight: 'bold' }]}>{t('school_label')}</Text>
          <Text style={[styles.tableCol, { textAlign: 'center', fontWeight: 'bold' }]}>{t('total')}</Text>
          <Text style={[styles.tableCol, { textAlign: 'center', fontWeight: 'bold', color: '#e65100' }]}>{t('pend')}</Text>
          <Text style={[styles.tableCol, { textAlign: 'center', fontWeight: 'bold', color: '#1b5e20' }]}>{t('res')}</Text>
        </View>
        {(data?.by_school || []).length === 0 ? (
          <Text style={styles.emptyTableText}>{t('no_school_data')}</Text>
        ) : (
          (data.by_school || []).map((school: any, idx: number) => (
            <View key={idx} style={[styles.tableRow, idx % 2 === 1 && { backgroundColor: colors.inputBg }]}>
              <View style={[styles.tableCol, { flex: 2, flexDirection: 'row', alignItems: 'center' }]}>
                <Image
                  source={SCHOOL_LOGOS_BY_CODE[school.code?.toUpperCase()] || SCHOOL_LOGOS[school.id] || SCHOOL_LOGOS[1]}
                  style={styles.schoolLogo}
                />
                <Text style={{ marginLeft: 12, color: colors.textSecondary }} numberOfLines={1}>
                  {isFr ? (school.name_fr || school.name_en) : school.name_en}
                </Text>
              </View>
              <Text style={[styles.tableCol, { textAlign: 'center', fontWeight: 'bold' }]}>{school.total}</Text>
              <Text style={[styles.tableCol, { textAlign: 'center', color: '#e65100' }]}>{school.pending}</Text>
              <Text style={[styles.tableCol, { textAlign: 'center', color: '#1b5e20' }]}>{school.resolved}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  root:        { flex: 1, backgroundColor: colors.bg },
  content:     { paddingBottom: 40 },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerBg:    { backgroundColor: colors.brandBlue, paddingTop: 56, paddingBottom: 28, paddingHorizontal: Spacing.lg, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  headerLogoRow:{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  headerLogoMark:{ borderRadius: Radius.md, backgroundColor: '#fff', padding: 8 },
  headerLogoImage:{ width: 72, height: 72, borderRadius: 6, resizeMode: 'contain' },
  schoolPillRow:{ flexDirection: 'row', gap: 8 },
  schoolPill:   { borderRadius: Radius.full, paddingHorizontal: 12, paddingVertical: 6 },
  schoolPillText: { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: '#fff' },
  headerRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  roleText:    { color: colors.brandYellow, fontSize: 10, fontWeight: Typography.weights.bold, letterSpacing: 1 },
  userName:    { color: '#fff', fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, marginTop: 4 },
  emailText:   { color: 'rgba(255,255,255,0.85)', fontSize: Typography.sizes.xs },
  logoutBtn:   { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.sm, backgroundColor: 'rgba(255,214,0,0.18)' },
  logoutText:  { color: '#fff', fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  sectionTitle:{ fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold, color: colors.text, marginHorizontal: Spacing.base, marginTop: Spacing.lg, marginBottom: Spacing.sm },
  statsGrid:   { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.sm, gap: 8, marginTop: Spacing.md },
  statCard:    { flex: 1, minWidth: width / 2 - 20, backgroundColor: colors.card, borderRadius: Radius.lg, padding: Spacing.lg, ...Shadow.md, margin: 6, borderWidth: 1, borderColor: colors.border },
  statValue:   { fontSize: 28, fontWeight: Typography.weights.black, color: colors.primaryDark },
  statLabel:   { fontSize: Typography.sizes.xs, color: colors.textSecondary, marginTop: 6 },
  row:         { flexDirection: 'row', paddingHorizontal: Spacing.base, marginTop: Spacing.sm },
  kpiCard:     { backgroundColor: colors.card, borderRadius: Radius.lg, padding: Spacing.md, ...Shadow.md, alignItems: 'center', borderWidth:1, borderColor: colors.border },
  kpiValue:    { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: colors.textSecondary },
  kpiLabel:    { fontSize: 10, color: colors.textLight, marginTop: 2 },
  actionsRow:  { flexDirection: 'row', paddingHorizontal: Spacing.sm, gap: 8 },
  actionBtn:   { flex: 1, backgroundColor: colors.card, borderRadius: Radius.md, padding: Spacing.md, alignItems: 'center', ...Shadow.md, margin: 6, borderWidth:1, borderColor: colors.border },
  actionIcon:  { fontSize: 26, marginBottom: 6 },
  actionLabel: { fontSize: Typography.sizes.xs, color: colors.text, textAlign: 'center', fontWeight: Typography.weights.semibold },
  tableCard:   { backgroundColor: colors.card, borderRadius: Radius.md, padding: Spacing.md, marginHorizontal: Spacing.base, ...Shadow.sm, marginTop: Spacing.sm },
  tableHeader: { flexDirection: 'row', paddingBottom: Spacing.sm, borderBottomWidth: 1, borderColor: colors.border },
  tableRow:    { flexDirection: 'row', paddingVertical: 10 },
  tableCol:    { flex: 1, fontSize: Typography.sizes.xs, color: colors.text },
  emptyTableText:{ textAlign: 'center', padding: Spacing.xl, fontSize: Typography.sizes.xs, color: colors.textLight },
  schoolLogo:  { width: 44, height: 44, borderRadius: 8, resizeMode: 'cover' },
  smallLogo:   { width: 40, height: 40, borderRadius: 8, resizeMode: 'cover' },
  schoolLogoRow:{ flexDirection: 'row', alignItems: 'center', gap: 8 },
  schoolLogoChip: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 10, padding: 5, minWidth: 52 },
  schoolLogoCode: { fontSize: 9, fontWeight: '800' as any, marginTop: 3, letterSpacing: 0.5 },
});
