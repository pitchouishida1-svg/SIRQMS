import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Image,
  RefreshControl, Alert, Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { confirmLogout, logoutCurrentUser } from '../../services/auth';
import { useTheme, Typography, Spacing, Radius, Shadow } from '../../theme';
import { Skeleton } from '../../components/Skeleton';
import { EmptyState } from '../../components/EmptyState';
import { MaterialCommunityIcons } from '@expo/vector-icons';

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

const StatCard = ({ label, value, color, styles, colors }: any) => (
  <View style={[styles.statCard, { borderTopColor: color }]}>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
  </View>
);

export default function StudentDashboard({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const load = async () => {
    try {
      const [dashRes, meRes] = await Promise.all([
        api.get('/dashboard/student'),
        api.get('/auth/me'),
      ]);
      if (dashRes.data.success) setData(dashRes.data.data);
      // Patch local store with fresh user data from server
      if (meRes.data.success && meRes.data.data?.user) {
        await updateUser(meRes.data.data.user);
      }
    } catch { } finally {
      setLoading(false); setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleLogout = () => {
    confirmLogout(logoutCurrentUser);
  };

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return t('greeting_morning');
    if (h < 17) return t('greeting_afternoon');
    return t('greeting_evening');
  };

  const schoolCode = data?.school?.code?.toUpperCase();
  const schoolLogoUri = SCHOOL_LOGOS_BY_CODE[schoolCode] || data?.school?.logo_url || SCHOOL_LOGOS[data?.school?.id] || SCHOOL_LOGOS[1];

  if (loading) {
    return (
      <View style={styles.root}>
        <View style={styles.headerBg}>
           <Skeleton width="50%" height={24} style={{marginBottom: 8}} />
           <Skeleton width="30%" height={16} />
        </View>
        <View style={{padding: Spacing.base}}>
          <Skeleton width="40%" height={24} style={{marginBottom: 16, marginTop: 16}} />
          <View style={styles.statsRow}>
            <Skeleton height={80} style={{flex: 1, minWidth: 140, margin: 4}} />
            <Skeleton height={80} style={{flex: 1, minWidth: 140, margin: 4}} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
    >
      {/* Header */}
      <View style={styles.headerBg}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.greeting}>{greeting()}</Text>
            <Text style={styles.userName}>{user?.first_name} {user?.last_name}</Text>
            <Text style={styles.studentId}>{user?.student_id || t('student_label') || 'Student'}</Text>
            {data?.school && (
              <Text style={styles.schoolInfo}>
                {i18n.language.startsWith('fr') ? data.school.name_fr || data.school.name_en : data.school.name_en}
              </Text>
            )}
            {data?.program && (
              <Text style={styles.programInfo}>
                {data.program.level} - {i18n.language.startsWith('fr') ? data.program.name_fr || data.program.name_en : data.program.name_en}
              </Text>
            )}
          </View>
          <View style={styles.headerActions}> 
            {data?.school?.id && (
              <Image
                source={logoSource(schoolLogoUri)}
                style={styles.schoolHeaderLogo}
              />
            )}
            <TouchableOpacity style={styles.bellBtn} onPress={() => navigation.navigate('Notifications')}>
              <Text style={styles.bellIcon}>🔔</Text>
              {data?.unread_notifications > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{data.unread_notifications}</Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
              <Text style={styles.logoutText}>{t('sign_out') || 'Sign out'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Warning Banner for missing School/Program */}
      {(!data?.school || !data?.program) && (
        <View style={styles.warningBanner}>
          <MaterialCommunityIcons name="alert-decagram" size={24} color="#e65100" />
          <View style={styles.warningTextContainer}>
            <Text style={styles.warningTitle}>
              {i18n.language.startsWith('fr') ? 'Profil académique incomplet' : 'Academic Profile Incomplete'}
            </Text>
            <Text style={styles.warningMessage}>
              {i18n.language.startsWith('fr')
                ? 'Veuillez renseigner votre école et filière dans votre profil pour pouvoir soumettre des requêtes.'
                : 'Please select your school and program in your profile settings to submit inquiries.'}
            </Text>
            <TouchableOpacity
              style={styles.warningBtn}
              onPress={() => navigation.navigate('Profile')}
            >
              <Text style={styles.warningBtnText}>
                {i18n.language.startsWith('fr') ? 'Mettre à jour le profil' : 'Update Profile'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Stats */}
      <Text style={styles.sectionTitle}>{t('my_tickets')}</Text>
      <View style={styles.statsRow}>
        <StatCard label={t('total_tickets')}      value={data?.stats?.total       ?? 0} color={colors.primary} styles={styles} colors={colors} />
        <StatCard label={t('pending_tickets')}    value={data?.stats?.pending      ?? 0} color='#e65100' styles={styles} colors={colors} />
        <StatCard label={t('in_progress_tickets')}value={data?.stats?.in_progress  ?? 0} color='#0d47a1' styles={styles} colors={colors} />
        <StatCard label={t('resolved_tickets')}   value={data?.stats?.resolved     ?? 0} color='#1b5e20' styles={styles} colors={colors} />
      </View>

      {/* Quick Actions */}
      <Text style={styles.sectionTitle}>{t('quick_actions') || 'Quick Actions'}</Text>
      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('SubmitTicket')}>
          <Text style={styles.actionIcon}>📝</Text>
          <Text style={styles.actionLabel}>{t('new_ticket')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('MyTickets')}>
          <Text style={styles.actionIcon}>📋</Text>
          <Text style={styles.actionLabel}>{t('my_tickets')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Notifications')}>
          <Text style={styles.actionIcon}>🔔</Text>
          <Text style={styles.actionLabel}>{t('notifications')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Profile')}>
          <Text style={styles.actionIcon}>👤</Text>
          <Text style={styles.actionLabel}>{t('profile')}</Text>
        </TouchableOpacity>
      </View>

      {/* Recent Tickets */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('recent_tickets')}</Text>
        <TouchableOpacity onPress={() => navigation.navigate('MyTickets')}>
          <Text style={styles.viewAll}>{t('view_all')}</Text>
        </TouchableOpacity>
      </View>

      {(!data?.recent_tickets || data.recent_tickets.length === 0) ? (
        <EmptyState 
          iconName="ticket-outline" 
          title={t('no_tickets')} 
          description={t('no_tickets_desc') || "You haven't submitted any tickets yet."} 
          buttonText={t('submit_ticket')} 
          onButtonPress={() => navigation.navigate('SubmitTicket')}
        />
      ) : (
        data.recent_tickets.map((ticket: any) => {
          const sc = colors.status[ticket.status as keyof typeof colors.status] || colors.status.pending;
          return (
            <TouchableOpacity
              key={ticket.id}
              style={styles.ticketCard}
              onPress={() => navigation.navigate('TicketDetail', { ticketId: ticket.id })}
            >
              <View style={styles.ticketHeader}>
                <Text style={styles.ticketNum}>{ticket.ticket_number}</Text>
                <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                  <Text style={[styles.statusText, { color: sc.text }]}>
                    {t('status_' + ticket.status)}
                  </Text>
                </View>
              </View>
              <Text style={styles.ticketTitle} numberOfLines={1}>{ticket.title}</Text>
              <Text style={styles.ticketDept}>
                {i18n.language.startsWith('fr') ? ticket.dept_name_fr || ticket.dept_name_en : ticket.dept_name_en}
              </Text>
              <Text style={styles.ticketDate}>{new Date(ticket.updated_at).toLocaleDateString()}</Text>
            </TouchableOpacity>
          );
        })
      )}
    </ScrollView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  root:         { flex: 1, backgroundColor: colors.bg },
  content:      { paddingBottom: 40 },
  center:       { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerBg:     { backgroundColor: colors.primary, paddingTop: 50, paddingBottom: 28,
                  paddingHorizontal: Spacing.lg, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  greeting:     { color: 'rgba(255,255,255,0.75)', fontSize: Typography.sizes.sm },
  userName:     { color: '#fff', fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, marginTop: 2 },
  studentId:    { color: colors.accent, fontSize: Typography.sizes.sm, marginTop: 2 },
  schoolInfo:   { color: 'rgba(255,255,255,0.9)', fontSize: Typography.sizes.xs, marginTop: 6, fontWeight: Typography.weights.medium },
  programInfo:  { color: 'rgba(255,255,255,0.7)', fontSize: Typography.sizes.xs, marginTop: 2 },
  bellBtn:      { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.15)',
                  alignItems: 'center', justifyContent: 'center' },
  bellIcon:     { fontSize: 20 },
  badge:        { position: 'absolute', top: -4, right: -4, backgroundColor: colors.danger,
                  borderRadius: 10, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  badgeText:    { color: '#fff', fontSize: 10, fontWeight: Typography.weights.bold },
  sectionTitle: { fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold,
                  color: colors.text, marginHorizontal: Spacing.base, marginTop: Spacing.lg, marginBottom: Spacing.sm },
  sectionHeader:{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                  marginRight: Spacing.base },
  viewAll:      { color: colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  statsRow:     { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.sm, gap: 8 },
  statCard:     { flex: 1, minWidth: 140, backgroundColor: colors.card, borderRadius: Radius.md,
                  padding: Spacing.md, borderTopWidth: 3, ...Shadow.sm, margin: 4 },
  statValue:    { fontSize: Typography.sizes.xxl, fontWeight: Typography.weights.black },
  statLabel:    { fontSize: Typography.sizes.xs, color: colors.textSecondary, marginTop: 2 },
  actionsRow:   { flexDirection: 'row', paddingHorizontal: Spacing.sm, gap: 8 },
  actionBtn:    { flex: 1, backgroundColor: colors.card, borderRadius: Radius.md, padding: Spacing.md,
                  alignItems: 'center', ...Shadow.sm, margin: 4 },
  actionIcon:   { fontSize: 26, marginBottom: 6 },
  actionLabel:  { fontSize: Typography.sizes.xs, color: colors.text, textAlign: 'center',
                  fontWeight: Typography.weights.medium },
  ticketCard:   { backgroundColor: colors.card, borderRadius: Radius.md, padding: Spacing.md,
                  marginHorizontal: Spacing.base, marginBottom: 10, ...Shadow.sm },
  ticketHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  ticketNum:    { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: colors.primary },
  statusBadge:  { borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 3 },
  statusText:   { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.semibold },
  ticketTitle:  { fontSize: Typography.sizes.base, fontWeight: Typography.weights.semibold, color: colors.text },
  ticketDept:   { fontSize: Typography.sizes.sm, color: colors.textSecondary, marginTop: 2 },
  ticketDate:   { fontSize: Typography.sizes.xs, color: colors.textLight, marginTop: 4 },
  emptyBox:     { alignItems: 'center', padding: Spacing.xxxl, backgroundColor: colors.card,
                  borderRadius: Radius.lg, margin: Spacing.base, ...Shadow.sm },
  emptyIcon:    { fontSize: 48, marginBottom: Spacing.md },
  emptyText:    { fontSize: Typography.sizes.base, color: colors.textSecondary, marginBottom: Spacing.lg },
  emptyBtn:     { backgroundColor: colors.primary, borderRadius: Radius.md,
                  paddingHorizontal: Spacing.xl, paddingVertical: 12 },
  emptyBtnText: { color: '#fff', fontWeight: Typography.weights.bold },
  headerActions: { alignItems: 'center' },
  schoolHeaderLogo: { width: 72, height: 72, borderRadius: 10, resizeMode: 'cover', marginBottom: 10 },
  logoutBtn: { marginTop: 8, backgroundColor: 'transparent' },
  logoutText: { color: '#fff', fontSize: Typography.sizes.xs },
  warningBanner: {
    flexDirection: 'row',
    backgroundColor: '#fff3e0',
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginHorizontal: Spacing.base,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: '#ffe0b2',
    ...Shadow.sm,
  },
  warningTextContainer: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  warningTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.bold,
    color: '#e65100',
    marginBottom: 2,
  },
  warningMessage: {
    fontSize: Typography.sizes.xs,
    color: '#5d4037',
    lineHeight: 16,
    marginBottom: 8,
  },
  warningBtn: {
    backgroundColor: '#e65100',
    borderRadius: Radius.sm,
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
  },
  warningBtnText: {
    color: '#fff',
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
});
