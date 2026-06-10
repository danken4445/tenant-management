import { supabase, Room, Tenant, UtilityLog, Invoice } from './supabase';

// Check if Supabase URL is placeholder
const isSupabaseConfigured = 
  process.env.EXPO_PUBLIC_SUPABASE_URL && 
  !process.env.EXPO_PUBLIC_SUPABASE_URL.includes('placeholder-project-id');

// -------------------------------------------------------------
// IN-MEMORY MOCK STORE FOR OFF-LINE TEST/PREVIEW
// -------------------------------------------------------------
let mockRooms: Room[] = [
  { id: 'r1', room_number: 'Room 101', base_rent: 450.00, landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'r2', room_number: 'Room 102', base_rent: 500.00, landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'r3', room_number: 'Room 103', base_rent: 400.00, landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'r4', room_number: 'Room 104', base_rent: 480.00, landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'r5', room_number: 'Room 105', base_rent: 550.00, landlord_id: 'l1', created_at: new Date().toISOString() },
];

let mockTenants: Tenant[] = [
  { id: 't1', name: 'John Miller', contact_info: 'john.miller@email.com', room_id: 'r1', move_in_date: '2026-01-15', landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 't2', name: 'Sarah Connor', contact_info: '+1 (555) 019-2834', room_id: 'r2', move_in_date: '2026-02-01', landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 't3', name: 'David Smith', contact_info: 'david.smith@email.com', room_id: 'r4', move_in_date: '2026-03-10', landlord_id: 'l1', created_at: new Date().toISOString() },
];

let mockUtilitiesLog: UtilityLog[] = [
  { id: 'u1', room_id: 'r1', reading_date: '2026-04-30', meter_reading: 12450.0, landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'u2', room_id: 'r1', reading_date: '2026-05-30', meter_reading: 12580.0, landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'u3', room_id: 'r2', reading_date: '2026-04-30', meter_reading: 8900.0, landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'u4', room_id: 'r2', reading_date: '2026-05-30', meter_reading: 9020.0, landlord_id: 'l1', created_at: new Date().toISOString() },
];

let mockInvoices: Invoice[] = [
  { id: 'i1', tenant_id: 't1', due_date: '2026-05-05', rent_amount: 450.00, utility_amount: 60.00, status: 'Paid', landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'i2', tenant_id: 't2', due_date: '2026-05-05', rent_amount: 500.00, utility_amount: 55.00, status: 'Paid', landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'i3', tenant_id: 't1', due_date: '2026-06-05', rent_amount: 450.00, utility_amount: 78.00, status: 'Overdue', landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'i4', tenant_id: 't2', due_date: '2026-06-05', rent_amount: 500.00, utility_amount: 72.00, status: 'Pending', landlord_id: 'l1', created_at: new Date().toISOString() },
  { id: 'i5', tenant_id: 't3', due_date: '2026-06-15', rent_amount: 480.00, utility_amount: 0.00, status: 'Pending', landlord_id: 'l1', created_at: new Date().toISOString() },
];

// -------------------------------------------------------------
// DATABASE SERVICE EXPORTS
// -------------------------------------------------------------
export const dbService = {
  // Check if live DB is used
  isLive: () => isSupabaseConfigured,

  // --- Rooms ---
  getRooms: async (): Promise<Room[]> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('rooms').select('*').order('room_number');
      if (error) throw error;
      return data || [];
    }
    return [...mockRooms].sort((a, b) => a.room_number.localeCompare(b.room_number));
  },

  createRoom: async (room: Omit<Room, 'id' | 'landlord_id' | 'created_at'>): Promise<Room> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('rooms').insert(room).select().single();
      if (error) throw error;
      return data;
    }
    const newRoom: Room = {
      id: Math.random().toString(36).substring(7),
      room_number: room.room_number,
      base_rent: Number(room.base_rent),
      landlord_id: 'l1',
      created_at: new Date().toISOString(),
    };
    mockRooms.push(newRoom);
    return newRoom;
  },

  updateRoom: async (id: string, room: Partial<Room>): Promise<Room> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('rooms').update(room).eq('id', id).select().single();
      if (error) throw error;
      return data;
    }
    const index = mockRooms.findIndex(r => r.id === id);
    if (index === -1) throw new Error('Room not found');
    mockRooms[index] = { ...mockRooms[index], ...room };
    return mockRooms[index];
  },

  deleteRoom: async (id: string): Promise<void> => {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('rooms').delete().eq('id', id);
      if (error) throw error;
      return;
    }
    mockRooms = mockRooms.filter(r => r.id !== id);
    // Cascade nullify in tenants
    mockTenants = mockTenants.map(t => t.room_id === id ? { ...t, room_id: null } : t);
  },

  // --- Tenants ---
  getTenants: async (): Promise<(Tenant & { room_number?: string })[]> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('tenants')
        .select('*, rooms(room_number)');
      if (error) throw error;
      return (data || []).map((t: any) => ({
        ...t,
        room_number: t.rooms ? t.rooms.room_number : undefined
      }));
    }
    return mockTenants.map(t => {
      const room = mockRooms.find(r => r.id === t.room_id);
      return {
        ...t,
        room_number: room ? room.room_number : undefined
      };
    });
  },

  createTenant: async (tenant: Omit<Tenant, 'id' | 'landlord_id' | 'created_at'>): Promise<Tenant> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('tenants').insert(tenant).select().single();
      if (error) throw error;
      return data;
    }
    const newTenant: Tenant = {
      id: Math.random().toString(36).substring(7),
      name: tenant.name,
      contact_info: tenant.contact_info,
      room_id: tenant.room_id,
      move_in_date: tenant.move_in_date,
      landlord_id: 'l1',
      created_at: new Date().toISOString(),
    };
    mockTenants.push(newTenant);
    return newTenant;
  },

  updateTenant: async (id: string, tenant: Partial<Tenant>): Promise<Tenant> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('tenants').update(tenant).eq('id', id).select().single();
      if (error) throw error;
      return data;
    }
    const index = mockTenants.findIndex(t => t.id === id);
    if (index === -1) throw new Error('Tenant not found');
    mockTenants[index] = { ...mockTenants[index], ...tenant };
    return mockTenants[index];
  },

  deleteTenant: async (id: string): Promise<void> => {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('tenants').delete().eq('id', id);
      if (error) throw error;
      return;
    }
    mockTenants = mockTenants.filter(t => t.id !== id);
    // Remove related invoices
    mockInvoices = mockInvoices.filter(i => i.tenant_id !== id);
  },

  // --- Utilities Log ---
  getUtilitiesLogs: async (): Promise<UtilityLog[]> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('utilities_log').select('*').order('reading_date', { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return [...mockUtilitiesLog].sort((a, b) => b.reading_date.localeCompare(a.reading_date));
  },

  getLatestUtilityReading: async (roomId: string): Promise<number> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('utilities_log')
        .select('meter_reading')
        .eq('room_id', roomId)
        .order('reading_date', { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0]?.meter_reading || 0;
    }
    const readings = mockUtilitiesLog
      .filter(u => u.room_id === roomId)
      .sort((a, b) => b.reading_date.localeCompare(a.reading_date));
    return readings.length > 0 ? readings[0].meter_reading : 0;
  },

  // --- Invoices ---
  getInvoices: async (): Promise<(Invoice & { tenant_name?: string; room_number?: string })[]> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('invoices')
        .select('*, tenants(name, rooms(room_number))')
        .order('due_date', { ascending: false });
      if (error) throw error;
      return (data || []).map((i: any) => ({
        ...i,
        tenant_name: i.tenants ? i.tenants.name : 'Unknown Tenant',
        room_number: i.tenants?.rooms ? i.tenants.rooms.room_number : 'Unassigned'
      }));
    }
    return mockInvoices.map(i => {
      const tenant = mockTenants.find(t => t.id === i.tenant_id);
      const room = tenant ? mockRooms.find(r => r.id === tenant.room_id) : null;
      return {
        ...i,
        tenant_name: tenant ? tenant.name : 'Unknown Tenant',
        room_number: room ? room.room_number : 'Unassigned'
      };
    }).sort((a, b) => b.due_date.localeCompare(a.due_date));
  },

  updateInvoiceStatus: async (id: string, status: 'Pending' | 'Paid' | 'Overdue'): Promise<Invoice> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('invoices')
        .update({ status })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
    const index = mockInvoices.findIndex(i => i.id === id);
    if (index === -1) throw new Error('Invoice not found');
    mockInvoices[index].status = status;
    return mockInvoices[index];
  },

  // Core Utility Billing Calculator & Generator
  generateTenantInvoice: async (
    tenantId: string,
    readingDate: string,
    currentReading: number,
    kwhRate: number,
    dueDate: string
  ): Promise<Invoice> => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.rpc('generate_tenant_invoice', {
        p_tenant_id: tenantId,
        p_reading_date: readingDate,
        p_current_reading: currentReading,
        p_kwh_rate: kwhRate,
        p_due_date: dueDate,
      });
      if (error) throw error;
      return data;
    }

    // JS Mock Implementation of the SQL RPC
    const tenant = mockTenants.find(t => t.id === tenantId);
    if (!tenant) throw new Error('Tenant not found');
    if (!tenant.room_id) throw new Error('Tenant is not assigned to a room');

    const room = mockRooms.find(r => r.id === tenant.room_id);
    if (!room) throw new Error('Room not found');

    // Find previous reading
    const previousLogs = mockUtilitiesLog
      .filter(u => u.room_id === room.id && u.reading_date < readingDate)
      .sort((a, b) => b.reading_date.localeCompare(a.reading_date));
    
    const previousReading = previousLogs.length > 0 ? previousLogs[0].meter_reading : currentReading;
    let consumption = currentReading - previousReading;
    if (consumption < 0) consumption = 0;

    const utilityBill = consumption * kwhRate;

    // Log the new meter reading
    const newLog: UtilityLog = {
      id: Math.random().toString(36).substring(7),
      room_id: room.id,
      reading_date: readingDate,
      meter_reading: currentReading,
      landlord_id: 'l1',
      created_at: new Date().toISOString()
    };
    mockUtilitiesLog.push(newLog);

    // Create the invoice
    const newInvoice: Invoice = {
      id: Math.random().toString(36).substring(7),
      tenant_id: tenantId,
      due_date: dueDate,
      rent_amount: room.base_rent,
      utility_amount: Number(utilityBill.toFixed(2)),
      status: 'Pending',
      landlord_id: 'l1',
      created_at: new Date().toISOString()
    };
    mockInvoices.push(newInvoice);

    return newInvoice;
  },

  // High-Level Dashboard Statistics Calculator
  getDashboardStats: async () => {
    // Helper to get raw data
    const rooms = await dbService.getRooms();
    const tenants = await dbService.getTenants();
    const invoices = await dbService.getInvoices();

    // 1. Calculate Occupied vs Vacant Rooms
    const occupiedRoomIds = new Set(tenants.map(t => t.room_id).filter(id => id !== null));
    const totalRooms = rooms.length;
    const occupiedRooms = occupiedRoomIds.size;
    const vacantRooms = totalRooms - occupiedRooms;

    // 2. Revenue Calculations
    let totalRevenue = 0; // Cumulative Paid invoices amount
    let outstandingBalances = 0; // Cumulative Pending + Overdue invoices amount

    invoices.forEach(inv => {
      const invoiceTotal = Number(inv.rent_amount) + Number(inv.utility_amount);
      if (inv.status === 'Paid') {
        totalRevenue += invoiceTotal;
      } else {
        outstandingBalances += invoiceTotal;
      }
    });

    // 3. Count of invoices by status
    const pendingCount = invoices.filter(inv => inv.status === 'Pending').length;
    const overdueCount = invoices.filter(inv => inv.status === 'Overdue').length;

    return {
      totalRooms,
      occupiedRooms,
      vacantRooms,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      outstandingBalances: Number(outstandingBalances.toFixed(2)),
      pendingCount,
      overdueCount,
    };
  }
};
