import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet,
  RefreshControl, ScrollView
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useTheme, Typography, Spacing, Radius, Shadow } from '../../theme';
import { formatDate, formatTime, getTicketAge, getPriorityColor, getPriorityLabel } from '../../utils/dateUtils';
import { Skeleton } from '../../components/Skeleton';
import { EmptyState } from '../../components/EmptyState';

export default function StaffInboxScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'priority'>('newest');

  const { colors } = useTheme();
  const styles = getStyles(colors);

  const loadTickets = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const params: any = {};
      if (statusFilter) params.status = statusFilter;
      if (typeFilter) params.type = typeFilter;
      if (search.trim()) params.search = search.trim();

      let res = await api.get('/tickets', { params });
      let ticketList = res.data.data.tickets || res.data.data || [];
      
      ticketList = sortTickets(ticketList, sortBy);
      
      setTickets(ticketList);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const sortTickets = (items: any[], order: 'newest' | 'oldest' | 'priority') => {
    const sorted = [...items];
    
    if (order === 'newest') {
      return sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    if (order === 'oldest') {
      return sorted.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    }
    if (order === 'priority') {
      const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
      return sorted.sort((a, b) => (priorityOrder[a.priority as keyof typeof priorityOrder] ?? 2) - (priorityOrder[b.priority as keyof typeof priorityOrder] ?? 2));
    }
    
    return sorted;
  };

  useEffect(() => {
    loadTickets();
  }, [statusFilter, typeFilter, search, sortBy]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadTickets(true);
  };

  const renderItem = ({ item }: { item: any }) => {
    const sc = colors.status[item.status as keyof typeof colors.status] || colors.status.pending;
    const priorityColor = getPriorityColor(item.priority);
    const age = getTicketAge(item.created_at, i18n.language.startsWith('fr') ? 'fr' : 'en');
    
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('StaffTicketDetail', { ticketId: item.id })}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ticketNum}>{item.ticket_number}</Text>
            <Text style={styles.ageText}>📅 {age}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
            <Text style={[styles.statusText, { color: sc.text }]}>
              {t('status_' + item.status).toUpperCase()}
            </Text>
          </View>
        </View>

        <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
        <Text style={styles.studentName}>{t('student_label_inbox')} {item.first_name} {item.last_name}</Text>
        <Text style={styles.dept}>{t('dept_label_inbox')} {i18n.language.startsWith('fr') ? (item.dept_name_fr || item.dept_name_en) : item.dept_name_en}</Text>

        <View style={styles.cardFooter}>
          <View style={{ flex: 1 }}>
            <Text style={styles.typeText}>
              {item.type === 'complaint' ? `⚠️ ${t('type_complaint')}` : `📝 ${t('type_request')}`}
            </Text>
          </View>
          <View style={[styles.priorityBadge, { backgroundColor: priorityColor + '15', borderColor: priorityColor }]}>
            <Text style={[styles.priorityText, { color: priorityColor }]}>
              {t('priority_' + item.priority)}
            </Text>
          </View>
          <Text style={styles.dateText}>
            {formatDate(item.created_at, i18n.language.startsWith('fr') ? 'fr' : 'en')} {formatTime(item.created_at)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      {/* Header Search */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>{t('back_to_dashboard')}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('dept_ticket_inbox')}</Text>
        <TextInput
          style={styles.searchInput}
          placeholder={t('search_inbox')}
          placeholderTextColor={colors.textLight}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Filters Bar */}
      <View style={styles.filtersBar}>
        <View style={styles.filterSection}>
          <Text style={styles.filterLabel}>{t('status_filter')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {[
              { label: t('all'), value: '' },
              { label: t('status_pending'), value: 'pending' },
              { label: t('status_in_progress'), value: 'in_progress' },
              { label: t('status_resolved'), value: 'resolved' },
              { label: t('status_rejected'), value: 'rejected' },
            ].map((st) => (
              <TouchableOpacity
                key={st.value}
                style={[styles.filterChip, statusFilter === st.value && styles.filterChipActive]}
                onPress={() => setStatusFilter(st.value)}
              >
                <Text style={[styles.filterChipText, statusFilter === st.value && styles.filterChipTextActive]}>
                  {st.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={[styles.filterSection, { borderTopWidth: 1, borderColor: colors.border, paddingTop: 6, marginTop: 6 }]}>
          <Text style={styles.filterLabel}>{t('type_filter')}</Text>
          <View style={styles.typeFilterRow}>
            {[
              { label: t('all_types'), value: '' },
              { label: t('requests'), value: 'request' },
              { label: t('complaints'), value: 'complaint' },
            ].map((ty) => (
              <TouchableOpacity
                key={ty.value}
                style={[styles.filterChip, typeFilter === ty.value && styles.filterChipActive]}
                onPress={() => setTypeFilter(ty.value)}
              >
                <Text style={[styles.filterChipText, typeFilter === ty.value && styles.filterChipTextActive]}>
                  {ty.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.filterSection, { borderTopWidth: 1, borderColor: colors.border, paddingTop: 6, marginTop: 6 }]}>
          <Text style={styles.filterLabel}>{t('sort_filter')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {[
              { label: t('sort_newest'), value: 'newest' },
              { label: t('sort_oldest'), value: 'oldest' },
              { label: t('sort_priority'), value: 'priority' },
            ].map((sort) => (
              <TouchableOpacity
                key={sort.value}
                style={[styles.filterChip, sortBy === sort.value && styles.filterChipActive]}
                onPress={() => setSortBy(sort.value as any)}
              >
                <Text style={[styles.filterChipText, sortBy === sort.value && styles.filterChipTextActive]}>
                  {sort.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.list}>
          <Skeleton height={140} style={{ marginBottom: 12 }} />
          <Skeleton height={140} style={{ marginBottom: 12 }} />
          <Skeleton height={140} style={{ marginBottom: 12 }} />
          <Skeleton height={140} style={{ marginBottom: 12 }} />
        </View>
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
          ListEmptyComponent={
            <EmptyState
              iconName="inbox-outline"
              title={t('no_dept_tickets')}
              description=""
            />
          }
        />
      )}
    </View>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  root:        { flex: 1, backgroundColor: colors.bg },
  header:      { backgroundColor: colors.card, paddingHorizontal: Spacing.base, paddingTop: 40, paddingBottom: Spacing.md, ...Shadow.sm },
  backBtn:     { marginBottom: Spacing.xs },
  backText:    { color: colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  headerTitle: { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: colors.text, marginBottom: Spacing.md },
  searchInput: { backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: 8, fontSize: Typography.sizes.sm, color: colors.text },
  filtersBar:  { backgroundColor: colors.card, padding: Spacing.md, borderBottomWidth: 1, borderColor: colors.border, ...Shadow.sm },
  filterSection:{ flexDirection: 'row', alignItems: 'center' },
  filterLabel: { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: colors.textSecondary, width: 60 },
  filterScroll:{ gap: 6 },
  typeFilterRow:{ flexDirection: 'row', gap: 6 },
  filterChip:  { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border },
  filterChipActive:{ backgroundColor: colors.primary, borderColor: colors.primary },
  filterChipText:{ fontSize: 11, color: colors.textSecondary, fontWeight: Typography.weights.medium },
  filterChipTextActive:{ color: '#fff', fontWeight: Typography.weights.semibold },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list:        { padding: Spacing.base, paddingBottom: 40 },
  card:        { backgroundColor: colors.card, borderRadius: Radius.md, padding: Spacing.md, marginBottom: 12, ...Shadow.sm },
  cardHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  ticketNum:   { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: colors.primary },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 3 },
  statusText:  { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.semibold },
  title:       { fontSize: Typography.sizes.base, fontWeight: Typography.weights.semibold, color: colors.text, marginBottom: 4 },
  studentName: { fontSize: Typography.sizes.sm, color: colors.textSecondary, marginBottom: 2 },
  dept:        { fontSize: Typography.sizes.sm, color: colors.textLight, marginBottom: Spacing.md },
  cardFooter:  { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderColor: colors.border, paddingTop: Spacing.sm },
  typeText:    { fontSize: Typography.sizes.xs, color: colors.textSecondary, fontWeight: Typography.weights.semibold },
  priorityBadge:{ borderRadius: Radius.full, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1 },
  priorityText:{ fontSize: Typography.sizes.xs, fontWeight: Typography.weights.semibold },
  ageText:     { fontSize: Typography.sizes.xs, color: colors.textSecondary, marginTop: 2 },
  dateText:    { fontSize: Typography.sizes.xs, color: colors.textLight },
});
