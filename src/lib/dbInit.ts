import { supabase } from "./supabase";

export interface TableStatus {
  exists: boolean;
  name: string;
}

/**
 * Checks if a table exists by attempting to query it
 */
async function checkTableExists(tableName: string): Promise<boolean> {
  try {
    // Use a HEAD-style request (no data) to avoid relying on any specific column name.
    // This also avoids false negatives for tables whose primary key isn't `id` (e.g. user_profiles.user_id).
    const { error } = await supabase.from(tableName).select("*", { head: true }).limit(1);
    
    // If we get a specific error about table not existing, return false
    if (error) {
      // PGRST205 = "Could not find the table in the schema cache" (PostgREST error)
      // 42P01 = "relation does not exist" (PostgreSQL error)
      if (
        error.code === "PGRST205" ||
        error.code === "42P01" ||
        error.message?.includes("does not exist") ||
        error.message?.includes("Could not find the table") ||
        error.message?.includes("schema cache")
      ) {
        return false;
      }
      // Other errors might mean the table exists but has no data or RLS issues
      // In that case, we assume it exists
      return true;
    }
    return true;
  } catch (error) {
    console.error(`Error checking table ${tableName}:`, error);
    return false;
  }
}

/**
 * Checks the status of all required tables
 */
export async function checkDatabaseTables(): Promise<{
  allExist: boolean;
  tables: TableStatus[];
}> {
  const requiredTables = [
    "user_profiles",
    "clients",
    "bank_details",
    "items",
    "bills",
    "company_info",
    "bill_counter",
  ];
  
  const tableChecks = await Promise.all(
    requiredTables.map(async (table) => ({
      name: table,
      exists: await checkTableExists(table),
    }))
  );

  const allExist = tableChecks.every((t) => t.exists);

  return {
    allExist,
    tables: tableChecks,
  };
}

/**
 * Initializes the database by creating all required tables
 * This uses Supabase REST API to execute SQL
 */
export async function initializeDatabase(): Promise<{
  success: boolean;
  message: string;
  errors?: string[];
}> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const serviceRoleKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return {
      success: false,
      message: "Missing Supabase configuration. Please check your .env file.",
    };
  }

  // Read the SQL schema
  const schemaSQL = await fetch("/supabase-schema.sql")
    .then((res) => res.text())
    .catch(() => null);

  if (!schemaSQL) {
    // If we can't fetch the file, use inline SQL
    const inlineSQL = getInlineSchemaSQL();
    return await executeSQL(supabaseUrl, serviceRoleKey, inlineSQL);
  }

  return await executeSQL(supabaseUrl, serviceRoleKey, schemaSQL);
}

/**
 * Executes SQL using Supabase REST API
 */
async function executeSQL(
  supabaseUrl: string,
  serviceRoleKey: string,
  sql: string
): Promise<{ success: boolean; message: string; errors?: string[] }> {
  try {
    // Split SQL into individual statements
    const statements = sql
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith("--"));

    const errors: string[] = [];

    // Execute each statement
    for (const statement of statements) {
      try {
        const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
          },
          body: JSON.stringify({ query: statement }),
        });

        if (!response.ok) {
          // Try alternative method - direct SQL execution via PostgREST
          // Note: This might not work if exec_sql function doesn't exist
          // We'll need to create it or use a different approach
          const errorText = await response.text();
          errors.push(`Statement failed: ${statement.substring(0, 50)}... - ${errorText}`);
        }
      } catch (error) {
        errors.push(`Error executing statement: ${error}`);
      }
    }

    if (errors.length > 0) {
      return {
        success: false,
        message: "Some database operations failed. Please check the Supabase SQL Editor.",
        errors,
      };
    }

    return {
      success: true,
      message: "Database initialized successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: `Failed to initialize database: ${error}`,
      errors: [String(error)],
    };
  }
}

/**
 * Alternative approach: Use Supabase Management API or create tables via direct SQL execution
 * Since direct SQL execution from client isn't always possible, we'll provide
 * a helper that creates tables using Supabase's REST API with proper permissions
 */
export async function createTablesViaAPI(): Promise<{
  success: boolean;
  message: string;
}> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const serviceRoleKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return {
      success: false,
      message: "Missing Supabase service role key. Cannot create tables automatically.",
    };
  }

  // Since direct SQL execution from client-side is restricted,
  // we'll provide instructions and a way to check status
  return {
    success: false,
    message:
      "Automatic table creation requires server-side execution. Please run the SQL schema in Supabase SQL Editor, or use the setup instructions provided.",
  };
}

/**
 * Gets the inline SQL schema as a fallback
 */
function getInlineSchemaSQL(): string {
  return `
-- ==========================================
-- Multi-user + RBAC schema for Simple Bill Manager (inline fallback)
-- ==========================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE app_role AS ENUM ('super_admin', 'admin', 'user');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  role app_role NOT NULL DEFAULT 'user',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION current_app_role()
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.user_profiles WHERE user_id = auth.uid()),
    'user'::app_role
  );
$$;

CREATE OR REPLACE FUNCTION is_elevated()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT current_app_role() IN ('admin'::app_role, 'super_admin'::app_role);
$$;

CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT current_app_role() = 'super_admin'::app_role;
$$;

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

CREATE TABLE IF NOT EXISTS bank_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  bank_name TEXT NOT NULL,
  account_no TEXT NOT NULL,
  ifsc_code TEXT NOT NULL,
  branch_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  hsn_no TEXT,
  rate DECIMAL(10, 2) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'ITEM',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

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

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE bill_counter ENABLE ROW LEVEL SECURITY;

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

CREATE OR REPLACE FUNCTION lookup_email_by_username(p_username text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT u.email
  FROM public.user_profiles up
  JOIN auth.users u ON u.id = up.user_id
  WHERE up.username = p_username
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION lookup_email_by_username(text) TO anon;
GRANT EXECUTE ON FUNCTION lookup_email_by_username(text) TO authenticated;
  `.trim();
}

/**
 * Attempts to create tables using a Supabase Edge Function or RPC
 * This is a more reliable method if you have an Edge Function set up
 */
export async function createTablesViaRPC(): Promise<{
  success: boolean;
  message: string;
}> {
  try {
    // Try to call an RPC function if it exists
    const { data, error } = await supabase.rpc("initialize_database");

    if (error) {
      // RPC function doesn't exist, return instructions
      return {
        success: false,
        message:
          "Automatic initialization not available. Please run the SQL schema in Supabase SQL Editor. See SUPABASE_SETUP.md for instructions.",
      };
    }

    return {
      success: true,
      message: "Database initialized successfully via RPC!",
    };
  } catch (error) {
    return {
      success: false,
      message: `Failed to initialize: ${error}`,
    };
  }
}

