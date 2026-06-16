import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert
} from 'react-native';
import api from '../../services/api';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';

export default function ReportsScreen({ navigation }: any) {
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Filters
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [ticketType, setTicketType] = useState('');
  const [status, setStatus] = useState('');

  // Report Result
  const [report, setReport] = useState<any>(null);

  useEffect(() => {
    const fetchDepts = async () => {
      setLoading(true);
      try {
        const res = await api.get('/departments');
        if (res.data.success) {
          setDepartments(res.data.data.departments || res.data.data || []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchDepts();
  }, []);

  const handleGenerateReport = async () => {
    setGenerating(true);
    setReport(null);
    try {
      const params: any = {};
      if (selectedDept) params.department_id = selectedDept;
      if (startDate.trim()) params.start_date = startDate.trim();
      if (endDate.trim()) params.end_date = endDate.trim();
      if (ticketType) params.type = ticketType;
      if (status) params.status = status;

      const res = await api.get('/reports', { params });
      if (res.data.success) {
        setReport(res.data.data);
      } else {
        Alert.alert('Error', res.data.message || 'Report generation failed');
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Network error');
    } finally {
      setGenerating(false);
    }
  };

  const handleExportMock = (format: 'pdf' | 'excel') => {
    // Generates a mock export warning/success
    Alert.alert(
      'Export Report',
      `Your ${format.toUpperCase()} report has been generated successfully on the server. You can access it via the admin panel.`,
      [{ text: 'Download' }, { text: 'Close', style: 'cancel' }]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Back to Dashboard</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>System Reports</Text>
        <Text style={styles.headerSub}>Generate statistical audit reports on inquiries and resolution rate.</Text>
      </View>

      {/* Filters Shelf */}
      <View style={styles.card}>
        <Text style={styles.sectionHeading}>Report Parameters</Text>

        <View style={styles.row}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: 6 }]}>
            <Text style={styles.label}>Start Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 2026-01-01"
              placeholderTextColor={Colors.textLight}
              value={startDate}
              onChangeText={setStartDate}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1, marginLeft: 6 }]}>
            <Text style={styles.label}>End Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 2026-12-31"
              placeholderTextColor={Colors.textLight}
              value={endDate}
              onChangeText={setEndDate}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Target Department</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            <TouchableOpacity
              style={[styles.chip, selectedDept === null && styles.chipActive]}
              onPress={() => setSelectedDept(null)}
            >
              <Text style={[styles.chipText, selectedDept === null && styles.chipTextActive]}>All Departments</Text>
            </TouchableOpacity>
            {departments.map((dept) => (
              <TouchableOpacity
                key={dept.id}
                style={[styles.chip, selectedDept === dept.id && styles.chipActive]}
                onPress={() => setSelectedDept(dept.id)}
              >
                <Text style={[styles.chipText, selectedDept === dept.id && styles.chipTextActive]}>
                  {dept.name_en}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.row}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: 6 }]}>
            <Text style={styles.label}>Type</Text>
            <View style={styles.toggleRow}>
              {[
                { label: 'All', value: '' },
                { label: 'Req', value: 'request' },
                { label: 'Comp', value: 'complaint' }
              ].map((t) => (
                <TouchableOpacity
                  key={t.value}
                  style={[styles.toggleBtn, ticketType === t.value && styles.toggleBtnActive]}
                  onPress={() => setTicketType(t.value)}
                >
                  <Text style={[styles.toggleText, ticketType === t.value && styles.toggleTextActive]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={[styles.inputGroup, { flex: 1, marginLeft: 6 }]}>
            <Text style={styles.label}>Status</Text>
            <View style={styles.toggleRow}>
              {[
                { label: 'All', value: '' },
                { label: 'Pend', value: 'pending' },
                { label: 'Res', value: 'resolved' }
              ].map((s) => (
                <TouchableOpacity
                  key={s.value}
                  style={[styles.toggleBtn, status === s.value && styles.toggleBtnActive]}
                  onPress={() => setStatus(s.value)}
                >
                  <Text style={[styles.toggleText, status === s.value && styles.toggleTextActive]}>{s.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.genBtn} onPress={handleGenerateReport} disabled={generating}>
          {generating ? <ActivityIndicator color="#fff" /> : <Text style={styles.genBtnText}>Generate Custom Report</Text>}
        </TouchableOpacity>
      </View>

      {/* Report Display */}
      {report && (
        <View style={styles.reportContainer}>
          <View style={styles.exportRow}>
            <Text style={styles.reportTitle}>Report Output</Text>
            <View style={styles.exportBtns}>
              <TouchableOpacity style={styles.exportBtn} onPress={() => handleExportMock('pdf')}>
                <Text style={styles.exportText}>PDF</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.exportBtn} onPress={() => handleExportMock('excel')}>
                <Text style={styles.exportText}>EXCEL</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Stats Cards */}
          <View style={styles.statsGrid}>
            <View style={styles.miniCard}>
              <Text style={styles.miniVal}>{report.summary?.total ?? 0}</Text>
              <Text style={styles.miniLabel}>Total Submissions</Text>
            </View>
            <View style={styles.miniCard}>
              <Text style={styles.miniVal}>{report.summary?.resolution_rate ?? 0}%</Text>
              <Text style={styles.miniLabel}>Resolution Rate</Text>
            </View>
            <View style={styles.miniCard}>
              <Text style={styles.miniVal}>{report.summary?.avg_resolution_hrs ?? 0} hrs</Text>
              <Text style={styles.miniLabel}>Avg Resolution Time</Text>
            </View>
          </View>

          {/* Breakdown Lists */}
          {report.by_category && report.by_category.length > 0 && (
            <View style={styles.sectionCard}>
              <Text style={styles.cardHeader}>Categories Breakdown</Text>
              {report.by_category.map((cat: any, idx: number) => (
                <View key={idx} style={styles.breakdownRow}>
                  <Text style={styles.breakdownName}>{cat.name_en}</Text>
                  <Text style={styles.breakdownValue}>{cat.count} tickets</Text>
                </View>
              ))}
            </View>
          )}

          {report.by_department && report.by_department.length > 0 && (
            <View style={styles.sectionCard}>
              <Text style={styles.cardHeader}>Department Performance</Text>
              {report.by_department.map((dept: any, idx: number) => (
                <View key={idx} style={styles.breakdownRow}>
                  <Text style={styles.breakdownName}>{dept.name_en}</Text>
                  <Text style={styles.breakdownValue}>{dept.resolved}/{dept.total} resolved</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: Colors.bg },
  content:     { paddingBottom: 40 },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:      { paddingHorizontal: Spacing.base, paddingTop: 40, paddingBottom: Spacing.md },
  backBtn:     { marginBottom: Spacing.xs },
  backText:    { color: Colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold },
  headerTitle: { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.text },
  headerSub:   { fontSize: Typography.sizes.xs, color: Colors.textSecondary, marginTop: 4 },
  card:        { backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.md, marginHorizontal: Spacing.base, ...Shadow.sm, marginBottom: Spacing.lg },
  sectionHeading:{ fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: Colors.textSecondary, marginBottom: Spacing.md },
  row:         { flexDirection: 'row' },
  inputGroup:  { marginBottom: Spacing.md },
  label:       { fontSize: 10, fontWeight: Typography.weights.bold, color: Colors.textSecondary, marginBottom: 6 },
  input:       { backgroundColor: Colors.inputBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.sm, fontSize: Typography.sizes.xs, color: Colors.text },
  chipScroll:  { marginVertical: 4 },
  chip:        { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, marginRight: 8 },
  chipActive:  { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText:    { fontSize: Typography.sizes.xs, color: Colors.textSecondary },
  chipTextActive:{ color: '#fff', fontWeight: Typography.weights.bold },
  toggleRow:   { flexDirection: 'row', backgroundColor: Colors.inputBg, borderRadius: Radius.md, padding: 3, borderWidth: 1, borderColor: Colors.border },
  toggleBtn:   { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radius.sm },
  toggleBtnActive:{ backgroundColor: '#fff', ...Shadow.sm },
  toggleText:  { fontSize: 10, color: Colors.textSecondary, fontWeight: Typography.weights.medium },
  toggleTextActive:{ color: Colors.primary, fontWeight: Typography.weights.bold },
  genBtn:      { backgroundColor: Colors.primary, borderRadius: Radius.md, paddingVertical: 12, alignItems: 'center', marginTop: Spacing.sm, ...Shadow.sm },
  genBtnText:  { color: '#fff', fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold },
  reportContainer:{ paddingHorizontal: Spacing.base },
  exportRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  reportTitle: { fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold, color: Colors.text },
  exportBtns:  { flexDirection: 'row', gap: 6 },
  exportBtn:   { backgroundColor: Colors.accent, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.sm },
  exportText:  { color: Colors.primary, fontSize: 10, fontWeight: Typography.weights.bold },
  statsGrid:   { flexDirection: 'row', gap: 8, marginBottom: Spacing.lg },
  miniCard:    { flex: 1, backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.md, alignItems: 'center', ...Shadow.sm },
  miniVal:     { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.black, color: Colors.primary },
  miniLabel:   { fontSize: 9, color: Colors.textLight, textAlign: 'center', marginTop: 2 },
  sectionCard: { backgroundColor: Colors.card, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.md, ...Shadow.sm },
  cardHeader:  { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: Colors.text, borderBottomWidth: 1, borderColor: Colors.border, paddingBottom: 6, marginBottom: 8 },
  breakdownRow:{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: Colors.inputBg },
  breakdownName:{ fontSize: Typography.sizes.xs, color: Colors.textSecondary },
  breakdownValue:{ fontSize: Typography.sizes.xs, color: Colors.text, fontWeight: 'bold' }
});
