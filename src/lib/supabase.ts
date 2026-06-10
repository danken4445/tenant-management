import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Retrieve environment variables
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://placeholder-project-id.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/**
 * Types matching the database schema
 */
export interface Room {
  id: string;
  room_number: string;
  base_rent: number;
  landlord_id: string;
  created_at: string;
}

export interface Tenant {
  id: string;
  name: string;
  contact_info: string | null;
  room_id: string | null;
  move_in_date: string;
  landlord_id: string;
  created_at: string;
  // Joined relation fields
  rooms?: Room | null;
}

export interface UtilityLog {
  id: string;
  room_id: string;
  reading_date: string;
  meter_reading: number;
  landlord_id: string;
  created_at: string;
  // Joined relation fields
  rooms?: Room;
}

export interface Invoice {
  id: string;
  tenant_id: string;
  due_date: string;
  rent_amount: number;
  utility_amount: number;
  status: 'Pending' | 'Paid' | 'Overdue';
  landlord_id: string;
  created_at: string;
  // Joined relation fields
  tenants?: Tenant & { rooms?: Room | null };
}
