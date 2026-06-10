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
import { Room, Tenant } from '@/lib/supabase';

export default function TenantsScreen() {
  const scheme = useColorScheme() ?? 'dark';
  const colors = Colors[scheme === 'unspecified' ? 'dark' : scheme];

  const [tenants, setTenants] = useState<any[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal & Form State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [moveInDate, setMoveInDate] = useState('');
  const [saving, setSaving] = useState(false);
  
  // Custom Room Dropdown Modal State
  const [roomPickerVisible, setRoomPickerVisible] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const fetchedTenants = await dbService.getTenants();
      const fetchedRooms = await dbService.getRooms();
      setTenants(fetchedTenants);
      setRooms(fetchedRooms);
    } catch (error) {
      console.error('Error loading tenants:', error);
      Alert.alert('Error', 'Failed to load tenants data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openAddModal = () => {
    setEditingTenantId(null);
    setName('');
    setContactInfo('');
    setSelectedRoomId('');
    
    // Default move-in date is today's date formatted in YYYY-MM-DD
    const today = new Date().toISOString().split('T')[0];
    setMoveInDate(today);
    
    setModalVisible(true);
  };

  const openEditModal = (tenant: Tenant) => {
    setEditingTenantId(tenant.id);
    setName(tenant.name);
    setContactInfo(tenant.contact_info || '');
    setSelectedRoomId(tenant.room_id || '');
    setMoveInDate(tenant.move_in_date);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Tenant name is required.');
      return;
    }
    
    // Check if moveInDate matches YYYY-MM-DD format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!moveInDate.trim() || !dateRegex.test(moveInDate.trim())) {
      Alert.alert('Validation Error', 'Move-in date must be in YYYY-MM-DD format.');
      return;
    }

    try {
      setSaving(true);
      const tenantData = {
        name: name.trim(),
        contact_info: contactInfo.trim() || null,
        room_id: selectedRoomId || null,
        move_in_date: moveInDate.trim(),
      };

      if (editingTenantId) {
        await dbService.updateTenant(editingTenantId, tenantData);
      } else {
        await dbService.createTenant(tenantData);
      }
      setModalVisible(false);
      loadData();
    } catch (error: any) {
      console.error('Error saving tenant:', error);
      Alert.alert('Error', error.message || 'Failed to save tenant.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (tenant: Tenant) => {
    Alert.alert(
      'Confirm Deletion',
      `Are you sure you want to remove ${tenant.name}? This will also delete their billing history.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Remove', 
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              await dbService.deleteTenant(tenant.id);
              loadData();
            } catch (error) {
              console.error('Error deleting tenant:', error);
              Alert.alert('Error', 'Failed to delete tenant.');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  // Helper to find selected room number
  const getSelectedRoomNumber = () => {
    if (!selectedRoomId) return 'Unassigned (No Room)';
    const room = rooms.find(r => r.id === selectedRoomId);
    return room ? room.room_number : 'Unassigned (No Room)';
  };

  // Filter vacant rooms for dropdown, but always include the current assigned room of the tenant being edited
  const getSelectableRooms = () => {
    return rooms.filter(room => {
      // Keep if vacant
      const isVacant = !tenants.some(t => t.room_id === room.id);
      if (isVacant) return true;
      
      // If editing and this is the tenant's current room, keep it
      if (editingTenantId) {
        const tenant = tenants.find(t => t.id === editingTenantId);
        if (tenant && tenant.room_id === room.id) return true;
      }
      
      return false;
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.mainWrapper}>
        
        {/* Page Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>Management</Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Tenant Registry</Text>
          </View>
          <Pressable 
            onPress={openAddModal}
            style={({ pressed }) => [
              styles.addButton, 
              { backgroundColor: colors.accent },
              pressed && styles.pressed
            ]}
          >
            <Ionicons name="person-add" size={18} color="white" />
            <Text style={styles.addButtonText}>Add Tenant</Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading tenants...</Text>
          </View>
        ) : (
          <ScrollView 
            contentContainerStyle={[
              styles.scrollContent, 
              { paddingBottom: BottomTabInset + Spacing.four }
            ]}
          >
            {tenants.length === 0 ? (
              <View style={[styles.emptyContainer, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <Ionicons name="people-outline" size={48} color={colors.textSecondary} />
                <Text style={[styles.emptyTextTitle, { color: colors.text }]}>No Tenants Registered</Text>
                <Text style={[styles.emptyTextDesc, { color: colors.textSecondary }]}>
                  Add tenants and link them to rooms to calculate utility consumption and generate invoices.
                </Text>
                <Pressable 
                  onPress={openAddModal}
                  style={[styles.emptyActionBtn, { backgroundColor: colors.accent }]}
                >
                  <Text style={styles.emptyActionText}>Add First Tenant</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.gridContainer}>
                {tenants.map((tenant) => (
                  <View 
                    key={tenant.id}
                    style={[
                      styles.tenantCard, 
                      { backgroundColor: colors.backgroundElement, borderColor: colors.border }
                    ]}
                  >
                    <View style={styles.tenantHeader}>
                      <View style={styles.tenantMeta}>
                        <View style={[styles.avatar, { backgroundColor: colors.border }]}>
                          <Text style={[styles.avatarText, { color: colors.text }]}>
                            {tenant.name.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                          </Text>
                        </View>
                        <View>
                          <Text style={[styles.tenantName, { color: colors.text }]}>{tenant.name}</Text>
                          <Text style={[styles.moveInDate, { color: colors.textSecondary }]}>
                            In since {new Date(tenant.move_in_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </Text>
                        </View>
                      </View>

                      <View style={[
                        styles.roomTag, 
                        { backgroundColor: tenant.room_id ? colors.accent + '15' : colors.destructive + '15' }
                      ]}>
                        <Text style={[
                          styles.roomTagText, 
                          { color: tenant.room_id ? colors.accent : colors.destructive }
                        ]}>
                          {tenant.room_number || 'No Room'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.contactDetails}>
                      <Ionicons name="call-outline" size={16} color={colors.textSecondary} />
                      <Text style={[styles.contactText, { color: colors.text }]} numberOfLines={1}>
                        {tenant.contact_info || 'No contact provided'}
                      </Text>
                    </View>

                    <View style={[styles.cardDivider, { backgroundColor: colors.border }]} />

                    <View style={styles.cardActions}>
                      <Pressable 
                        onPress={() => openEditModal(tenant)}
                        style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
                      >
                        <Ionicons name="create-outline" size={16} color={colors.text} />
                        <Text style={[styles.actionText, { color: colors.text }]}>Edit</Text>
                      </Pressable>
                      
                      <Pressable 
                        onPress={() => handleDelete(tenant)}
                        style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
                      >
                        <Ionicons name="trash-outline" size={16} color={colors.destructive} />
                        <Text style={[styles.actionText, { color: colors.destructive }]}>Remove</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        )}

        {/* Add/Edit Modal Form */}
        <Modal
          visible={modalVisible}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {editingTenantId ? 'Edit Tenant Details' : 'Register Tenant'}
                </Text>
                <Pressable onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </Pressable>
              </View>

              <View style={styles.form}>
                <View style={styles.formGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Full Name</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                    value={name}
                    onChangeText={setName}
                    placeholder="e.g. John Doe"
                    placeholderTextColor={colors.textSecondary + '80'}
                    autoCapitalize="words"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Contact Info</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                    value={contactInfo}
                    onChangeText={setContactInfo}
                    placeholder="e.g. Email or Phone number"
                    placeholderTextColor={colors.textSecondary + '80'}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Room Assignment</Text>
                  <Pressable 
                    onPress={() => setRoomPickerVisible(true)}
                    style={[styles.dropdownTrigger, { backgroundColor: colors.background, borderColor: colors.border }]}
                  >
                    <Text style={{ color: selectedRoomId ? colors.text : colors.textSecondary }}>
                      {getSelectedRoomNumber()}
                    </Text>
                    <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <View style={styles.formGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Move-in Date (YYYY-MM-DD)</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                    value={moveInDate}
                    onChangeText={setMoveInDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.textSecondary + '80'}
                  />
                </View>

                <Pressable 
                  onPress={handleSave}
                  disabled={saving}
                  style={({ pressed }) => [
                    styles.saveBtn, 
                    { backgroundColor: colors.accent },
                    (pressed || saving) && styles.pressed
                  ]}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save Tenant</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Room Picker Selector Modal */}
        <Modal
          visible={roomPickerVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setRoomPickerVisible(false)}
        >
          <View style={styles.pickerOverlay}>
            <View style={[styles.pickerContent, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <View style={styles.pickerHeader}>
                <Text style={[styles.pickerTitle, { color: colors.text }]}>Assign a Room</Text>
                <Pressable onPress={() => setRoomPickerVisible(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </Pressable>
              </View>
              
              <ScrollView style={styles.pickerList}>
                {/* Option 1: Unassigned */}
                <Pressable 
                  onPress={() => {
                    setSelectedRoomId('');
                    setRoomPickerVisible(false);
                  }}
                  style={[
                    styles.pickerOption, 
                    { borderBottomColor: colors.border },
                    selectedRoomId === '' && { backgroundColor: colors.backgroundSelected }
                  ]}
                >
                  <Text style={[styles.pickerOptionText, { color: colors.text }]}>Unassigned (No Room)</Text>
                  {selectedRoomId === '' && <Ionicons name="checkmark" size={18} color={colors.accent} />}
                </Pressable>

                {getSelectableRooms().map((room) => (
                  <Pressable 
                    key={room.id}
                    onPress={() => {
                      setSelectedRoomId(room.id);
                      setRoomPickerVisible(false);
                    }}
                    style={[
                      styles.pickerOption, 
                      { borderBottomColor: colors.border },
                      selectedRoomId === room.id && { backgroundColor: colors.backgroundSelected }
                    ]}
                  >
                    <View>
                      <Text style={[styles.pickerOptionText, { color: colors.text }]}>{room.room_number}</Text>
                      <Text style={[styles.pickerOptionSubtext, { color: colors.textSecondary }]}>
                        Rent: {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(room.base_rent)}/mo
                      </Text>
                    </View>
                    {selectedRoomId === room.id && <Ionicons name="checkmark" size={18} color={colors.accent} />}
                  </Pressable>
                ))}

                {getSelectableRooms().length === 0 && selectedRoomId === '' && (
                  <View style={styles.pickerEmpty}>
                    <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
                      No vacant rooms available. Please create a room or vacate another first.
                    </Text>
                  </View>
                )}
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
  tenantCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.three,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  tenantHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  tenantMeta: {
    flexDirection: 'row',
    gap: Spacing.two,
    flex: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
  },
  tenantName: {
    fontSize: 16,
    fontWeight: '700',
  },
  moveInDate: {
    fontSize: 12,
    marginTop: 2,
  },
  roomTag: {
    paddingVertical: 4,
    paddingHorizontal: Spacing.two,
    borderRadius: 8,
  },
  roomTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  contactDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  contactText: {
    fontSize: 13,
  },
  cardDivider: {
    height: 1,
    opacity: 0.5,
    marginVertical: Spacing.two,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.three,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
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
    gap: Spacing.three,
  },
  formGroup: {
    gap: Spacing.one,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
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
  pickerEmpty: {
    paddingVertical: Spacing.five,
  },
  pressed: {
    opacity: 0.7,
  },
});
