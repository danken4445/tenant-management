-- Supabase schema for Boarding House Tenant Management Application
-- Enable UUID generation extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -------------------------------------------------------------
-- 1. ROOMS TABLE
-- -------------------------------------------------------------
CREATE TABLE public.rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_number TEXT NOT NULL,
    base_rent NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (base_rent >= 0),
    landlord_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    
    -- Ensure room numbers are unique per landlord
    CONSTRAINT unique_room_number_per_landlord UNIQUE (landlord_id, room_number)
);

-- Enable Row Level Security
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

-- RLS Policies for Rooms
CREATE POLICY "Landlords can manage their own rooms" 
    ON public.rooms 
    FOR ALL 
    TO authenticated 
    USING (auth.uid() = landlord_id) 
    WITH CHECK (auth.uid() = landlord_id);

-- -------------------------------------------------------------
-- 2. TENANTS TABLE
-- -------------------------------------------------------------
CREATE TABLE public.tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    contact_info TEXT,
    room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
    move_in_date DATE NOT NULL DEFAULT CURRENT_DATE,
    landlord_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

-- RLS Policies for Tenants
CREATE POLICY "Landlords can manage their own tenants" 
    ON public.tenants 
    FOR ALL 
    TO authenticated 
    USING (auth.uid() = landlord_id) 
    WITH CHECK (auth.uid() = landlord_id);

-- -------------------------------------------------------------
-- 3. UTILITIES LOG TABLE (Track electricity readings)
-- -------------------------------------------------------------
CREATE TABLE public.utilities_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    reading_date DATE NOT NULL DEFAULT CURRENT_DATE,
    meter_reading NUMERIC(10, 2) NOT NULL CHECK (meter_reading >= 0),
    landlord_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.utilities_log ENABLE ROW LEVEL SECURITY;

-- RLS Policies for Utilities Log
CREATE POLICY "Landlords can manage their own utilities logs" 
    ON public.utilities_log 
    FOR ALL 
    TO authenticated 
    USING (auth.uid() = landlord_id) 
    WITH CHECK (auth.uid() = landlord_id);

-- -------------------------------------------------------------
-- 4. INVOICES TABLE
-- -------------------------------------------------------------
CREATE TABLE public.invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    due_date DATE NOT NULL,
    rent_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (rent_amount >= 0),
    utility_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (utility_amount >= 0),
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Paid', 'Overdue')),
    landlord_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

-- RLS Policies for Invoices
CREATE POLICY "Landlords can manage their own invoices" 
    ON public.invoices 
    FOR ALL 
    TO authenticated 
    USING (auth.uid() = landlord_id) 
    WITH CHECK (auth.uid() = landlord_id);

-- Create indexes for performance
CREATE INDEX idx_rooms_landlord ON public.rooms(landlord_id);
CREATE INDEX idx_tenants_landlord ON public.tenants(landlord_id);
CREATE INDEX idx_tenants_room ON public.tenants(room_id);
CREATE INDEX idx_utilities_room_date ON public.utilities_log(room_id, reading_date DESC);
CREATE INDEX idx_invoices_tenant ON public.invoices(tenant_id);
CREATE INDEX idx_invoices_landlord ON public.invoices(landlord_id);

-- -------------------------------------------------------------
-- 5. HELPER DATABASE FUNCTION / RPC
-- Calculate utilities and generate monthly invoice in a single transaction
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_tenant_invoice(
    p_tenant_id UUID,
    p_reading_date DATE,
    p_current_reading NUMERIC,
    p_kwh_rate NUMERIC,
    p_due_date DATE
) 
RETURNS public.invoices 
LANGUAGE plpgsql
SECURITY DEFINER -- Runs with privileges of creator (safely accesses rooms and logs)
SET search_path = public
AS $$
DECLARE
    v_room_id UUID;
    v_base_rent NUMERIC;
    v_previous_reading NUMERIC;
    v_consumption NUMERIC;
    v_utility_amount NUMERIC;
    v_landlord_id UUID;
    v_invoice public.invoices;
BEGIN
    -- 1. Get tenant's room, landlord, and base rent details
    SELECT t.room_id, r.base_rent, t.landlord_id
    INTO v_room_id, v_base_rent, v_landlord_id
    FROM public.tenants t
    JOIN public.rooms r ON t.room_id = r.id
    WHERE t.id = p_tenant_id;
    
    IF v_room_id IS NULL THEN
        RAISE EXCEPTION 'Tenant is not currently assigned to a room.';
    END IF;
    
    -- Verify caller matches landlord of the tenant
    IF v_landlord_id <> auth.uid() THEN
        RAISE EXCEPTION 'Unauthorized: You do not own this tenant record.';
    END IF;

    -- 2. Fetch the most recent previous meter reading for this room
    SELECT meter_reading INTO v_previous_reading
    FROM public.utilities_log
    WHERE room_id = v_room_id AND reading_date < p_reading_date
    ORDER BY reading_date DESC, created_at DESC
    LIMIT 1;

    -- If there is no previous reading, assume the first reading defines the starting point
    -- and consumption is 0 (or landlord sets initial starting reading manually)
    IF v_previous_reading IS NULL THEN
        v_previous_reading := p_current_reading;
    END IF;

    -- 3. Calculate consumption (prevent negative consumption)
    v_consumption := p_current_reading - v_previous_reading;
    IF v_consumption < 0 THEN
        v_consumption := 0;
    END IF;

    -- 4. Calculate utility amount
    v_utility_amount := v_consumption * p_kwh_rate;

    -- 5. Insert new utilities log entry
    INSERT INTO public.utilities_log (room_id, reading_date, meter_reading, landlord_id)
    VALUES (v_room_id, p_reading_date, p_current_reading, v_landlord_id);

    -- 6. Insert invoice record
    INSERT INTO public.invoices (tenant_id, due_date, rent_amount, utility_amount, status, landlord_id)
    VALUES (p_tenant_id, p_due_date, v_base_rent, v_utility_amount, 'Pending', v_landlord_id)
    RETURNING * INTO v_invoice;

    RETURN v_invoice;
END;
$$;
