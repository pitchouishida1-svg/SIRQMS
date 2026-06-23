import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, RefreshControl, Animated, Dimensions, Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

const { width } = Dimensions.get('window');

// ── Notification type → icon + accent colour mapping ──────────────────────────
const TYPE_META: Record<string, { icon: string; color: string; bg: string }> = {
  ticket_created:  { icon: '🎫', color: '#1565c0', bg: '#e3f2fd' },
  status_update:   { icon: '🔄', color: '#e65100', bg: '#fff3e0' },
  new_message:     { icon: '💬', color: '#2e7d32', bg: '#e8f5e9' },
  assigned:        { icon: '👤', color: '#6a1b9a', bg: '#f3e5f5' },
  reminder:        { icon: '⏰', color: '#c62828', bg: '#fce4ec' },
  default:         { icon: '🔔', color: Colors.primary, bg: Colors.brandLight },
};

const getMeta = (type: string) => TYPE_META[type] || TYPE_META.default;

// ── Relative timestamp helper ─────────────────────────────────────────────────
const timeAgo = (dateStr: string, t: any, currentLang: string): string => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return currentLang === 'fr' ? "À l'instant" : 'Just now';
  if (mins < 60) return currentLang === 'fr' ? `Il y a ${mins} min` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return currentLang === 'fr' ? `Il y a ${hrs} h` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return currentLang === 'fr' ? `Il y a ${days} j` : `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
};

// ── Animated notification card ────────────────────────────────────────────────
const NotificationCard = React.memo(({
  item, currentLang, t, onPress, onDismiss,
}: {
  item: any; currentLang: string; t: any;
  onPress: (n: any) => void; onDismiss: (n: any) => void;
}) => {
  const meta = getMeta(item.type);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePress = useCallback(() => {
    // Animate out then dismiss
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: width, duration: 300, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 0.9, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      onPress(item);
      onDismiss(item);
    });
  }, [item]);

  const title = currentLang === 'fr' ? item.title_fr : item.title_en;
  const message = currentLang === 'fr' ? item.message_fr : item.message_en;
  const isUnread = !item.is_read;

  return (
    <Animated.View style={[
      { opacity: fadeAnim, transform: [{ translateX: slideAnim }, { scale: scaleAnim }] },
    ]}>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handlePress}
        style={[styles.card, isUnread && styles.cardUnread]}
      >
        {/* Left icon circle */}
        <View style={[styles.iconCircle, { backgroundColor: meta.bg }]}>
          <Text style={styles.iconEmoji}>{meta.icon}</Text>
        </View>

        {/* Content */}
        <View style={styles.cardContent}>
          <View style={styles.cardTopRow}>
            <Text style={[styles.cardTitle, isUnread && styles.cardTitleUnread]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.cardTime}>{timeAgo(item.created_at, t, currentLang)}</Text>
          </View>
          <Text style={styles.cardMessage} numberOfLines={2}>{message}</Text>
          {item.ticket_number && (
            <View style={styles.ticketBadge}>
              <Text style={styles.ticketBadgeText}>{item.ticket_number}</Text>
            </View>
          )}
        </View>

        {/* Unread indicator */}
        {isUnread && <View style={styles.unreadDot} />}
      </TouchableOpacity>
    </Animated.View>
  );
});

// ── Main screen ───────────────────────────────────────────────────────────────
export default function NotificationsScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const currentLang = i18n.language || 'en';

  const loadNotifications = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const res = await api.get('/notifications');
      if (res.data.success) {
        setNotifications(res.data.data.notifications || res.data.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadNotifications(); }, []);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadNotifications(true);
  }, []);

  // ── Mark all read & clear ─────────────────────────────────────────────────
  const handleMarkAllRead = useCallback(async () => {
    try {
      const res = await api.put('/notifications/read-all');
      if (res.data.success) {
        // Remove all notifications that were unread (they "disappear")
        setNotifications(prev => prev.filter(n => n.is_read));
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  // ── Single notification: mark read & remove from list ─────────────────────
  const handleNotificationPress = useCallback(async (notif: any) => {
    if (!notif.is_read) {
      try {
        await api.put(`/notifications/${notif.id}/read`);
      } catch (e) {
        console.error(e);
      }
    }
    if (notif.ticket_id) {
      navigation.navigate('TicketDetail', { ticketId: notif.ticket_id });
    }
  }, [navigation]);

  const handleDismiss = useCallback((notif: any) => {
    setNotifications(prev => prev.filter(n => n.id !== notif.id));
  }, []);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <View style={styles.root}>
      {/* ── Premium header ───────────────────────────────────────────────── */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('notifications') || 'Notifications'}</Text>
          <View style={styles.backBtn} />
        </View>

        {/* Subtitle & action row */}
        <View style={styles.headerSubRow}>
          <View style={styles.unreadBadgeRow}>
            {unreadCount > 0 ? (
              <>
                <View style={styles.unreadCountBadge}>
                  <Text style={styles.unreadCountText}>{unreadCount}</Text>
                </View>
                <Text style={styles.headerSubtitle}>{t('unread')}</Text>
              </>
            ) : (
              <Text style={styles.headerSubtitle}>{t('all_caught_up')}</Text>
            )}
          </View>
          {unreadCount > 0 && (
            <TouchableOpacity style={styles.markAllBtn} onPress={handleMarkAllRead}>
              <Text style={styles.markAllText}>{t('clear_all')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ── List ──────────────────────────────────────────────────────────── */}
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>{t('loading')}</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <NotificationCard
              item={item}
              currentLang={currentLang}
              t={t}
              onPress={handleNotificationPress}
              onDismiss={handleDismiss}
            />
          )}
          contentContainerStyle={[
            styles.list,
            notifications.length === 0 && styles.listEmpty,
          ]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Text style={styles.emptyIcon}>🔔</Text>
              </View>
              <Text style={styles.emptyTitle}>{t('no_notifications')}</Text>
              <Text style={styles.emptyText}>
                {t('notif_empty_text')}
              </Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.goBack()}>
                <Text style={styles.emptyBtnText}>{t('back_to_dashboard_btn')}</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.bg,
  },

  // ── Header ────────────────────────────────────────────────────────────────
  header: {
    backgroundColor: Colors.primary,
    paddingTop: Platform.OS === 'web' ? 20 : 54,
    paddingBottom: 24,
    paddingHorizontal: Spacing.lg,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    ...Shadow.lg,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: {
    color: '#fff',
    fontSize: 20,
    fontWeight: Typography.weights.bold,
  },
  headerTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: '#fff',
    letterSpacing: 0.3,
  },
  headerSubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unreadBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unreadCountBadge: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    minWidth: 28,
    alignItems: 'center',
  },
  unreadCountText: {
    color: Colors.primaryDark,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.black,
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
  },
  markAllBtn: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: Radius.full,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  markAllText: {
    color: '#fff',
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    letterSpacing: 0.5,
  },

  // ── List ──────────────────────────────────────────────────────────────────
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: Typography.sizes.sm,
  },
  list: {
    padding: Spacing.base,
    paddingTop: 20,
  },
  listEmpty: {
    flex: 1,
    justifyContent: 'center',
  },

  // ── Notification card ─────────────────────────────────────────────────────
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  cardUnread: {
    borderColor: Colors.primaryLight,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
    backgroundColor: '#fafbff',
    ...Shadow.md,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  iconEmoji: {
    fontSize: 22,
  },
  cardContent: {
    flex: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    flex: 1,
    marginRight: 8,
  },
  cardTitleUnread: {
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  cardTime: {
    fontSize: Typography.sizes.xs,
    color: Colors.textLight,
    fontWeight: Typography.weights.medium,
  },
  cardMessage: {
    fontSize: Typography.sizes.sm,
    color: Colors.text,
    lineHeight: 19,
    marginBottom: 6,
  },
  ticketBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.brandLight,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  ticketBadgeText: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.brandBlue,
    letterSpacing: 0.5,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
    marginLeft: 8,
  },

  // ── Empty state ───────────────────────────────────────────────────────────
  emptyBox: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  emptyIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.brandLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  emptyIcon: {
    fontSize: 48,
  },
  emptyTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 28,
  },
  emptyBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.full,
    paddingHorizontal: 28,
    paddingVertical: 14,
    ...Shadow.md,
  },
  emptyBtnText: {
    color: '#fff',
    fontWeight: Typography.weights.bold,
    fontSize: Typography.sizes.sm,
  },
});
