import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Linking, Modal
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api, { BASE_URL } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pending:     { bg: '#fff3e0', text: '#e65100' },
  in_progress: { bg: '#e3f2fd', text: '#0d47a1' },
  resolved:    { bg: '#e8f5e9', text: '#1b5e20' },
  rejected:    { bg: '#fce4ec', text: '#880e4f' },
};

export default function StaffTicketDetailScreen({ route, navigation }: any) {
  const { ticketId } = route.params;
  const currentUser = useAuthStore((s) => s.user);
  const { t, i18n } = useTranslation();
  const isFr = i18n.language.startsWith('fr');

  const [ticket, setTicket] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [isInternal, setIsInternal] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [statusToUpdate, setStatusToUpdate] = useState('');
  const [statusNote, setStatusNote] = useState('');

  const scrollRef = useRef<ScrollView>(null);
  const lastMsgIdRef = useRef<number>(0);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadTicket = async () => {
    try {
      const res = await api.get(`/tickets/${ticketId}`);
      if (res.data.success) {
        const tk = res.data.data.ticket || res.data.data;
        setTicket(tk);
        const msgs: any[] = tk.messages || [];
        setMessages(msgs);
        if (msgs.length > 0) lastMsgIdRef.current = msgs[msgs.length - 1].id;
      }
    } catch (e: any) {
      Alert.alert(t('error'), e.response?.data?.message || t('err_server'));
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  // Lightweight poll — only check for new messages
  const pollMessages = useCallback(async () => {
    try {
      const res = await api.get(`/tickets/${ticketId}`);
      if (res.data.success) {
        const fresh: any[] = (res.data.data.ticket || res.data.data).messages || [];
        if (fresh.length > 0 && fresh[fresh.length - 1].id !== lastMsgIdRef.current) {
          setMessages(fresh);
          lastMsgIdRef.current = fresh[fresh.length - 1].id;
          setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
        }
      }
    } catch (_) {}
  }, [ticketId]);

  useEffect(() => {
    loadTicket();
  }, [ticketId]);

  // Start polling on mount, stop on unmount
  useEffect(() => {
    pollingRef.current = setInterval(pollMessages, 4000);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [pollMessages]);

  const handleSendReply = async () => {
    if (!reply.trim()) return;
    setSending(true);
    // Optimistically append the message immediately
    const optimistic = {
      id: Date.now(),
      sender_id: currentUser?.id,
      sender_name: `${currentUser?.first_name} ${currentUser?.last_name}`,
      sender_role: 'staff',
      message: reply.trim(),
      created_at: new Date().toISOString(),
      is_internal: isInternal ? 1 : 0,
    };
    setMessages((prev) => [...prev, optimistic]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    const sentText = reply.trim();
    const wasInternal = isInternal;
    setReply('');
    setIsInternal(false);
    try {
      const res = await api.post(`/tickets/${ticketId}/messages`, {
        message: sentText,
        is_internal: wasInternal ? 1 : 0,
      });
      if (res.data.success) {
        await pollMessages();
      }
    } catch (e: any) {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setReply(sentText);
      setIsInternal(wasInternal);
      Alert.alert(t('error'), e.response?.data?.message || t('err_server'));
    } finally {
      setSending(false);
    }
  };

  const handleUpdateStatus = (newStatus: string) => {
    setStatusToUpdate(newStatus);
    setStatusNote('');
    setShowStatusModal(true);
  };

  const submitStatusUpdate = async () => {
    setShowStatusModal(false);
    setStatusLoading(true);
    try {
      const res = await api.put(`/tickets/${ticketId}/status`, {
        status: statusToUpdate,
        message: statusNote.trim() || `Status updated to ${statusToUpdate}`
      });
      if (res.data.success) {
        Alert.alert(t('success'), t('ticket_status') + ' ' + t('ticket_updated'));
        await loadTicket();
      }
    } catch (e: any) {
      Alert.alert(t('error'), e.response?.data?.message || t('err_server'));
    } finally {
      setStatusLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!ticket) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{t('ticket_not_found')}</Text>
      </View>
    );
  }

  const sc = STATUS_COLORS[ticket.status] || STATUS_COLORS.pending;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header */}
      <View style={styles.cardHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← {t('inbox')}</Text>
        </TouchableOpacity>
        <View style={styles.titleRow}>
          <Text style={styles.ticketNum}>{ticket.ticket_number}</Text>
          <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
            <Text style={[styles.statusText, { color: sc.text }]}>
              {t('status_' + ticket.status).toUpperCase()}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}>
        {/* Ticket Summary Card */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{ticket.title}</Text>
          <Text style={styles.summaryDept}>🏢 {t('category_colon')} {isFr ? (ticket.cat_name_fr || ticket.cat_name_en) : ticket.cat_name_en}</Text>
          <Text style={styles.summaryDesc}>{ticket.description}</Text>

          {/* Student Profile Info */}
          <View style={styles.studentDetailsBox}>
            <Text style={styles.sectionHeading}>{t('student_information')}</Text>
            <Text style={styles.detailText}>👤 {t('name')}: {ticket.student_name}</Text>
            <Text style={styles.detailText}>✉️ {t('email')}: {ticket.student_email}</Text>
            <Text style={styles.detailText}>🆔 {t('student_id')}: {ticket.student_id || 'N/A'}</Text>
          </View>

          {/* Attachments */}
          {ticket.attachments && ticket.attachments.length > 0 && (
            <View style={styles.attachmentsSection}>
              <Text style={styles.sectionHeading}>{t('student_attachments')}</Text>
              {ticket.attachments.map((att: any) => (
                <TouchableOpacity
                  key={att.id}
                  style={styles.attachmentChip}
                  onPress={() => {
                    const rootUrl = BASE_URL.replace('/api', '');
                    const url = `${rootUrl}/${att.file_path}`;
                    Linking.openURL(url).catch((err) => Alert.alert(t('error'), isFr ? 'Impossible d\'ouvrir l\'URL du fichier' : 'Cannot open file URL'));
                  }}
                >
                  <Text style={styles.attachmentText} numberOfLines={1}>
                    📎 {att.file_name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Change Status Action Shelf */}
        <Text style={styles.threadHeading}>{t('actions')}</Text>
        <View style={styles.statusActionShelf}>
          {statusLoading ? (
            <ActivityIndicator color={Colors.primary} />
          ) : (
            <View style={styles.statusBtnsRow}>
              {ticket.status !== 'in_progress' && ticket.status !== 'resolved' && ticket.status !== 'rejected' && (
                <TouchableOpacity style={[styles.statusBtn, { backgroundColor: '#e3f2fd' }]} onPress={() => handleUpdateStatus('in_progress')}>
                  <Text style={[styles.statusBtnText, { color: '#0d47a1' }]}>{t('status_in_progress')}</Text>
                </TouchableOpacity>
              )}
              {ticket.status !== 'resolved' && ticket.status !== 'rejected' && (
                <>
                  <TouchableOpacity style={[styles.statusBtn, { backgroundColor: '#e8f5e9' }]} onPress={() => handleUpdateStatus('resolved')}>
                    <Text style={[styles.statusBtnText, { color: '#1b5e20' }]}>{t('status_resolved')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.statusBtn, { backgroundColor: '#fce4ec' }]} onPress={() => handleUpdateStatus('rejected')}>
                    <Text style={[styles.statusBtnText, { color: '#880e4f' }]}>{t('status_rejected')}</Text>
                  </TouchableOpacity>
                </>
              )}
              {(ticket.status === 'resolved' || ticket.status === 'rejected') && (
                <Text style={styles.closedInfoText}>{t('ticket_closed_info')}</Text>
              )}
            </View>
          )}
        </View>

        {/* Message Thread */}
        <Text style={styles.threadHeading}>{t('communication_thread')}</Text>
        {messages.length === 0 ? (
          <Text style={styles.emptyThreadText}>{t('no_conversation')}</Text>
        ) : (
          messages.map((msg: any) => {
            const isMe = msg.sender_id === currentUser?.id;
            const isNote = msg.is_internal === 1 || msg.is_internal === true;
            return (
              <View
                key={msg.id}
                style={[
                  styles.messageBubble,
                  isMe ? styles.messageBubbleMe : styles.messageBubbleOther,
                  isNote && styles.messageBubbleNote
                ]}
              >
                <View style={styles.bubbleHeader}>
                  <Text style={[styles.bubbleSender, isMe && { color: Colors.accent }]}>
                    {isMe ? t('you') : msg.sender_name} {isNote && ` ${t('internal_note_caps')}`}
                  </Text>
                  <Text style={styles.bubbleRole}>
                    {isMe ? 'Staff' : msg.sender_role?.toUpperCase()}
                  </Text>
                </View>
                <Text style={[styles.bubbleText, isMe && { color: '#fff' }]}>{msg.message}</Text>
                <Text style={[styles.bubbleTime, isMe && { color: 'rgba(255,255,255,0.7)' }]}>
                  {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Input Tray */}
      {ticket.status !== 'resolved' && ticket.status !== 'rejected' && (
        <View style={styles.inputTrayContainer}>
          {/* Internal Note Toggle */}
          <View style={styles.toggleRow}>
            <TouchableOpacity
              style={[styles.noteToggleBtn, !isInternal && styles.noteToggleBtnActive]}
              onPress={() => setIsInternal(false)}
            >
              <Text style={[styles.noteToggleText, !isInternal && styles.noteToggleTextActive]}>{t('send_message')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.noteToggleBtn, isInternal && styles.noteToggleBtnActiveNote]}
              onPress={() => setIsInternal(true)}
            >
              <Text style={[styles.noteToggleText, isInternal && styles.noteToggleTextActive]}>🔒 {t('internal_note')}</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.inputTray}>
            <TextInput
              style={styles.chatInput}
              value={reply}
              onChangeText={setReply}
              placeholder={isInternal ? t('write_message') : t('type_your_message')}
              placeholderTextColor={Colors.textLight}
              multiline
            />
            <TouchableOpacity style={styles.sendBtn} onPress={handleSendReply} disabled={sending || !reply.trim()}>
              {sending ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.sendBtnText}>{t('send')}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}

      <Modal
        visible={showStatusModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowStatusModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('status_update_title', { status: t('status_' + statusToUpdate).toUpperCase() })}</Text>
            <Text style={styles.modalLabel}>{t('status_update_label')}</Text>
            <TextInput
              style={styles.modalInput}
              value={statusNote}
              onChangeText={setStatusNote}
              placeholder={t('status_update_placeholder')}
              placeholderTextColor={Colors.textLight}
              multiline
              numberOfLines={4}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnCancel]}
                onPress={() => setShowStatusModal(false)}
              >
                <Text style={styles.modalBtnTextCancel}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnConfirm]}
                onPress={submitStatusUpdate}
              >
                <Text style={styles.modalBtnTextConfirm}>{t('confirm')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: Colors.bg },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText:   { color: Colors.danger, fontSize: Typography.sizes.base, fontWeight: Typography.weights.bold },
  cardHeader:  { backgroundColor: Colors.card, paddingHorizontal: Spacing.base, paddingTop: 40, paddingBottom: Spacing.sm, borderBottomWidth: 1, borderColor: Colors.border, ...Shadow.sm },
  backBtn:     { marginBottom: Spacing.xs },
  backText:    { color: Colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  titleRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ticketNum:   { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.primary },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: 12, paddingVertical: 4 },
  statusText:  { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  scroll:      { padding: Spacing.base, paddingBottom: 30 },
  summaryCard: { backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.md, ...Shadow.sm, marginBottom: Spacing.lg },
  summaryTitle:{ fontSize: Typography.sizes.base, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: 4 },
  summaryDept: { fontSize: Typography.sizes.sm, color: Colors.primary, fontWeight: Typography.weights.semibold, marginBottom: Spacing.sm },
  summaryDesc: { fontSize: Typography.sizes.base, color: Colors.text, lineHeight: 20, marginBottom: Spacing.md },
  studentDetailsBox:{ backgroundColor: Colors.inputBg, borderLeftWidth: 3, borderLeftColor: Colors.primary, padding: Spacing.md, borderRadius: Radius.sm, marginVertical: Spacing.sm },
  sectionHeading:{ fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: Colors.textSecondary, marginBottom: 6 },
  detailText:  { fontSize: Typography.sizes.sm, color: Colors.text, marginBottom: 4 },
  attachmentsSection:{ marginTop: Spacing.md, borderTopWidth: 1, borderColor: Colors.border, paddingTop: Spacing.md },
  attachmentChip:{ backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.sm, marginBottom: 6, flexDirection: 'row', alignItems: 'center' },
  attachmentText:{ fontSize: Typography.sizes.xs, color: Colors.primary, fontWeight: Typography.weights.medium, flex: 1 },
  threadHeading:{ fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: Colors.textSecondary, marginBottom: Spacing.sm },
  statusActionShelf:{ backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.md, ...Shadow.sm, marginBottom: Spacing.lg },
  statusBtnsRow:{ flexDirection: 'row', gap: 8, justifyContent: 'space-around', flexWrap: 'wrap' },
  statusBtn:   { flex: 1, minWidth: 100, paddingVertical: 10, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  statusBtnText:{ fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  closedInfoText:{ fontSize: Typography.sizes.sm, color: Colors.textSecondary, fontStyle: 'italic' },
  emptyThreadText:{ textAlign: 'center', color: Colors.textLight, fontSize: Typography.sizes.sm, padding: Spacing.xl },
  messageBubble:{ borderRadius: Radius.lg, padding: Spacing.md, marginBottom: 12, maxWidth: '80%', ...Shadow.sm },
  messageBubbleMe:{ backgroundColor: Colors.primary, alignSelf: 'flex-end', borderBottomRightRadius: 2 },
  messageBubbleOther:{ backgroundColor: Colors.card, alignSelf: 'flex-start', borderBottomLeftRadius: 2, borderWidth: 1, borderColor: Colors.border },
  messageBubbleNote:{ backgroundColor: '#fffde7', borderColor: '#fbc02d', borderWidth: 1, alignSelf: 'center', borderRadius: Radius.md },
  bubbleHeader:{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4, width: '100%', gap: 10 },
  bubbleSender:{ fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: Colors.primary },
  bubbleRole:  { fontSize: 9, fontWeight: Typography.weights.semibold, color: Colors.textLight },
  bubbleText:  { fontSize: Typography.sizes.sm, color: Colors.text, lineHeight: 18 },
  bubbleTime:  { fontSize: 9, color: Colors.textLight, alignSelf: 'flex-end', marginTop: 4 },
  inputTrayContainer:{ backgroundColor: Colors.card, borderTopWidth: 1, borderColor: Colors.border },
  toggleRow:   { flexDirection: 'row', borderBottomWidth: 1, borderColor: Colors.border, padding: 4 },
  noteToggleBtn:{ flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radius.sm },
  noteToggleBtnActive:{ backgroundColor: Colors.inputBg },
  noteToggleBtnActiveNote:{ backgroundColor: '#fffde7' },
  noteToggleText:{ fontSize: 11, fontWeight: Typography.weights.bold, color: Colors.textSecondary },
  noteToggleTextActive:{ color: Colors.primary },
  inputTray:   { flexDirection: 'row', paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm, alignItems: 'center' },
  chatInput:   { flex: 1, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.full, paddingHorizontal: Spacing.md, paddingVertical: 10, fontSize: Typography.sizes.sm, color: Colors.text, maxHeight: 80 },
  sendBtn:     { backgroundColor: Colors.primary, borderRadius: Radius.full, paddingHorizontal: Spacing.lg, paddingVertical: 10, marginLeft: Spacing.sm },
  sendBtnText: { color: '#fff', fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: Spacing.lg },
  modalContent: { backgroundColor: Colors.card, borderRadius: Radius.lg, padding: Spacing.lg, width: '100%', maxWidth: 400, ...Shadow.md },
  modalTitle:   { fontSize: Typography.sizes.base, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: Spacing.sm },
  modalLabel:   { fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.md },
  modalInput:   { backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md, fontSize: Typography.sizes.sm, color: Colors.text, height: 100, textAlignVertical: 'top', marginBottom: Spacing.lg },
  modalBtns:    { flexDirection: 'row', gap: 12, justifyContent: 'flex-end' },
  modalBtn:     { paddingHorizontal: 16, paddingVertical: 10, borderRadius: Radius.md, minWidth: 80, alignItems: 'center' },
  modalBtnCancel:{ backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border },
  modalBtnConfirm:{ backgroundColor: Colors.primary },
  modalBtnTextCancel:{ color: Colors.textSecondary, fontWeight: Typography.weights.semibold, fontSize: Typography.sizes.sm },
  modalBtnTextConfirm:{ color: '#fff', fontWeight: Typography.weights.bold, fontSize: Typography.sizes.sm },
});
