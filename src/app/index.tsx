import React, { useState, useEffect, useCallback } from 'react';
import { 
  StyleSheet, 
  ScrollView, 
  View, 
  Text, 
  Pressable, 
  ActivityIndicator, 
  RefreshControl,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from 'react-native';

import { Colors, Spacing, BottomTabInset, MaxContentWidth } from '@/constants/theme';
import { dbService } from '@/lib/dbService';
import { supabase } from '@/lib/supabase';

export default function DashboardScreen() {
  const scheme = useColorScheme() ?? 'dark';
  const colors = Colors[scheme === 'unspecified' ? 'dark' : scheme];
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    totalRooms: 0,
    occupiedRooms: 0,
    vacantRooms: 0,
    totalRevenue: 0,
    outstandingBalances: 0,
    pendingCount: 0,
    overdueCount: 0,
  });
  const [recentInvoices, setRecentInvoices] = useState<any[]>([]);

  const loadData = async () => {
    try {
      setLoading(true);
      const dataStats = await dbService.getDashboardStats();
      const invoices = await dbService.getInvoices();
      
      setStats(dataStats);
      // Limit to 4 recent invoices for dashboard
      setRecentInvoices(invoices.slice(0, 4));
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, []);

  // Format currency
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD', // landlord can configure currency; using USD for default
    }).format(value);
  };

  // Render status badge style
  const getStatusBadgeStyle = (status: 'Paid' | 'Pending' | 'Overdue') => {
    switch (status) {
      case 'Paid':
        return {
          bg: colors.accent + '15',
          text: colors.accent,
          border: colors.accent + '30',
        };
      case 'Pending':
        return {
          bg: colors.warning + '15',
          text: colors.warning,
          border: colors.warning + '30',
        };
      case 'Overdue':
        return {
          bg: colors.destructive + '15',
          text: colors.destructive,
          border: colors.destructive + '30',
        };
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScrollView 
        contentContainerStyle={[
          styles.scrollContent, 
          { paddingBottom: BottomTabInset + Spacing.four }
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
            </Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Landlord Portal</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable 
              onPress={onRefresh}
              style={({ pressed }) => [
                styles.headerButton, 
                { backgroundColor: colors.backgroundElement },
                pressed && styles.pressed
              ]}
            >
              <Ionicons name="sync-outline" size={20} color={colors.text} />
            </Pressable>
            <Pressable 
              onPress={async () => {
                try {
                  await supabase.auth.signOut();
                } catch (error) {
                  console.error('Error signing out:', error);
                }
              }}
              style={({ pressed }) => [
                styles.headerButton, 
                { backgroundColor: colors.backgroundElement },
                pressed && styles.pressed
              ]}
            >
              <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
            </Pressable>
          </View>
        </View>

        {loading && !refreshing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Updating dashboard...</Text>
          </View>
        ) : (
          <View style={styles.bentoContainer}>
            
            {/* Row 1: Key Financials */}
            <View style={styles.row}>
              <View style={[styles.bentoCard, styles.cardCol, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <View style={styles.cardHeader}>
                  <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>Total Collected</Text>
                  <View style={[styles.iconWrapper, { backgroundColor: colors.accent + '15' }]}>
                    <Ionicons name="cash-outline" size={20} color={colors.accent} />
                  </View>
                </View>
                <Text style={[styles.cardValue, { color: colors.text }]}>{formatCurrency(stats.totalRevenue)}</Text>
                <Text style={[styles.cardHelper, { color: colors.accent }]}>All-time paid bills</Text>
              </View>

              <View style={[styles.bentoCard, styles.cardCol, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <View style={styles.cardHeader}>
                  <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>Outstanding</Text>
                  <View style={[styles.iconWrapper, { backgroundColor: colors.destructive + '15' }]}>
                    <Ionicons name="alert-circle-outline" size={20} color={colors.destructive} />
                  </View>
                </View>
                <Text style={[styles.cardValue, { color: colors.text }]}>{formatCurrency(stats.outstandingBalances)}</Text>
                <Text style={[styles.cardHelper, { color: stats.overdueCount > 0 ? colors.destructive : colors.textSecondary }]}>
                  {stats.overdueCount} overdue, {stats.pendingCount} pending
                </Text>
              </View>
            </View>

            {/* Row 2: Occupancy Stats */}
            <View style={[styles.bentoCard, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <Text style={[styles.cardLabel, { color: colors.textSecondary, marginBottom: Spacing.two }]}>Room Occupancy</Text>
              <View style={styles.occupancyRow}>
                <View style={styles.occupancyCol}>
                  <Text style={[styles.occupancyValue, { color: colors.text }]}>{stats.occupiedRooms}</Text>
                  <Text style={[styles.occupancyLabel, { color: colors.textSecondary }]}>Occupied</Text>
                </View>
                <View style={[styles.dividerVertical, { backgroundColor: colors.border }]} />
                <View style={styles.occupancyCol}>
                  <Text style={[styles.occupancyValue, { color: colors.accent }]}>{stats.vacantRooms}</Text>
                  <Text style={[styles.occupancyLabel, { color: colors.textSecondary }]}>Vacant Rooms</Text>
                </View>
                <View style={[styles.dividerVertical, { backgroundColor: colors.border }]} />
                <View style={styles.occupancyCol}>
                  <Text style={[styles.occupancyValue, { color: colors.text }]}>{stats.totalRooms}</Text>
                  <Text style={[styles.occupancyLabel, { color: colors.textSecondary }]}>Total Rooms</Text>
                </View>
              </View>

              {/* Visual Progress Bar */}
              <View style={[styles.progressBarBg, { backgroundColor: colors.backgroundSelected }]}>
                <View 
                  style={[
                    styles.progressBarFill, 
                    { 
                      backgroundColor: colors.accent, 
                      width: `${stats.totalRooms > 0 ? (stats.occupiedRooms / stats.totalRooms) * 100 : 0}%` 
                    }
                  ]} 
                />
              </View>
            </View>

            {/* Quick Action Buttons */}
            <View style={styles.quickActionsContainer}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Tasks</Text>
              <View style={styles.actionGrid}>
                <Pressable 
                  onPress={() => router.push('/billing')}
                  style={({ pressed }) => [
                    styles.actionBtn, 
                    { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                    pressed && styles.pressed
                  ]}
                >
                  <Ionicons name="flash-outline" size={24} color={colors.accent} />
                  <Text style={[styles.actionBtnText, { color: colors.text }]}>Record Utilities</Text>
                </Pressable>

                <Pressable 
                  onPress={() => router.push('/tenants')}
                  style={({ pressed }) => [
                    styles.actionBtn, 
                    { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                    pressed && styles.pressed
                  ]}
                >
                  <Ionicons name="person-add-outline" size={24} color={colors.text} />
                  <Text style={[styles.actionBtnText, { color: colors.text }]}>New Tenant</Text>
                </Pressable>

                <Pressable 
                  onPress={() => router.push('/rooms')}
                  style={({ pressed }) => [
                    styles.actionBtn, 
                    { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                    pressed && styles.pressed
                  ]}
                >
                  <Ionicons name="key-outline" size={24} color={colors.text} />
                  <Text style={[styles.actionBtnText, { color: colors.text }]}>Add Room</Text>
                </Pressable>
              </View>
            </View>

            {/* Recent Invoices list */}
            <View style={styles.recentInvoicesContainer}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Billing</Text>
                <Pressable onPress={() => router.push('/billing')} style={({ pressed }) => pressed && styles.pressed}>
                  <Text style={[styles.seeAllText, { color: colors.accent }]}>See All</Text>
                </Pressable>
              </View>

              {recentInvoices.length === 0 ? (
                <View style={[styles.emptyContainer, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                  <Ionicons name="document-text-outline" size={32} color={colors.textSecondary} />
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No invoices generated yet.</Text>
                </View>
              ) : (
                recentInvoices.map((item) => {
                  const badge = getStatusBadgeStyle(item.status);
                  const totalAmount = Number(item.rent_amount) + Number(item.utility_amount);
                  
                  return (
                    <View 
                      key={item.id} 
                      style={[
                        styles.invoiceRow, 
                        { backgroundColor: colors.backgroundElement, borderColor: colors.border }
                      ]}
                    >
                      <View style={styles.invoiceInfo}>
                        <Text style={[styles.invoiceTenantName, { color: colors.text }]} numberOfLines={1}>
                          {item.tenant_name}
                        </Text>
                        <Text style={[styles.invoiceRoomDate, { color: colors.textSecondary }]}>
                          {item.room_number} • Due {new Date(item.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </Text>
                      </View>
                      
                      <View style={styles.invoiceMeta}>
                        <Text style={[styles.invoiceValueText, { color: colors.text }]}>
                          {formatCurrency(totalAmount)}
                        </Text>
                        <View style={[styles.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                          <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                            {item.status}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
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
  headerActions: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'center',
  },
  headerButton: {
    padding: Spacing.two,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 38,
    minHeight: 38,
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
  bentoContainer: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  cardCol: {
    flex: 1,
  },
  bentoCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: Spacing.three,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.two,
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  iconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardValue: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  cardHelper: {
    fontSize: 12,
    fontWeight: '500',
  },
  occupancyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: Spacing.two,
  },
  occupancyCol: {
    flex: 1,
    alignItems: 'center',
  },
  occupancyValue: {
    fontSize: 24,
    fontWeight: '700',
  },
  occupancyLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  dividerVertical: {
    width: 1,
    height: 35,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    marginTop: Spacing.two,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  quickActionsContainer: {
    marginTop: Spacing.two,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: Spacing.two,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.two,
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '600',
  },
  actionGrid: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  actionBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    alignItems: 'center',
    gap: Spacing.one,
    elevation: 1,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  recentInvoicesContainer: {
    marginTop: Spacing.two,
  },
  emptyContainer: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.five,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  emptyText: {
    fontSize: 14,
  },
  invoiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    marginBottom: Spacing.two,
  },
  invoiceInfo: {
    flex: 1,
    marginRight: Spacing.three,
  },
  invoiceTenantName: {
    fontSize: 15,
    fontWeight: '600',
  },
  invoiceRoomDate: {
    fontSize: 12,
    marginTop: 2,
  },
  invoiceMeta: {
    alignItems: 'flex-end',
    gap: 4,
  },
  invoiceValueText: {
    fontSize: 15,
    fontWeight: '700',
  },
  statusBadge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },
});
