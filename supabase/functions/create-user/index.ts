// Supabase Edge Function: create-user
// Creates a Supabase Auth user and inserts a matching row into public.user_profiles
// Access: only super_admin (enforced by reading public.user_profiles using caller JWT)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type AppRole = "super_admin" | "admin" | "user";

interface CreateUserInput {
  email: string;
  password: string;
  username?: string;
  autoConfirm: boolean;
  role: "admin" | "user";
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Method not allowed" }),
        { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : null;
    if (!jwt) {
      return new Response(
        JSON.stringify({ error: "Missing Authorization bearer token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!url || !anonKey || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: "Missing Supabase env vars" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const payload = (await req.json()) as CreateUserInput;
    const email = (payload.email ?? "").trim().toLowerCase();
    const password = payload.password ?? "";
    const username = payload.username?.trim() || null;
    const autoConfirm = !!payload.autoConfirm;
    const role = payload.role;

    if (!email || !password) {
      return new Response(
        JSON.stringify({ error: "Email and password are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (role !== "admin" && role !== "user") {
      return new Response(
        JSON.stringify({ error: "Invalid role" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Client with caller JWT (for authorization check via RLS)
    const caller = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { persistSession: false },
    });

    const { data: callerUserData, error: callerUserErr } = await caller.auth.getUser();
    if (callerUserErr || !callerUserData?.user) {
      return new Response(
        JSON.stringify({ error: "Invalid session" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const callerUserId = callerUserData.user.id;
    const { data: callerProfile, error: callerProfileErr } = await caller
      .from("user_profiles")
      .select("role")
      .eq("user_id", callerUserId)
      .maybeSingle();

    if (callerProfileErr) {
      return new Response(
        JSON.stringify({ error: "Authorization check failed" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const callerRole = (callerProfile?.role as AppRole | undefined) ?? "user";
    if (callerRole !== "super_admin") {
      return new Response(
        JSON.stringify({ error: "Only super_admin can create users" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Admin client with service role
    const admin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: autoConfirm,
    });

    if (createErr || !created.user) {
      return new Response(
        JSON.stringify({ error: createErr?.message || "Failed to create user" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const newUserId = created.user.id;

    const { error: profileErr } = await admin.from("user_profiles").insert({
      user_id: newUserId,
      username,
      role,
    });

    if (profileErr) {
      // best-effort rollback so we don't leave orphan auth users
      await admin.auth.admin.deleteUser(newUserId);
      return new Response(
        JSON.stringify({ error: profileErr.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, user: { id: newUserId, email, username, role } }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ error: String(e) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
