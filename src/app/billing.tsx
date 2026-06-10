import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  ScrollView, 
  View, 
  Text, 
  Pressable, 
  TextInput, 
  Modal, 
  ActivityIndicator, 
  Alert,
  useColorScheme,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Spacing, BottomTabInset, MaxContentWidth } from '@/constants/theme';
import { dbService } from '@/lib/dbService';
import { Invoice } from '@/lib/supabase';

export default function BillingScreen() {
  const scheme = useColorScheme() ?? 'dark';
  const colors = Colors[scheme === 'unspecified' ? 'dark' : scheme];

  const [invoices, setInvoices] = useState<any[]>([]);
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Billing Generator Modal State
  const [billModalVisible, setBillModalVisible] = useState(false);
  const [tenantPickerVisible, setTenantPickerVisible] = useState(false);
  
  const [selectedTenant, setSelectedTenant] = useState<any | null>(null);
  const [previousReading, setPreviousReading] = useState<number>(0);
  const [currentReading, setCurrentReading] = useState<string>('');
  const [kwhRate, setKwhRate] = useState<string>('0.15'); // default 0.15 USD per kWh
  const [dueDate, setDueDate] = useState<string>('');
  const [generating, setGenerating] = useState(false);

  // Invoice Actions Modal State
  const [actionModalVisible, setActionModalVisible] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const fetchedInvoices = await dbService.getInvoices();
      const fetchedTenants = await dbService.getTenants();
      setInvoices(fetchedInvoices);
      
      // Only tenants with assigned rooms can receive utility bills
      setTenants(fetchedTenants.filter(t => t.room_id !== null));
    } catch (error) {
      console.error('Error loading billing data:', error);
      Alert.alert('Error', 'Failed to load billing information.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openBillModal = () => {
    if (tenants.length === 0) {
      Alert.alert(
        'Setup Required', 
        'No tenants are currently assigned to rooms. Please assign a tenant to a room first to enable utility billing.'
      );
      return;
    }
    
    setSelectedTenant(null);
    setPreviousReading(0);
    setCurrentReading('');
    setKwhRate('0.15');
    
    // Default due date is 10 days from now
    const tenDaysLater = new Date();
    tenDaysLater.setDate(tenDaysLater.getDate() + 10);
    setDueDate(tenDaysLater.toISOString().split('T')[0]);
    
    setBillModalVisible(true);
  };

  // Handle tenant select in picker
  const handleSelectTenant = async (tenant: any) => {
    setSelectedTenant(tenant);
    setTenantPickerVisible(false);
    
    try {
      setGenerating(true);
      // Fetch latest reading for tenant's room
      const latestReading = await dbService.getLatestUtilityReading(tenant.room_id);
      setPreviousReading(latestReading);
      // Autofill current reading as previous reading + small increment as draft hint
      setCurrentReading((latestReading).toString());
    } catch (error) {
      console.error('Error loading latest reading:', error);
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateInvoice = async () => {
    if (!selectedTenant) {
      Alert.alert('Validation Error', 'Please select a tenant.');
      return;
    }
    if (!currentReading || isNaN(Number(currentReading)) || Number(currentReading) < previousReading) {
      Alert.alert(
        'Validation Error', 
        `Current meter reading must be a valid number equal to or greater than the previous reading (${previousReading} kWh).`
      );
      return;
    }
    if (!kwhRate || isNaN(Number(kwhRate)) || Number(kwhRate) <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid rate per kWh.');
      return;
    }
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dueDate.trim() || !dateRegex.test(dueDate.trim())) {
      Alert.alert('Validation Error', 'Due date must be in YYYY-MM-DD format.');
      return;
    }

    try {
      setGenerating(true);
      await dbService.generateTenantInvoice(
        selectedTenant.id,
        new Date().toISOString().split('T')[0], // reading date today
        Number(currentReading),
        Number(kwhRate),
        dueDate.trim()
      );
      
      setBillModalVisible(false);
      loadData();
      Alert.alert('Success', 'Invoice generated successfully!');
    } catch (error: any) {
      console.error('Error generating invoice:', error);
      Alert.alert('Error', error.message || 'Failed to generate invoice.');
    } finally {
      setGenerating(false);
    }
  };

  // Open actions modal for specific invoice
  const openActionModal = (invoice: any) => {
    setSelectedInvoice(invoice);
    setActionModalVisible(true);
  };

  const handleUpdateStatus = async (status: 'Paid' | 'Pending' | 'Overdue') => {
    if (!selectedInvoice) return;
    try {
      setLoading(true);
      await dbService.updateInvoiceStatus(selectedInvoice.id, status);
      setActionModalVisible(false);
      loadData();
    } catch (error) {
      console.error('Error updating status:', error);
      Alert.alert('Error', 'Failed to update invoice status.');
    } finally {
      setLoading(false);
    }
  };

  // Live calculations for form
  const getConsumption = () => {
    if (!currentReading || isNaN(Number(currentReading))) return 0;
    const cons = Number(currentReading) - previousReading;
    return cons < 0 ? 0 : cons;
  };

  const getCalculatedUtilityCost = () => {
    return getConsumption() * Number(kwhRate || 0);
  };

  // Format currency
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  // Status Badge colors
  const getStatusBadgeStyle = (status: 'Paid' | 'Pending' | 'Overdue') => {
    switch (status) {
      case 'Paid':
        return { bg: colors.accent + '15', text: colors.accent, border: colors.accent + '30' };
      case 'Pending':
        return { bg: colors.warning + '15', text: colors.warning, border: colors.warning + '30' };
      case 'Overdue':
        return { bg: colors.destructive + '15', text: colors.destructive, border: colors.destructive + '30' };
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.mainWrapper}>
        
        {/* Page Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>Invoicing</Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Billing Log</Text>
          </View>
          <Pressable 
            onPress={openBillModal}
            style={({ pressed }) => [
              styles.addButton, 
              { backgroundColor: colors.accent },
              pressed && styles.pressed
            ]}
          >
            <Ionicons name="receipt-outline" size={18} color="white" />
            <Text style={styles.addButtonText}>Generate Bill</Text>
          </Pressable>
        </View>

        {loading && invoices.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading bills...</Text>
          </View>
        ) : (
          <ScrollView 
            contentContainerStyle={[
              styles.scrollContent, 
              { paddingBottom: BottomTabInset + Spacing.four }
            ]}
          >
            {invoices.length === 0 ? (
              <View style={[styles.emptyContainer, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <Ionicons name="receipt-outline" size={48} color={colors.textSecondary} />
                <Text style={[styles.emptyTextTitle, { color: colors.text }]}>No Invoices Found</Text>
                <Text style={[styles.emptyTextDesc, { color: colors.textSecondary }]}>
                  Start charging rent and electricity by generating your first tenant invoice.
                </Text>
                <Pressable 
                  onPress={openBillModal}
                  style={[styles.emptyActionBtn, { backgroundColor: colors.accent }]}
                >
                  <Text style={styles.emptyActionText}>Generate First Bill</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.gridContainer}>
                {invoices.map((inv) => {
                  const badge = getStatusBadgeStyle(inv.status);
                  const total = Number(inv.rent_amount) + Number(inv.utility_amount);
                  
                  return (
                    <Pressable 
                      key={inv.id}
                      onPress={() => openActionModal(inv)}
                      style={({ pressed }) => [
                        styles.invoiceCard, 
                        { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                        pressed && styles.pressed
                      ]}
                    >
                      <View style={styles.invoiceHeader}>
                        <View>
                          <Text style={[styles.tenantName, { color: colors.text }]}>{inv.tenant_name}</Text>
                          <Text style={[styles.roomText, { color: colors.textSecondary }]}>{inv.room_number}</Text>
                        </View>
                        <View style={[styles.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                          <Text style={[styles.statusBadgeText, { color: badge.text }]}>{inv.status}</Text>
                        </View>
                      </View>

                      <View style={[styles.cardDivider, { backgroundColor: colors.border }]} />

                      <View style={styles.billBreakdown}>
                        <View style={styles.billItem}>
                          <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>Base Room Rent</Text>
                          <Text style={[styles.breakdownValue, { color: colors.text }]}>{formatCurrency(inv.rent_amount)}</Text>
                        </View>
                        <View style={styles.billItem}>
                          <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>Electricity Utility</Text>
                          <Text style={[styles.breakdownValue, { color: colors.text }]}>{formatCurrency(inv.utility_amount)}</Text>
                        </View>
                        <View style={styles.billItem}>
                          <Text style={[styles.totalLabel, { color: colors.text }]}>Total Bill</Text>
                          <Text style={[styles.totalValue, { color: colors.accent }]}>{formatCurrency(total)}</Text>
                        </View>
                      </View>

                      <View style={styles.invoiceFooter}>
                        <Ionicons name="calendar-outline" size={14} color={colors.textSecondary} />
                        <Text style={[styles.dueDateText, { color: colors.textSecondary }]}>
                          Due: {new Date(inv.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </ScrollView>
        )}

        {/* Generate Invoice Modal */}
        <Modal
          visible={billModalVisible}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setBillModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Generate Invoice</Text>
                <Pressable onPress={() => setBillModalVisible(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </Pressable>
              </View>

              <View style={styles.form}>
                
                {/* Select Tenant Dropdown */}
                <View style={styles.formGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Select Tenant</Text>
                  <Pressable 
                    onPress={() => setTenantPickerVisible(true)}
                    style={[styles.dropdownTrigger, { backgroundColor: colors.background, borderColor: colors.border }]}
                  >
                    <Text style={{ color: selectedTenant ? colors.text : colors.textSecondary }}>
                      {selectedTenant ? `${selectedTenant.name} (${selectedTenant.room_number})` : 'Choose Tenant...'}
                    </Text>
                    <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
                  </Pressable>
                </View>

                {selectedTenant && (
                  <>
                    {/* Display Rent info */}
                    <View style={[styles.rentSummaryBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                      <View style={styles.summaryRow}>
                        <Text style={{ color: colors.textSecondary }}>Base Monthly Rent:</Text>
                        <Text style={{ color: colors.text, fontWeight: '700' }}>
                          {formatCurrency(selectedTenant.base_rent || 0)}
                        </Text>
                      </View>
                    </View>

                    {/* Meter Readings Column */}
                    <View style={styles.readingsRow}>
                      <View style={[styles.formGroup, { flex: 1 }]}>
                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Prev Reading (kWh)</Text>
                        <View style={[styles.disabledInput, { backgroundColor: colors.background, borderColor: colors.border }]}>
                          <Text style={{ color: colors.textSecondary }}>{previousReading}</Text>
                        </View>
                      </View>
                      
                      <View style={[styles.formGroup, { flex: 1 }]}>
                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Current Reading (kWh)</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                          value={currentReading}
                          onChangeText={setCurrentReading}
                          keyboardType="numeric"
                          placeholder="e.g. 12640"
                          placeholderTextColor={colors.textSecondary + '80'}
                        />
                      </View>
                    </View>

                    {/* kWh Rate & Due date */}
                    <View style={styles.readingsRow}>
                      <View style={[styles.formGroup, { flex: 1 }]}>
                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Rate per kWh ($)</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                          value={kwhRate}
                          onChangeText={setKwhRate}
                          keyboardType="numeric"
                          placeholder="e.g. 0.15"
                          placeholderTextColor={colors.textSecondary + '80'}
                        />
                      </View>
                      
                      <View style={[styles.formGroup, { flex: 1 }]}>
                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Due Date</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                          value={dueDate}
                          onChangeText={setDueDate}
                          placeholder="YYYY-MM-DD"
                          placeholderTextColor={colors.textSecondary + '80'}
                        />
                      </View>
                    </View>

                    {/* LIVE CALCULATION BOX */}
                    <View style={[styles.calcBox, { backgroundColor: colors.accent + '08', borderColor: colors.accent + '30' }]}>
                      <Text style={[styles.calcTitle, { color: colors.accent }]}>Live Utility Summary</Text>
                      <View style={styles.summaryRow}>
                        <Text style={{ color: colors.textSecondary }}>Consumption:</Text>
                        <Text style={{ color: colors.text, fontWeight: '600' }}>{getConsumption()} kWh</Text>
                      </View>
                      <View style={styles.summaryRow}>
                        <Text style={{ color: colors.textSecondary }}>Utility Bill:</Text>
                        <Text style={{ color: colors.text, fontWeight: '600' }}>{formatCurrency(getCalculatedUtilityCost())}</Text>
                      </View>
                      <View style={[styles.cardDivider, { backgroundColor: colors.accent + '20' }]} />
                      <View style={styles.summaryRow}>
                        <Text style={{ color: colors.text, fontWeight: '700' }}>Total Invoice Bill:</Text>
                        <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 16 }}>
                          {formatCurrency((selectedTenant.base_rent || 0) + getCalculatedUtilityCost())}
                        </Text>
                      </View>
                    </View>
                  </>
                )}

                <Pressable 
                  onPress={handleGenerateInvoice}
                  disabled={generating || !selectedTenant}
                  style={({ pressed }) => [
                    styles.saveBtn, 
                    { backgroundColor: selectedTenant ? colors.accent : colors.border },
                    (pressed || generating) && styles.pressed
                  ]}
                >
                  {generating ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Text style={styles.saveBtnText}>Create & Issue Invoice</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Action picker for Invoices (Mark as Paid/Pending/Overdue) */}
        <Modal
          visible={actionModalVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setActionModalVisible(false)}
        >
          <View style={styles.pickerOverlay}>
            <View style={[styles.pickerContent, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <View style={styles.pickerHeader}>
                <View>
                  <Text style={[styles.pickerTitle, { color: colors.text }]}>Manage Invoice</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>
                    For {selectedInvoice?.tenant_name} ({selectedInvoice?.room_number})
                  </Text>
                </View>
                <Pressable onPress={() => setActionModalVisible(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </Pressable>
              </View>

              <View style={styles.actionMenu}>
                <Text style={[styles.menuSectionTitle, { color: colors.textSecondary }]}>Update Payment Status</Text>
                
                <Pressable 
                  onPress={() => handleUpdateStatus('Paid')}
                  style={({ pressed }) => [
                    styles.menuOption, 
                    { backgroundColor: colors.accent + '15', borderColor: colors.accent + '30' },
                    pressed && styles.pressed
                  ]}
                >
                  <Ionicons name="checkmark-circle-outline" size={22} color={colors.accent} />
                  <Text style={[styles.menuOptionText, { color: colors.accent }]}>Mark as PAID (Settled)</Text>
                </Pressable>

                <Pressable 
                  onPress={() => handleUpdateStatus('Pending')}
                  style={({ pressed }) => [
                    styles.menuOption, 
                    { backgroundColor: colors.warning + '15', borderColor: colors.warning + '30' },
                    pressed && styles.pressed
                  ]}
                >
                  <Ionicons name="time-outline" size={22} color={colors.warning} />
                  <Text style={[styles.menuOptionText, { color: colors.warning }]}>Mark as PENDING (Unpaid)</Text>
                </Pressable>

                <Pressable 
                  onPress={() => handleUpdateStatus('Overdue')}
                  style={({ pressed }) => [
                    styles.menuOption, 
                    { backgroundColor: colors.destructive + '15', borderColor: colors.destructive + '30' },
                    pressed && styles.pressed
                  ]}
                >
                  <Ionicons name="alert-circle-outline" size={22} color={colors.destructive} />
                  <Text style={[styles.menuOptionText, { color: colors.destructive }]}>Mark as OVERDUE (Late)</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Tenant Dropdown Selector Modal */}
        <Modal
          visible={tenantPickerVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setTenantPickerVisible(false)}
        >
          <View style={styles.pickerOverlay}>
            <View style={[styles.pickerContent, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <View style={styles.pickerHeader}>
                <Text style={[styles.pickerTitle, { color: colors.text }]}>Choose Tenant</Text>
                <Pressable onPress={() => setTenantPickerVisible(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </Pressable>
              </View>
              
              <ScrollView style={styles.pickerList}>
                {tenants.map((tenant) => (
                  <Pressable 
                    key={tenant.id}
                    onPress={() => handleSelectTenant(tenant)}
                    style={[
                      styles.pickerOption, 
                      { borderBottomColor: colors.border },
                      selectedTenant?.id === tenant.id && { backgroundColor: colors.backgroundSelected }
                    ]}
                  >
                    <View>
                      <Text style={[styles.pickerOptionText, { color: colors.text }]}>{tenant.name}</Text>
                      <Text style={[styles.pickerOptionSubtext, { color: colors.textSecondary }]}>
                        {tenant.room_number} • Rent: {formatCurrency(tenant.base_rent || 0)}/mo
                      </Text>
                    </View>
                    {selectedTenant?.id === tenant.id && <Ionicons name="checkmark" size={18} color={colors.accent} />}
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  mainWrapper: {
    flex: 1,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.four,
  },
  headerSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '700',
    marginTop: 2,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: Spacing.three,
    borderRadius: 10,
    gap: Spacing.one,
  },
  addButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  loadingContainer: {
    paddingVertical: Spacing.six,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: Spacing.three,
    fontSize: 14,
  },
  emptyContainer: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.five,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    marginTop: Spacing.four,
  },
  emptyTextTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: Spacing.one,
  },
  emptyTextDesc: {
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: Spacing.three,
    marginBottom: Spacing.two,
  },
  emptyActionBtn: {
    paddingVertical: 12,
    paddingHorizontal: Spacing.four,
    borderRadius: 10,
  },
  emptyActionText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
  gridContainer: {
    gap: Spacing.three,
  },
  invoiceCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.three,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  invoiceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  tenantName: {
    fontSize: 16,
    fontWeight: '700',
  },
  roomText: {
    fontSize: 13,
    marginTop: 2,
  },
  statusBadge: {
    paddingVertical: 4,
    paddingHorizontal: Spacing.two,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  cardDivider: {
    height: 1,
    opacity: 0.5,
    marginVertical: Spacing.two,
  },
  billBreakdown: {
    gap: Spacing.one,
    marginVertical: Spacing.one,
  },
  billItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownLabel: {
    fontSize: 13,
  },
  breakdownValue: {
    fontSize: 13,
    fontWeight: '500',
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  invoiceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  dueDateText: {
    fontSize: 12,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  modalContent: {
    width: '100%',
    maxWidth: 450,
    borderRadius: 16,
    borderWidth: 1,
    padding: Spacing.four,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.three,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  form: {
    gap: Spacing.two,
  },
  formGroup: {
    gap: Spacing.one,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  dropdownTrigger: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rentSummaryBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: Spacing.two,
  },
  readingsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  disabledInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 14,
  },
  calcBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    gap: 6,
  },
  calcTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  saveBtn: {
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.two,
  },
  saveBtnText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '600',
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  pickerContent: {
    width: '100%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingTop: Spacing.three,
    paddingBottom: Platform.OS === 'ios' ? 40 : Spacing.four,
    paddingHorizontal: Spacing.four,
    maxHeight: '75%',
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.three,
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  pickerList: {
    marginVertical: Spacing.one,
  },
  pickerOption: {
    paddingVertical: Spacing.three,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pickerOptionText: {
    fontSize: 15,
    fontWeight: '600',
  },
  pickerOptionSubtext: {
    fontSize: 12,
    marginTop: 2,
  },
  actionMenu: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  menuSectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.one,
  },
  menuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    borderWidth: 1,
    gap: Spacing.two,
  },
  menuOptionText: {
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
});
