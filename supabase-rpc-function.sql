-- Optional: Create an RPC function for automatic database initialization
-- Run this in Supabase SQL Editor ONCE to enable automatic table creation
-- After running this, the app can automatically create tables if they don't exist

CREATE OR REPLACE FUNCTION initialize_database()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Required for gen_random_uuid()
  CREATE EXTENSION IF NOT EXISTS pgcrypto;

  -- Roles enum
  DO $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
      CREATE TYPE app_role AS ENUM ('super_admin', 'admin', 'user');
    END IF;
  END $$;

  -- User profile (RBAC + username)
  CREATE TABLE IF NOT EXISTS user_profiles (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE,
    role app_role NOT NULL DEFAULT 'user',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  -- Helper functions for RLS
  CREATE OR REPLACE FUNCTION current_app_role()
  RETURNS app_role
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  AS $f$
    SELECT COALESCE(
      (SELECT role FROM public.user_profiles WHERE user_id = auth.uid()),
      'user'::app_role
    );
  $f$;

  CREATE OR REPLACE FUNCTION is_elevated()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  AS $f$
    SELECT current_app_role() IN ('admin'::app_role, 'super_admin'::app_role);
  $f$;

  CREATE OR REPLACE FUNCTION is_super_admin()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  AS $f$
    SELECT current_app_role() = 'super_admin'::app_role;
  $f$;

  -- Create clients table
  CREATE TABLE IF NOT EXISTS clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    gst_no TEXT NOT NULL,
    pan_no TEXT NOT NULL,
    state_code TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  -- Create bank_details table
  CREATE TABLE IF NOT EXISTS bank_details (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    bank_name TEXT NOT NULL,
    account_no TEXT NOT NULL,
    ifsc_code TEXT NOT NULL,
    branch_name TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  -- Create items table
  CREATE TABLE IF NOT EXISTS items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    hsn_no TEXT,
    rate DECIMAL(10, 2) NOT NULL DEFAULT 0,
    unit TEXT NOT NULL DEFAULT 'ITEM',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  -- Create bills table
  CREATE TABLE IF NOT EXISTS bills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    bill_no TEXT NOT NULL,
    date DATE NOT NULL,
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    bank_id UUID NOT NULL REFERENCES bank_details(id) ON DELETE CASCADE,
    items JSONB NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL,
    cgst_percent DECIMAL(5, 2) NOT NULL,
    sgst_percent DECIMAL(5, 2) NOT NULL,
    cgst_amount DECIMAL(10, 2) NOT NULL,
    sgst_amount DECIMAL(10, 2) NOT NULL,
    total_after_gst DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'bills_user_bill_no_unique'
    ) THEN
      ALTER TABLE bills
        ADD CONSTRAINT bills_user_bill_no_unique UNIQUE (user_id, bill_no);
    END IF;
  END $$;

  -- Create company_info table (1 row per user)
  CREATE TABLE IF NOT EXISTS company_info (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    gst_no TEXT NOT NULL,
    pan_no TEXT NOT NULL,
    state_code TEXT NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'company_info_user_unique'
    ) THEN
      ALTER TABLE company_info
        ADD CONSTRAINT company_info_user_unique UNIQUE (user_id);
    END IF;
  END $$;

  -- Create bill_counter table (per user)
  CREATE TABLE IF NOT EXISTS bill_counter (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    counter INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'bill_counter_user_unique'
    ) THEN
      ALTER TABLE bill_counter
        ADD CONSTRAINT bill_counter_user_unique UNIQUE (user_id);
    END IF;
  END $$;

  -- Create indexes
  CREATE INDEX IF NOT EXISTS idx_bills_client_id ON bills(client_id);
  CREATE INDEX IF NOT EXISTS idx_bills_bank_id ON bills(bank_id);
  CREATE INDEX IF NOT EXISTS idx_bills_date ON bills(date);
  CREATE INDEX IF NOT EXISTS idx_bills_bill_no ON bills(bill_no);
  CREATE INDEX IF NOT EXISTS idx_clients_user_id ON clients(user_id);
  CREATE INDEX IF NOT EXISTS idx_bank_details_user_id ON bank_details(user_id);
  CREATE INDEX IF NOT EXISTS idx_items_user_id ON items(user_id);
  CREATE INDEX IF NOT EXISTS idx_bills_user_id ON bills(user_id);
  CREATE INDEX IF NOT EXISTS idx_company_info_user_id ON company_info(user_id);
  CREATE INDEX IF NOT EXISTS idx_bill_counter_user_id ON bill_counter(user_id);

  -- Enable Row Level Security
  ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
  ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
  ALTER TABLE bank_details ENABLE ROW LEVEL SECURITY;
  ALTER TABLE items ENABLE ROW LEVEL SECURITY;
  ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
  ALTER TABLE company_info ENABLE ROW LEVEL SECURITY;
  ALTER TABLE bill_counter ENABLE ROW LEVEL SECURITY;

  -- Policies
  DROP POLICY IF EXISTS "user_profiles_select_own_or_elevated" ON user_profiles;
  CREATE POLICY "user_profiles_select_own_or_elevated"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR is_elevated());

  DROP POLICY IF EXISTS "user_profiles_insert_super_admin" ON user_profiles;
  CREATE POLICY "user_profiles_insert_super_admin"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (is_super_admin());

  DROP POLICY IF EXISTS "user_profiles_update_super_admin" ON user_profiles;
  CREATE POLICY "user_profiles_update_super_admin"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

  DROP POLICY IF EXISTS "user_profiles_delete_super_admin" ON user_profiles;
  CREATE POLICY "user_profiles_delete_super_admin"
  ON user_profiles
  FOR DELETE
  TO authenticated
  USING (is_super_admin());

  -- clients
  DROP POLICY IF EXISTS "clients_select_scope" ON clients;
  CREATE POLICY "clients_select_scope" ON clients
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_elevated());

  DROP POLICY IF EXISTS "clients_insert_scope" ON clients;
  CREATE POLICY "clients_insert_scope" ON clients
  FOR INSERT TO authenticated
  WITH CHECK ((user_id = auth.uid()) OR is_elevated());

  DROP POLICY IF EXISTS "clients_update_scope" ON clients;
  CREATE POLICY "clients_update_scope" ON clients
  FOR UPDATE TO authenticated
  USING ((user_id = auth.uid()) OR is_elevated())
  WITH CHECK ((user_id = auth.uid()) OR is_elevated());

  DROP POLICY IF EXISTS "clients_delete_scope" ON clients;
  CREATE POLICY "clients_delete_scope" ON clients
  FOR DELETE TO authenticated
  USING ((user_id = auth.uid() AND current_app_role() = 'user'::app_role) OR is_super_admin());

  -- bank_details
  DROP POLICY IF EXISTS "bank_details_select_scope" ON bank_details;
  CREATE POLICY "bank_details_select_scope" ON bank_details
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_elevated());

  DROP POLICY IF EXISTS "bank_details_insert_scope" ON bank_details;
  CREATE POLICY "bank_details_insert_scope" ON bank_details
  FOR INSERT TO authenticated
  WITH CHECK ((user_id = auth.uid()) OR is_elevated());

  DROP POLICY IF EXISTS "bank_details_update_scope" ON bank_details;
  CREATE POLICY "bank_details_update_scope" ON bank_details
  FOR UPDATE TO authenticated
  USING ((user_id = auth.uid()) OR is_elevated())
  WITH CHECK ((user_id = auth.uid()) OR is_elevated());

  DROP POLICY IF EXISTS "bank_details_delete_scope" ON bank_details;
  CREATE POLICY "bank_details_delete_scope" ON bank_details
  FOR DELETE TO authenticated
  USING ((user_id = auth.uid() AND current_app_role() = 'user'::app_role) OR is_super_admin());

  -- items
  DROP POLICY IF EXISTS "items_select_scope" ON items;
  CREATE POLICY "items_select_scope" ON items
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_elevated());

  DROP POLICY IF EXISTS "items_insert_scope" ON items;
  CREATE POLICY "items_insert_scope" ON items
  FOR INSERT TO authenticated
  WITH CHECK ((user_id = auth.uid()) OR is_elevated());

  DROP POLICY IF EXISTS "items_update_scope" ON items;
  CREATE POLICY "items_update_scope" ON items
  FOR UPDATE TO authenticated
  USING ((user_id = auth.uid()) OR is_elevated())
  WITH CHECK ((user_id = auth.uid()) OR is_elevated());

  DROP POLICY IF EXISTS "items_delete_scope" ON items;
  CREATE POLICY "items_delete_scope" ON items
  FOR DELETE TO authenticated
  USING ((user_id = auth.uid() AND current_app_role() = 'user'::app_role) OR is_super_admin());

  -- company_info
  DROP POLICY IF EXISTS "company_info_select_scope" ON company_info;
  CREATE POLICY "company_info_select_scope" ON company_info
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_elevated());

  DROP POLICY IF EXISTS "company_info_insert_scope" ON company_info;
  CREATE POLICY "company_info_insert_scope" ON company_info
  FOR INSERT TO authenticated
  WITH CHECK ((user_id = auth.uid()) OR is_elevated());

  DROP POLICY IF EXISTS "company_info_update_scope" ON company_info;
  CREATE POLICY "company_info_update_scope" ON company_info
  FOR UPDATE TO authenticated
  USING ((user_id = auth.uid()) OR is_elevated())
  WITH CHECK ((user_id = auth.uid()) OR is_elevated());

  DROP POLICY IF EXISTS "company_info_delete_scope" ON company_info;
  CREATE POLICY "company_info_delete_scope" ON company_info
  FOR DELETE TO authenticated
  USING (is_super_admin());

  -- bills
  DROP POLICY IF EXISTS "bills_select_scope" ON bills;
  CREATE POLICY "bills_select_scope" ON bills
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_elevated());

  DROP POLICY IF EXISTS "bills_insert_scope" ON bills;
  CREATE POLICY "bills_insert_scope" ON bills
  FOR INSERT TO authenticated
  WITH CHECK (
    (
      user_id = auth.uid()
      AND (
        current_app_role() <> 'user'::app_role
        OR EXISTS (SELECT 1 FROM company_info ci WHERE ci.user_id = auth.uid())
      )
      AND EXISTS (SELECT 1 FROM clients c WHERE c.id = client_id AND (c.user_id = auth.uid() OR is_elevated()))
      AND EXISTS (SELECT 1 FROM bank_details b WHERE b.id = bank_id AND (b.user_id = auth.uid() OR is_elevated()))
    )
    OR is_elevated()
  );

  DROP POLICY IF EXISTS "bills_update_scope" ON bills;
  CREATE POLICY "bills_update_scope" ON bills
  FOR UPDATE TO authenticated
  USING ((user_id = auth.uid()) OR is_elevated())
  WITH CHECK (
    (
      user_id = auth.uid()
      AND (
        current_app_role() <> 'user'::app_role
        OR EXISTS (SELECT 1 FROM company_info ci WHERE ci.user_id = auth.uid())
      )
      AND EXISTS (SELECT 1 FROM clients c WHERE c.id = client_id AND (c.user_id = auth.uid() OR is_elevated()))
      AND EXISTS (SELECT 1 FROM bank_details b WHERE b.id = bank_id AND (b.user_id = auth.uid() OR is_elevated()))
    )
    OR is_elevated()
  );

  DROP POLICY IF EXISTS "bills_delete_scope" ON bills;
  CREATE POLICY "bills_delete_scope" ON bills
  FOR DELETE TO authenticated
  USING ((user_id = auth.uid() AND current_app_role() = 'user'::app_role) OR is_super_admin());

  -- bill_counter
  DROP POLICY IF EXISTS "bill_counter_select_scope" ON bill_counter;
  CREATE POLICY "bill_counter_select_scope" ON bill_counter
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_elevated());

  DROP POLICY IF EXISTS "bill_counter_insert_scope" ON bill_counter;
  CREATE POLICY "bill_counter_insert_scope" ON bill_counter
  FOR INSERT TO authenticated
  WITH CHECK ((user_id = auth.uid()) OR is_elevated());

  DROP POLICY IF EXISTS "bill_counter_update_scope" ON bill_counter;
  CREATE POLICY "bill_counter_update_scope" ON bill_counter
  FOR UPDATE TO authenticated
  USING ((user_id = auth.uid()) OR is_elevated())
  WITH CHECK ((user_id = auth.uid()) OR is_elevated());

  DROP POLICY IF EXISTS "bill_counter_delete_scope" ON bill_counter;
  CREATE POLICY "bill_counter_delete_scope" ON bill_counter
  FOR DELETE TO authenticated
  USING (is_super_admin());

  -- RPC for username->email lookup (enables login with username)
  CREATE OR REPLACE FUNCTION lookup_email_by_username(p_username text)
  RETURNS text
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  AS $f$
    SELECT u.email
    FROM public.user_profiles up
    JOIN auth.users u ON u.id = up.user_id
    WHERE up.username = p_username
    LIMIT 1;
  $f$;

  GRANT EXECUTE ON FUNCTION lookup_email_by_username(text) TO anon;
  GRANT EXECUTE ON FUNCTION lookup_email_by_username(text) TO authenticated;

  RETURN json_build_object(
    'success', true,
    'message', 'Database initialized successfully'
  );
END;
$$;

-- Grant execute permission to authenticated users (or anon if you want)
-- Adjust based on your security needs
GRANT EXECUTE ON FUNCTION initialize_database() TO anon;
GRANT EXECUTE ON FUNCTION initialize_database() TO authenticated;

