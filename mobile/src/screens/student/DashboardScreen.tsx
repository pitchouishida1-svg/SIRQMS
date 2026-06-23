import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Image,
  ActivityIndicator, RefreshControl, Alert, Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { confirmLogout, logoutCurrentUser } from '../../services/auth';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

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

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pending:     { bg: '#fff3e0', text: '#e65100' },
  in_progress: { bg: '#e3f2fd', text: '#0d47a1' },
  resolved:    { bg: '#e8f5e9', text: '#1b5e20' },
  rejected:    { bg: '#fce4ec', text: '#880e4f' },
};

const StatCard = ({ label, value, color }: { label: string; value: number; color: string }) => (
  <View style={[styles.statCard, { borderTopColor: color }]}>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

export default function StudentDashboard({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const updateUser = useAuthStore((s) => s.updateUser);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [dashRes, meRes] = await Promise.all([
        api.get('/dashboard/student'),
        api.get('/auth/me'),
      ]);
      if (dashRes.data.success) setData(dashRes.data.data);
      // Patch local store with fresh school_id from server
      if (meRes.data.success && meRes.data.data?.user) {
        await updateUser({ school_id: meRes.data.data.user.school_id });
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

  if (loading) return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      {/* Header */}
      <View style={styles.headerBg}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.greeting}>{greeting()}</Text>
            <Text style={styles.userName}>{user?.first_name} {user?.last_name}</Text>
            <Text style={styles.studentId}>{user?.student_id || t('student_label') || 'Student'}</Text>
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

      {/* Stats */}
      <Text style={styles.sectionTitle}>{t('my_tickets')}</Text>
      <View style={styles.statsRow}>
        <StatCard label={t('total_tickets')}      value={data?.stats?.total       ?? 0} color={Colors.primary} />
        <StatCard label={t('pending_tickets')}    value={data?.stats?.pending      ?? 0} color='#e65100' />
        <StatCard label={t('in_progress_tickets')}value={data?.stats?.in_progress  ?? 0} color='#0d47a1' />
        <StatCard label={t('resolved_tickets')}   value={data?.stats?.resolved     ?? 0} color='#1b5e20' />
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
        <View style={styles.emptyBox}>
          <Text style={styles.emptyIcon}>📭</Text>
          <Text style={styles.emptyText}>{t('no_tickets')}</Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('SubmitTicket')}>
            <Text style={styles.emptyBtnText}>{t('submit_ticket')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        data.recent_tickets.map((ticket: any) => {
          const sc = STATUS_COLORS[ticket.status] || STATUS_COLORS.pending;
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

const styles = StyleSheet.create({
  root:         { flex: 1, backgroundColor: Colors.bg },
  content:      { paddingBottom: 40 },
  center:       { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerBg:     { backgroundColor: Colors.primary, paddingTop: 50, paddingBottom: 28,
                  paddingHorizontal: Spacing.lg, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  greeting:     { color: 'rgba(255,255,255,0.75)', fontSize: Typography.sizes.sm },
  userName:     { color: '#fff', fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, marginTop: 2 },
  studentId:    { color: Colors.accent, fontSize: Typography.sizes.sm, marginTop: 2 },
  bellBtn:      { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.15)',
                  alignItems: 'center', justifyContent: 'center' },
  bellIcon:     { fontSize: 20 },
  badge:        { position: 'absolute', top: -4, right: -4, backgroundColor: Colors.danger,
                  borderRadius: 10, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  badgeText:    { color: '#fff', fontSize: 10, fontWeight: Typography.weights.bold },
  sectionTitle: { fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold,
                  color: Colors.text, marginHorizontal: Spacing.base, marginTop: Spacing.lg, marginBottom: Spacing.sm },
  sectionHeader:{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                  marginRight: Spacing.base },
  viewAll:      { color: Colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  statsRow:     { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.sm, gap: 8 },
  statCard:     { flex: 1, minWidth: 140, backgroundColor: Colors.card, borderRadius: Radius.md,
                  padding: Spacing.md, borderTopWidth: 3, ...Shadow.sm, margin: 4 },
  statValue:    { fontSize: Typography.sizes.xxl, fontWeight: Typography.weights.black },
  statLabel:    { fontSize: Typography.sizes.xs, color: Colors.textSecondary, marginTop: 2 },
  actionsRow:   { flexDirection: 'row', paddingHorizontal: Spacing.sm, gap: 8 },
  actionBtn:    { flex: 1, backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.md,
                  alignItems: 'center', ...Shadow.sm, margin: 4 },
  actionIcon:   { fontSize: 26, marginBottom: 6 },
  actionLabel:  { fontSize: Typography.sizes.xs, color: Colors.text, textAlign: 'center',
                  fontWeight: Typography.weights.medium },
  ticketCard:   { backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.md,
                  marginHorizontal: Spacing.base, marginBottom: 10, ...Shadow.sm },
  ticketHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  ticketNum:    { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: Colors.primary },
  statusBadge:  { borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 3 },
  statusText:   { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.semibold },
  ticketTitle:  { fontSize: Typography.sizes.base, fontWeight: Typography.weights.semibold, color: Colors.text },
  ticketDept:   { fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginTop: 2 },
  ticketDate:   { fontSize: Typography.sizes.xs, color: Colors.textLight, marginTop: 4 },
  emptyBox:     { alignItems: 'center', padding: Spacing.xxxl, backgroundColor: Colors.card,
                  borderRadius: Radius.lg, margin: Spacing.base, ...Shadow.sm },
  emptyIcon:    { fontSize: 48, marginBottom: Spacing.md },
  emptyText:    { fontSize: Typography.sizes.base, color: Colors.textSecondary, marginBottom: Spacing.lg },
  emptyBtn:     { backgroundColor: Colors.primary, borderRadius: Radius.md,
                  paddingHorizontal: Spacing.xl, paddingVertical: 12 },
  emptyBtnText: { color: '#fff', fontWeight: Typography.weights.bold },
  headerActions: { alignItems: 'center' },
  schoolHeaderLogo: { width: 72, height: 72, borderRadius: 10, resizeMode: 'cover', marginBottom: 10 },
  logoutBtn: { marginTop: 8, backgroundColor: 'transparent' },
  logoutText: { color: '#fff', fontSize: Typography.sizes.xs },
});
