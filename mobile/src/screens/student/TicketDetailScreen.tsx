import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Linking
} from 'react-native';
import { useTranslation } from 'react-i18next';
import api, { BASE_URL } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';
import * as DocumentPicker from 'expo-document-picker';

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pending:     { bg: '#fff3e0', text: '#e65100' },
  in_progress: { bg: '#e3f2fd', text: '#0d47a1' },
  resolved:    { bg: '#e8f5e9', text: '#1b5e20' },
  rejected:    { bg: '#fce4ec', text: '#880e4f' },
};

export default function TicketDetailScreen({ route, navigation }: any) {
  const { ticketId } = route.params;
  const { t, i18n } = useTranslation();
  const currentUser = useAuthStore((s) => s.user);
  const currentLang = i18n.language || 'en';

  const [ticket, setTicket] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reminding, setReminding] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const lastMsgIdRef = useRef<number>(0);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const handleRemindStaff = () => {
    if (Platform.OS === 'web') {
      const confirmRemind = window.confirm(
        t('remind_confirm_msg') || 'This will notify the department staff about your pending ticket.'
      );
      if (confirmRemind) {
        performRemind();
      }
    } else {
      Alert.alert(
        t('remind_confirm_title') || 'Send Reminder?',
        t('remind_confirm_msg') || 'This will notify the department staff about your pending ticket.',
        [
          { text: t('cancel') || 'Cancel', style: 'cancel' },
          {
            text: t('send') || 'Send',
            onPress: performRemind
          }
        ]
      );
    }
  };

  const performRemind = async () => {
    setReminding(true);
    try {
      const res = await api.post(`/tickets/${ticketId}/remind`);
      if (res.data.success) {
        if (Platform.OS === 'web') {
          window.alert(t('remind_success') || 'Reminder sent! Staff have been notified.');
        } else {
          Alert.alert(t('success') || 'Success', t('remind_success') || 'Reminder sent! Staff have been notified.');
        }
        await loadTicket();
      } else {
        const errorMsg = res.data.message || 'Failed to send reminder';
        if (Platform.OS === 'web') {
          window.alert(errorMsg);
        } else {
          Alert.alert(t('error') || 'Error', errorMsg);
        }
      }
    } catch (err: any) {
      const status = err.response?.status;
      const errorMsg = err.response?.data?.message || err.message;
      if (status === 429) {
        const cdMsg = t('remind_cooldown') || 'You already sent a reminder recently. Please wait 24 hours.';
        if (Platform.OS === 'web') {
          window.alert(cdMsg);
        } else {
          Alert.alert(t('warning') || 'Warning', cdMsg);
        }
      } else {
        if (Platform.OS === 'web') {
          window.alert(errorMsg);
        } else {
          Alert.alert(t('error') || 'Error', errorMsg);
        }
      }
    } finally {
      setReminding(false);
    }
  };

  const loadTicket = async () => {
    try {
      const res = await api.get(`/tickets/${ticketId}`);
      if (res.data.success) {
        const t = res.data.data.ticket || res.data.data;
        setTicket(t);
        const msgs: any[] = t.messages || [];
        setMessages(msgs);
        if (msgs.length > 0) {
          lastMsgIdRef.current = msgs[msgs.length - 1].id;
        }
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Failed to load ticket details');
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  // Lightweight poll — only fetch messages, not the whole ticket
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

  // Start polling when screen is open, stop on unmount
  useEffect(() => {
    pollingRef.current = setInterval(pollMessages, 4000);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [pollMessages]);

  const handleSendReply = async () => {
    if (!reply.trim()) return;
    setSending(true);
    // Optimistically append message while waiting for server
    const optimistic = {
      id: Date.now(),
      sender_id: currentUser?.id,
      sender_name: `${currentUser?.first_name} ${currentUser?.last_name}`,
      sender_role: 'student',
      message: reply.trim(),
      created_at: new Date().toISOString(),
      is_internal: 0,
    };
    setMessages((prev) => [...prev, optimistic]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    const sentText = reply.trim();
    setReply('');
    try {
      const res = await api.post(`/tickets/${ticketId}/messages`, { message: sentText });
      if (res.data.success) {
        // Refresh to get the real message id from server
        await pollMessages();
      }
    } catch (e: any) {
      // Remove optimistic message on failure
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setReply(sentText);
      Alert.alert(t('error') || 'Error', e.response?.data?.message || (currentLang === 'fr' ? "Échec de l'envoi du message" : 'Failed to send message'));
    } finally {
      setSending(false);
    }
  };

  const handleAttachFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setUploading(true);
        const formData = new FormData();
        if (Platform.OS === 'web' && asset.file) {
          formData.append('file', asset.file);
        } else {
          formData.append('file', {
            uri: asset.uri,
            name: asset.name,
            type: asset.mimeType || 'application/octet-stream',
          } as any);
        }

        try {
          const res = await api.post(`/tickets/${ticketId}/attachments`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
          if (res.data.success) {
            Alert.alert(t('success') || 'Success', currentLang === 'fr' ? 'Pièce jointe envoyée avec succès' : 'Attachment uploaded successfully');
            await loadTicket();
          }
        } catch (e: any) {
          Alert.alert(t('error') || 'Error', e.response?.data?.message || (currentLang === 'fr' ? 'Échec de l\'envoi de la pièce jointe' : 'Failed to upload attachment'));
        } finally {
          setUploading(false);
        }
      }
    } catch (err) {
      console.error('Error picking document:', err);
      Alert.alert(t('error') || 'Error', currentLang === 'fr' ? 'Échec de la sélection du fichier' : 'Failed to select file');
    }
  };

  const handleDeleteTicket = () => {
    if (Platform.OS === 'web') {
      const confirmDelete = window.confirm(currentLang === 'fr' ? 'Êtes-vous sûr de vouloir supprimer ce ticket ? Cette action est irréversible.' : 'Are you sure you want to delete this ticket? This action cannot be undone.');
      if (confirmDelete) {
        performDelete();
      }
    } else {
      Alert.alert(
        t('delete_ticket') || 'Delete Ticket',
        currentLang === 'fr' ? 'Êtes-vous sûr de vouloir supprimer ce ticket ? Cette action est irréversible.' : 'Are you sure you want to delete this ticket? This action cannot be undone.',
        [
          { text: t('cancel') || 'Cancel', style: 'cancel' },
          {
            text: t('delete') || 'Delete',
            style: 'destructive',
            onPress: performDelete
          }
        ]
      );
    }
  };

  const performDelete = async () => {
    try {
      const res = await api.delete(`/tickets/${ticketId}`);
      if (res.data.success) {
        if (Platform.OS === 'web') {
          window.alert(currentLang === 'fr' ? 'Ticket supprimé avec succès' : 'Ticket deleted successfully');
        } else {
          Alert.alert(t('success') || 'Success', currentLang === 'fr' ? 'Ticket supprimé avec succès' : 'Ticket deleted successfully');
        }
        navigation.navigate('MyTickets');
      } else {
        if (Platform.OS === 'web') {
          window.alert(res.data.message || (currentLang === 'fr' ? 'Échec de la suppression du ticket' : 'Failed to delete ticket'));
        } else {
          Alert.alert(t('error') || 'Error', res.data.message || (currentLang === 'fr' ? 'Échec de la suppression du ticket' : 'Failed to delete ticket'));
        }
      }
    } catch (err: any) {
      if (Platform.OS === 'web') {
        window.alert(err.response?.data?.message || t('err_network') || 'Network error');
      } else {
        Alert.alert(t('error') || 'Error', err.response?.data?.message || t('err_network') || 'Network error');
      }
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
        <Text style={styles.errorText}>{t('no_tickets') || 'Ticket not found.'}</Text>
      </View>
    );
  }

  const sc = STATUS_COLORS[ticket.status] || STATUS_COLORS.pending;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.cardHeader}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.xs }}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>← {t('back') || 'Back'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.deleteBtn} onPress={handleDeleteTicket}>
            <Text style={styles.deleteBtnText}>{t('delete_ticket') || 'Delete Ticket'}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.titleRow}>
          <Text style={styles.ticketNum}>{ticket.ticket_number}</Text>
          <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
            <Text style={[styles.statusText, { color: sc.text }]}>
              {t(`status_${ticket.status}`) || ticket.status.toUpperCase()}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}>
        {/* Ticket Summary Card */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{ticket.title}</Text>
          <Text style={styles.summaryDept}>
            🏢 {currentLang === 'fr' ? ticket.dept_name_fr : ticket.dept_name_en}
          </Text>
          <Text style={styles.summaryDesc}>{ticket.description}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>{t('ticket_type') || 'Type'}: {ticket.type === 'complaint' ? (t('type_complaint') || 'Complaint') : (t('type_request') || 'Request')}</Text>
            <Text style={styles.metaLabel}>{t('ticket_priority') || 'Priority'}: {t(`priority_${ticket.priority}`) || ticket.priority}</Text>
            <Text style={styles.metaLabel}>{t('ticket_created') || 'Created'}: {new Date(ticket.created_at).toLocaleDateString()}</Text>
          </View>

          {/* Attachments Section */}
          {ticket.attachments && ticket.attachments.length > 0 && (
            <View style={styles.attachmentsSection}>
              <Text style={styles.sectionHeading}>{t('attachments') || 'Attachments'}</Text>
              {ticket.attachments.map((att: any) => (
                <TouchableOpacity
                  key={att.id}
                  style={styles.attachmentChip}
                  onPress={() => {
                    const rootUrl = BASE_URL.replace('/api', '');
                    const url = `${rootUrl}/${att.file_path}`;
                    Linking.openURL(url).catch((err) => Alert.alert(t('error') || 'Error', currentLang === 'fr' ? 'Impossible d\'ouvrir l\'URL du fichier' : 'Cannot open file URL'));
                  }}
                >
                  <Text style={styles.attachmentText} numberOfLines={1}>
                    📎 {att.file_name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {currentUser?.role === 'student' && (ticket.status === 'pending' || ticket.status === 'in_progress') && (
            <TouchableOpacity
              style={styles.remindBtn}
              onPress={handleRemindStaff}
              disabled={reminding}
            >
              {reminding ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.remindBtnText}>{t('remind_staff_btn') || '🔔 Remind Staff'}</Text>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Message Thread */}
        <Text style={styles.threadHeading}>{t('communication_thread') || 'Communication Thread'}</Text>
        
        {messages.length === 0 ? (
          <Text style={styles.emptyThreadText}>{t('no_conversation') || 'No conversation history yet. Staff will respond shortly.'}</Text>
        ) : (
          messages.map((msg: any) => {
            const isMe = msg.sender_id === currentUser?.id;
            return (
              <View
                key={msg.id}
                style={[
                  styles.messageBubble,
                  isMe ? styles.messageBubbleMe : styles.messageBubbleOther
                ]}
              >
                <View style={styles.bubbleHeader}>
                  <Text style={[styles.bubbleSender, isMe && { color: Colors.accent }]}>
                    {isMe ? (currentLang === 'fr' ? 'Vous' : 'You') : msg.sender_name}
                  </Text>
                  <Text style={styles.bubbleRole}>
                    {isMe ? (t('student_label') || 'Student') : msg.sender_role?.toUpperCase()}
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
      {ticket.status !== 'resolved' && ticket.status !== 'rejected' ? (
        <View style={styles.inputTray}>
          <TouchableOpacity style={styles.attachBtn} onPress={handleAttachFile} disabled={uploading}>
            {uploading ? <ActivityIndicator size="small" color={Colors.primary} /> : <Text style={styles.attachIcon}>📎</Text>}
          </TouchableOpacity>
          <TextInput
            style={styles.chatInput}
            value={reply}
            onChangeText={setReply}
            placeholder={t('type_your_message') || 'Type your message here...'}
            placeholderTextColor={Colors.textLight}
            multiline
          />
          <TouchableOpacity style={styles.sendBtn} onPress={handleSendReply} disabled={sending || !reply.trim()}>
            {sending ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.sendBtnText}>{t('send') || 'Send'}</Text>}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.closedTray}>
          <Text style={styles.closedText}>{t('ticket_closed_comments', { status: t(`status_${ticket.status}`) || ticket.status.toUpperCase() }) || `This ticket is ${ticket.status.toUpperCase()} and closed for comments.`}</Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: Colors.bg },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText:   { color: Colors.danger, fontSize: Typography.sizes.base, fontWeight: Typography.weights.bold },
  cardHeader:  { backgroundColor: Colors.card, paddingHorizontal: Spacing.base, paddingTop: 40, paddingBottom: Spacing.sm, borderBottomWidth: 1, borderColor: Colors.border, ...Shadow.sm },
  backBtn:     { marginBottom: 0 },
  backText:    { color: Colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  deleteBtn:   { backgroundColor: '#ffebee', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.md, borderWidth: 1, borderColor: '#ffcdd2' },
  deleteBtnText:{ color: Colors.danger, fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  titleRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ticketNum:   { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.primary },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: 12, paddingVertical: 4 },
  statusText:  { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  scroll:      { padding: Spacing.base, paddingBottom: 30 },
  summaryCard: { backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.md, ...Shadow.sm, marginBottom: Spacing.lg },
  summaryTitle:{ fontSize: Typography.sizes.base, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: 4 },
  summaryDept: { fontSize: Typography.sizes.sm, color: Colors.primary, fontWeight: Typography.weights.semibold, marginBottom: Spacing.sm },
  summaryDesc: { fontSize: Typography.sizes.base, color: Colors.text, lineHeight: 20, marginBottom: Spacing.md },
  metaRow:     { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, borderTopWidth: 1, borderColor: Colors.border, paddingTop: Spacing.sm },
  metaLabel:   { fontSize: Typography.sizes.xs, color: Colors.textSecondary },
  attachmentsSection:{ marginTop: Spacing.md, borderTopWidth: 1, borderColor: Colors.border, paddingTop: Spacing.md },
  sectionHeading:{ fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: 8 },
  attachmentChip:{ backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.sm, marginBottom: 6, flexDirection: 'row', alignItems: 'center' },
  attachmentText:{ fontSize: Typography.sizes.xs, color: Colors.primary, fontWeight: Typography.weights.medium, flex: 1 },
  threadHeading:{ fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: Colors.textSecondary, marginBottom: Spacing.md },
  emptyThreadText:{ textAlign: 'center', color: Colors.textLight, fontSize: Typography.sizes.sm, padding: Spacing.xl },
  messageBubble:{ borderRadius: Radius.lg, padding: Spacing.md, marginBottom: 12, maxWidth: '80%', ...Shadow.sm },
  messageBubbleMe:{ backgroundColor: Colors.primary, alignSelf: 'flex-end', borderBottomRightRadius: 2 },
  messageBubbleOther:{ backgroundColor: Colors.card, alignSelf: 'flex-start', borderBottomLeftRadius: 2, borderWidth: 1, borderColor: Colors.border },
  bubbleHeader:{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4, width: '100%', gap: 10 },
  bubbleSender:{ fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: Colors.primary },
  bubbleRole:  { fontSize: 9, fontWeight: Typography.weights.semibold, color: Colors.textLight },
  bubbleText:  { fontSize: Typography.sizes.sm, color: Colors.text, lineHeight: 18 },
  bubbleTime:  { fontSize: 9, color: Colors.textLight, alignSelf: 'flex-end', marginTop: 4 },
  inputTray:   { flexDirection: 'row', backgroundColor: Colors.card, paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm, borderTopWidth: 1, borderColor: Colors.border, alignItems: 'center' },
  attachBtn:   { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.sm },
  attachIcon:  { fontSize: 18 },
  chatInput:   { flex: 1, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.full, paddingHorizontal: Spacing.md, paddingVertical: 10, fontSize: Typography.sizes.sm, color: Colors.text, maxHeight: 80 },
  sendBtn:     { backgroundColor: Colors.primary, borderRadius: Radius.full, paddingHorizontal: Spacing.lg, paddingVertical: 10, marginLeft: Spacing.sm },
  sendBtnText: { color: '#fff', fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
  closedTray:  { backgroundColor: Colors.inputBg, paddingVertical: 16, borderTopWidth: 1, borderColor: Colors.border, alignItems: 'center' },
  closedText:  { fontSize: Typography.sizes.xs, color: Colors.textSecondary, fontWeight: Typography.weights.semibold },
  remindBtn: {
    backgroundColor: '#fff3e0',
    borderColor: '#ffe0b2',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  remindBtnText: {
    color: '#e65100',
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
  },
});
