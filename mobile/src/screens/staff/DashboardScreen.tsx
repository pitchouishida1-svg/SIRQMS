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
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const SCHOOL_LOGOS: Record<number, any> = {
  1: 'https://univ-iug.sfe-learning.com/assets/images/ESG.png',
  2: require('../../../assets/ista_logo.jpg'),
  3: 'https://univ-iug.sfe-learning.com/assets/images/isa.png',
};
const SCHOOL_LOGOS_BY_CODE: Record<string, any> = {
  ESG: SCHOOL_LOGOS[1],
  ISTA: SCHOOL_LOGOS[2],
  ISA: SCHOOL_LOGOS[3],
};
const logoSource = (src: any) => typeof src === 'string' ? { uri: src } : src;
const SCHOOL_NAMES_BY_ID: Record<number, { en: string; fr: string }> = {
  1: { en: 'Higher School of Management', fr: 'École Supérieure de Gestion' },
  2: { en: 'Higher Institute of Advanced Technology', fr: 'Institut Supérieur de Technologie Avancée' },
  3: { en: 'Higher Institute of Applied Sciences', fr: 'Institut Supérieur des Sciences Appliquées' },
};
const SCHOOL_CODES_BY_ID: Record<number, string> = {
  1: 'ESG',
  2: 'ISTA',
  3: 'ISA',
};

const StatCard = ({ label, value, color, suffix = '', styles, colors }: any) => (
  <View style={styles.statCard}>
    <Text style={[styles.statValue, { color }]}>{value}{suffix}</Text>
    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
  </View>
);

export default function StaffDashboard({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const loadDashboard = async () => {
    try {
      const [dashRes, meRes] = await Promise.all([
        api.get('/dashboard/staff'),
        api.get('/auth/me'),
      ]);
      if (dashRes.data.success) {
        setData(dashRes.data.data);
      }
      if (meRes.data.success && meRes.data.data?.user) {
        await updateUser({
          school_id: meRes.data.data.user.school_id,
          school: meRes.data.data.user.school ?? null,
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const handleLogout = async () => {
    await logoutCurrentUser();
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
            <Skeleton height={80} style={{flex: 1, minWidth: width / 2 - 20, margin: 6}} />
            <Skeleton height={80} style={{flex: 1, minWidth: width / 2 - 20, margin: 6}} />
            <Skeleton height={80} style={{flex: 1, minWidth: width / 2 - 20, margin: 6}} />
            <Skeleton height={80} style={{flex: 1, minWidth: width / 2 - 20, margin: 6}} />
          </View>
        </View>
      </View>
    );
  }

  const isFr = i18n.language.startsWith('fr');
  const byStatus = data?.by_status || { pending: 0, in_progress: 0, resolved: 0, rejected: 0 };
  const total = data?.total_tickets || 0;
  const resolvedSchoolId = data?.school?.id || user?.school_id;
  const schoolCode = data?.school?.code?.toUpperCase()
    || user?.school?.code?.toUpperCase()
    || SCHOOL_CODES_BY_ID[resolvedSchoolId || 0]
    || '';
  const schoolLogoUri = SCHOOL_LOGOS_BY_CODE[schoolCode]
    || data?.school?.logo_url
    || user?.school?.logo_url
    || SCHOOL_LOGOS[resolvedSchoolId || 1]
    || SCHOOL_LOGOS[1];
  const schoolNameObj = SCHOOL_NAMES_BY_ID[resolvedSchoolId || 0];
  const schoolName = isFr
    ? (data?.school?.name_fr || user?.school?.name_fr || schoolNameObj?.fr || data?.school?.name_en || user?.school?.name_en || t('unassigned'))
    : (data?.school?.name_en || user?.school?.name_en || schoolNameObj?.en || data?.school?.code || user?.school?.code || SCHOOL_CODES_BY_ID[resolvedSchoolId || 0] || t('unassigned'));
  const staffDepartments = data?.departments || user?.departments || [];
  const departmentNames = staffDepartments
    .map((d: any) => isFr ? (d.name_fr || d.name_en) : d.name_en)
    .filter(Boolean)
    .join(', ') || t('unassigned');

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
    >
      <View style={styles.headerBg}>
        <View style={styles.headerRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <Image source={logoSource(schoolLogoUri)} style={styles.schoolHeaderLogo} />
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={styles.roleText}>{t('staff_portal')}</Text>
              <Text style={styles.userName} numberOfLines={1}>{user?.first_name} {user?.last_name}</Text>
              <Text style={styles.emailText} numberOfLines={1}>{user?.email}</Text>
              <Text style={styles.emailText} numberOfLines={1}>{t('dept_label_staff')} {departmentNames}</Text>
              <Text style={styles.emailText} numberOfLines={1}>{t('school_label_staff')} {schoolName}</Text>
            </View>
          </View>
          <View style={styles.headerRightContainer}>
            <TouchableOpacity style={styles.logoutBtn} onPress={() => confirmLogout(handleLogout)}>
              <Text style={styles.logoutText}>{t('logout')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <StatCard label={t('total_tickets')} value={total} color={colors.primary} styles={styles} colors={colors} />
        <StatCard label={t('pending_tickets')} value={byStatus.pending} color="#e65100" styles={styles} colors={colors} />
        <StatCard label={t('in_progress_tickets')} value={byStatus.in_progress} color="#0d47a1" styles={styles} colors={colors} />
        <StatCard label={t('resolved_tickets')} value={byStatus.resolved} color="#1b5e20" styles={styles} colors={colors} />
      </View>

      <View style={styles.row}>
        <View style={[styles.perfCard, { flex: 1, marginRight: 8 }]}>
          <Text style={styles.perfVal}>{data?.avg_resolution_hours ?? 0}h</Text>
          <Text style={styles.perfLabel}>{t('avg_resolution_time_short')}</Text>
        </View>
        <View style={[styles.perfCard, { flex: 1, marginLeft: 8 }]}>
          <Text style={styles.perfVal}>{data?.resolution_rate ?? 0}%</Text>
          <Text style={styles.perfLabel}>{t('resolution_rate')}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>{t('management_console')}</Text>
      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('StaffInbox')}>
          <Text style={styles.actionIcon}>📥</Text>
          <Text style={styles.actionLabel}>{t('view_inbox')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('StaffReports')}>
          <Text style={styles.actionIcon}>📊</Text>
          <Text style={styles.actionLabel}>{t('generate_reports')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Profile')}>
          <Text style={styles.actionIcon}>👤</Text>
          <Text style={styles.actionLabel}>{t('profile_settings')}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>{t('recent_activity')}</Text>
      {(!data?.recent_activity || data.recent_activity.length === 0) ? (
        <EmptyState
          iconName="history"
          title={t('no_recent_activity')}
          description=""
        />
      ) : (
        data.recent_activity.map((act: any, idx: number) => (
          <View key={idx} style={styles.activityCard}>
            <View style={styles.actDot} />
            <View style={styles.actInfo}>
              <Text style={styles.actText}>
                {isFr ? (
                  <>
                    Le statut du ticket <Text style={styles.bold}>{act.ticket_number}</Text> de l'étudiant <Text style={styles.bold}>{act.student_name}</Text> a été mis à jour en <Text style={[styles.bold, { color: colors.primary }]}>{t('status_' + act.status).toUpperCase()}</Text>
                  </>
                ) : (
                  <>
                    Student <Text style={styles.bold}>{act.student_name}</Text>'s ticket <Text style={styles.bold}>{act.ticket_number}</Text> status updated to <Text style={[styles.bold, { color: colors.primary }]}>{t('status_' + act.status).toUpperCase()}</Text>
                  </>
                )}
              </Text>
              <Text style={styles.actTime}>{new Date(act.updated_at).toLocaleString()}</Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  root:        { flex: 1, backgroundColor: colors.bg },
  content:     { paddingBottom: 40 },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerBg:    { backgroundColor: colors.brandBlue, paddingTop: 56, paddingBottom: 28, paddingHorizontal: Spacing.lg, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  headerRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  roleText:    { color: colors.brandYellow, fontSize: 10, fontWeight: Typography.weights.bold, letterSpacing: 1 },
  userName:    { color: '#fff', fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, marginTop: 4 },
  emailText:   { color: 'rgba(255,255,255,0.85)', fontSize: Typography.sizes.xs },
  logoutBtn:   { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.sm, backgroundColor: 'rgba(255,214,0,0.18)' },
  logoutText:  { color: '#fff', fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  sectionTitle:{ fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold, color: colors.text, marginHorizontal: Spacing.base, marginTop: Spacing.lg, marginBottom: Spacing.sm },
  statsGrid:   { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.sm, gap: 8, marginTop: Spacing.md },
  statCard:    { flex: 1, minWidth: width / 2 - 20, backgroundColor: colors.card, borderRadius: Radius.lg, padding: Spacing.lg, ...Shadow.md, margin: 6, borderWidth:1, borderColor: colors.border },
  statValue:   { fontSize: 28, fontWeight: Typography.weights.black, color: colors.primaryDark },
  statLabel:   { fontSize: Typography.sizes.xs, color: colors.textSecondary, marginTop: 6 },
  row:         { flexDirection: 'row', paddingHorizontal: Spacing.base, marginTop: Spacing.sm },
  perfCard:    { backgroundColor: colors.card, borderRadius: Radius.lg, padding: Spacing.md, ...Shadow.md, alignItems: 'center', borderWidth:1, borderColor: colors.border },
  perfVal:     { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, color: colors.textSecondary },
  perfLabel:   { fontSize: 10, color: colors.textLight, marginTop: 2 },
  actionsRow:  { flexDirection: 'row', paddingHorizontal: Spacing.sm, gap: 8 },
  actionBtn:   { flex: 1, backgroundColor: colors.card, borderRadius: Radius.md, padding: Spacing.md, alignItems: 'center', ...Shadow.md, margin: 6, borderWidth:1, borderColor: colors.border },
  actionIcon:  { fontSize: 26, marginBottom: 6 },
  actionLabel: { fontSize: Typography.sizes.xs, color: colors.text, textAlign: 'center', fontWeight: Typography.weights.semibold },
  activityCard:{ flexDirection: 'row', backgroundColor: colors.card, borderRadius: Radius.md, padding: Spacing.md, marginHorizontal: Spacing.base, marginBottom: 8, alignItems: 'center', ...Shadow.sm },
  actDot:      { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, marginRight: Spacing.md },
  actInfo:     { flex: 1 },
  actText:     { fontSize: Typography.sizes.sm, color: colors.text, lineHeight: 18 },
  bold:        { fontWeight: Typography.weights.bold },
  actTime:     { fontSize: 10, color: colors.textLight, marginTop: 4 },
  schoolHeaderLogo: { width: 72, height: 72, borderRadius: 10, resizeMode: 'cover' },
  headerRightContainer: { alignItems: 'flex-end', justifyContent: 'center', gap: 6 },
});
