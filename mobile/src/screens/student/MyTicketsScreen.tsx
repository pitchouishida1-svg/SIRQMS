import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, RefreshControl, ScrollView,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';
import { formatDate, formatTime, getTicketAge, getPriorityColor, getPriorityLabel } from '../../utils/dateUtils';

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pending:     { bg: '#fff3e0', text: '#e65100' },
  in_progress: { bg: '#e3f2fd', text: '#0d47a1' },
  resolved:    { bg: '#e8f5e9', text: '#1b5e20' },
  rejected:    { bg: '#fce4ec', text: '#880e4f' },
};

export default function MyTicketsScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'priority'>('newest');
  const currentLang = i18n.language || 'en';

  const loadTickets = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const params: any = {};
      if (statusFilter) params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      
      let res = await api.get('/tickets', { params });
      let ticketList = res.data.data.tickets || res.data.data || [];
      
      // Apply sorting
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
  }, [statusFilter, search, sortBy]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadTickets(true);
  };

  const renderItem = ({ item }: { item: any }) => {
    const sc = STATUS_COLORS[item.status] || STATUS_COLORS.pending;
    const priorityColor = getPriorityColor(item.priority);
    const age = getTicketAge(item.created_at, currentLang);
    
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('TicketDetail', { ticketId: item.id })}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ticketNum}>{item.ticket_number}</Text>
            <Text style={styles.ageText}>📅 {age}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
            <Text style={[styles.statusText, { color: sc.text }]}>
              {t(`status_${item.status}`) || item.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
        <Text style={styles.dept}>
          🏢 {currentLang === 'fr' ? item.dept_name_fr : item.dept_name_en}
        </Text>
        
        <View style={styles.cardFooter}>
          <View style={{ flex: 1 }}>
            <Text style={styles.typeText}>
              {item.type === 'complaint' ? `⚠️ ${t('type_complaint') || 'Complaint'}` : `📝 ${t('type_request') || 'Request'}`}
            </Text>
          </View>
          <View style={[styles.priorityBadge, { backgroundColor: priorityColor + '15', borderColor: priorityColor }]}>
            <Text style={[styles.priorityText, { color: priorityColor }]}>
              {getPriorityLabel(item.priority, currentLang)}
            </Text>
          </View>
          <Text style={styles.dateText}>
            {formatDate(item.created_at, currentLang)} {formatTime(item.created_at)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      {/* Header / Search */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← {t('back') || 'Back'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('my_tickets') || 'My Tickets'}</Text>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder={t('search_placeholder') || 'Search by ticket # or title...'}
            placeholderTextColor={Colors.textLight}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {[
            { label: t('all') || 'All', value: '' },
            { label: t('status_pending') || 'Pending', value: 'pending' },
            { label: t('status_in_progress') || 'In Progress', value: 'in_progress' },
            { label: t('status_resolved') || 'Resolved', value: 'resolved' },
            { label: t('status_rejected') || 'Rejected', value: 'rejected' },
          ].map((tab) => (
            <TouchableOpacity
              key={tab.value}
              style={[styles.filterTab, statusFilter === tab.value && styles.filterTabActive]}
              onPress={() => setStatusFilter(tab.value)}
            >
              <Text style={[styles.filterTabText, statusFilter === tab.value && styles.filterTabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Sort Controls */}
      <View style={styles.sortRow}>
        <Text style={styles.sortLabel}>{t('sort_by') || 'Sort by:'}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: Spacing.base }}>
          {[
            { label: t('sort_newest') || '📅 Newest', value: 'newest' },
            { label: t('sort_oldest') || '📅 Oldest', value: 'oldest' },
            { label: t('sort_priority') || '⭐ Priority', value: 'priority' },
          ].map((sort) => (
            <TouchableOpacity
              key={sort.value}
              style={[styles.sortBtn, sortBy === sort.value && styles.sortBtnActive]}
              onPress={() => setSortBy(sort.value as any)}
            >
              <Text style={[styles.sortBtnText, sortBy === sort.value && styles.sortBtnTextActive]}>
                {sort.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>📭</Text>
              <Text style={styles.emptyText}>{t('no_tickets') || 'No tickets found'}</Text>
              <TouchableOpacity style={styles.submitBtn} onPress={() => navigation.navigate('SubmitTicket')}>
                <Text style={styles.submitBtnText}>{t('submit_new_ticket') || 'Submit New Ticket'}</Text>
              </TouchableOpacity>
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
  headerTitle: { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: Spacing.md },
  searchRow:   { flexDirection: 'row', gap: 8 },
  searchInput: { flex: 1, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: 8, fontSize: Typography.sizes.sm, color: Colors.text },
  filterRow:   { backgroundColor: Colors.card, borderBottomWidth: 1, borderColor: Colors.border },
  filterScroll:{ paddingHorizontal: Spacing.sm, paddingVertical: Spacing.sm, gap: 6 },
  filterTab:   { paddingHorizontal: 16, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border },
  filterTabActive:{ backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterTabText:{ fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.medium },
  filterTabTextActive:{ color: '#fff', fontWeight: Typography.weights.semibold },
  sortRow:     { backgroundColor: Colors.card, borderBottomWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm, flexDirection: 'row', alignItems: 'center', gap: 8 },
  sortLabel:   { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold, color: Colors.text, marginRight: 6 },
  sortBtn:     { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border },
  sortBtnActive:{ backgroundColor: Colors.accent, borderColor: Colors.accent },
  sortBtnText: { fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.medium },
  sortBtnTextActive:{ color: '#fff', fontWeight: Typography.weights.semibold },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list:        { padding: Spacing.base, paddingBottom: 40 },
  card:        { backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.md, marginBottom: 12, ...Shadow.sm },
  cardHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  ticketNum:   { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: Colors.primary },
  ageText:     { fontSize: Typography.sizes.xs, color: Colors.textSecondary, marginTop: 2 },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 3 },
  statusText:  { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.semibold },
  title:       { fontSize: Typography.sizes.base, fontWeight: Typography.weights.semibold, color: Colors.text, marginBottom: 4 },
  dept:        { fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.md },
  cardFooter:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderColor: Colors.border, paddingTop: Spacing.sm, gap: 8 },
  typeText:    { fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.semibold },
  priorityBadge:{ borderRadius: Radius.full, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1 },
  priorityText:{ fontSize: Typography.sizes.xs, fontWeight: Typography.weights.semibold },
  dateText:    { fontSize: Typography.sizes.xs, color: Colors.textLight },
  emptyBox:    { alignItems: 'center', padding: Spacing.xxxl, marginTop: 40 },
  emptyIcon:   { fontSize: 64, marginBottom: Spacing.md },
  emptyText:   { fontSize: Typography.sizes.base, color: Colors.textSecondary, marginBottom: Spacing.xl },
  submitBtn:   { backgroundColor: Colors.primary, borderRadius: Radius.md, paddingHorizontal: Spacing.xl, paddingVertical: 12 },
  submitBtnText:{ color: '#fff', fontWeight: Typography.weights.bold },
});
