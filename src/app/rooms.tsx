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
  useColorScheme
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Spacing, BottomTabInset, MaxContentWidth } from '@/constants/theme';
import { dbService } from '@/lib/dbService';
import { Room } from '@/lib/supabase';

export default function RoomsScreen() {
  const scheme = useColorScheme() ?? 'dark';
  const colors = Colors[scheme === 'unspecified' ? 'dark' : scheme];

  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal & Form State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomNumber, setRoomNumber] = useState('');
  const [baseRent, setBaseRent] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const fetchedRooms = await dbService.getRooms();
      const fetchedTenants = await dbService.getTenants();
      setRooms(fetchedRooms);
      setTenants(fetchedTenants);
    } catch (error) {
      console.error('Error loading rooms:', error);
      Alert.alert('Error', 'Failed to load rooms data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openAddModal = () => {
    setEditingRoomId(null);
    setRoomNumber('');
    setBaseRent('');
    setModalVisible(true);
  };

  const openEditModal = (room: Room) => {
    setEditingRoomId(room.id);
    setRoomNumber(room.room_number);
    setBaseRent(room.base_rent.toString());
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!roomNumber.trim()) {
      Alert.alert('Validation Error', 'Room number is required.');
      return;
    }
    if (!baseRent || isNaN(Number(baseRent)) || Number(baseRent) <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid base rent amount greater than zero.');
      return;
    }

    try {
      setSaving(true);
      if (editingRoomId) {
        // Edit Mode
        await dbService.updateRoom(editingRoomId, {
          room_number: roomNumber.trim(),
          base_rent: Number(baseRent),
        });
      } else {
        // Add Mode
        await dbService.createRoom({
          room_number: roomNumber.trim(),
          base_rent: Number(baseRent),
        });
      }
      setModalVisible(false);
      loadData();
    } catch (error: any) {
      console.error('Error saving room:', error);
      Alert.alert('Error', error.message || 'Failed to save room. Check if the room number already exists.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (room: Room) => {
    const isOccupied = tenants.some(t => t.room_id === room.id);
    const warningText = isOccupied 
      ? `This room is currently occupied by ${tenants.find(t => t.room_id === room.id)?.name}. Deleting this room will unassign them. Are you sure you want to proceed?`
      : 'Are you sure you want to delete this room?';

    Alert.alert(
      'Confirm Deletion',
      warningText,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              await dbService.deleteRoom(room.id);
              loadData();
            } catch (error) {
              console.error('Error deleting room:', error);
              Alert.alert('Error', 'Failed to delete room.');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  // Check if a room is occupied and get tenant name
  const getRoomOccupancy = (roomId: string) => {
    const tenant = tenants.find(t => t.room_id === roomId);
    return tenant ? { isOccupied: true, tenantName: tenant.name } : { isOccupied: false, tenantName: '' };
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.mainWrapper}>
        
        {/* Page Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>Overview</Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Room Registry</Text>
          </View>
          <Pressable 
            onPress={openAddModal}
            style={({ pressed }) => [
              styles.addButton, 
              { backgroundColor: colors.accent },
              pressed && styles.pressed
            ]}
          >
            <Ionicons name="add" size={20} color="white" />
            <Text style={styles.addButtonText}>Add Room</Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading rooms...</Text>
          </View>
        ) : (
          <ScrollView 
            contentContainerStyle={[
              styles.scrollContent, 
              { paddingBottom: BottomTabInset + Spacing.four }
            ]}
          >
            {rooms.length === 0 ? (
              <View style={[styles.emptyContainer, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <Ionicons name="key-outline" size={48} color={colors.textSecondary} />
                <Text style={[styles.emptyTextTitle, { color: colors.text }]}>No Rooms Registered</Text>
                <Text style={[styles.emptyTextDesc, { color: colors.textSecondary }]}>
                  Start by adding rooms to assign tenants and track billing.
                </Text>
                <Pressable 
                  onPress={openAddModal}
                  style={[styles.emptyActionBtn, { backgroundColor: colors.accent }]}
                >
                  <Text style={styles.emptyActionText}>Add First Room</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.gridContainer}>
                {rooms.map((room) => {
                  const { isOccupied, tenantName } = getRoomOccupancy(room.id);
                  
                  return (
                    <View 
                      key={room.id}
                      style={[
                        styles.roomCard, 
                        { backgroundColor: colors.backgroundElement, borderColor: colors.border }
                      ]}
                    >
                      <View style={styles.roomHeader}>
                        <View style={styles.roomBadgeContainer}>
                          <Ionicons 
                            name={isOccupied ? "business" : "business-outline"} 
                            size={18} 
                            color={isOccupied ? colors.text : colors.textSecondary} 
                          />
                          <Text style={[styles.roomNumber, { color: colors.text }]}>
                            {room.room_number}
                          </Text>
                        </View>
                        
                        <View style={[
                          styles.statusTag, 
                          { backgroundColor: isOccupied ? colors.accent + '15' : colors.warning + '15' }
                        ]}>
                          <Text style={[
                            styles.statusTagText, 
                            { color: isOccupied ? colors.accent : colors.warning }
                          ]}>
                            {isOccupied ? 'Occupied' : 'Vacant'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.roomDetails}>
                        <Text style={[styles.rentLabel, { color: colors.textSecondary }]}>Monthly Rent</Text>
                        <Text style={[styles.rentValue, { color: colors.text }]}>
                          {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(room.base_rent)}
                        </Text>
                        
                        {isOccupied && (
                          <Text style={[styles.tenantLabel, { color: colors.textSecondary }]}>
                            Tenant: <Text style={{ color: colors.text, fontWeight: '600' }}>{tenantName}</Text>
                          </Text>
                        )}
                      </View>

                      <View style={[styles.cardDivider, { backgroundColor: colors.border }]} />

                      <View style={styles.cardActions}>
                        <Pressable 
                          onPress={() => openEditModal(room)}
                          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
                        >
                          <Ionicons name="create-outline" size={16} color={colors.text} />
                          <Text style={[styles.actionText, { color: colors.text }]}>Edit</Text>
                        </Pressable>
                        
                        <Pressable 
                          onPress={() => handleDelete(room)}
                          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.destructive} />
                          <Text style={[styles.actionText, { color: colors.destructive }]}>Delete</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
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
                  {editingRoomId ? 'Edit Room' : 'Add New Room'}
                </Text>
                <Pressable onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </Pressable>
              </View>

              <View style={styles.form}>
                <View style={styles.formGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Room Number/Name</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                    value={roomNumber}
                    onChangeText={setRoomNumber}
                    placeholder="e.g. Room 101 or Attic Room"
                    placeholderTextColor={colors.textSecondary + '80'}
                    autoCapitalize="words"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Base Monthly Rent ($)</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                    value={baseRent}
                    onChangeText={setBaseRent}
                    placeholder="e.g. 500"
                    placeholderTextColor={colors.textSecondary + '80'}
                    keyboardType="numeric"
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
                    <Text style={styles.saveBtnText}>Save Room</Text>
                  )}
                </Pressable>
              </View>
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
  roomCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.three,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  roomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roomBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  roomNumber: {
    fontSize: 18,
    fontWeight: '700',
  },
  statusTag: {
    paddingVertical: 4,
    paddingHorizontal: Spacing.two,
    borderRadius: 8,
  },
  statusTagText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  roomDetails: {
    marginVertical: Spacing.three,
  },
  rentLabel: {
    fontSize: 12,
  },
  rentValue: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 2,
  },
  tenantLabel: {
    fontSize: 13,
    marginTop: Spacing.two,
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
  pressed: {
    opacity: 0.7,
  },
});
