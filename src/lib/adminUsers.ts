import { supabase } from "@/lib/supabase";
import type { AppRole } from "@/contexts/AuthContext";

export interface CreateUserInput {
  email: string;
  password: string;
  username?: string;
  autoConfirm: boolean;
  role: Exclude<AppRole, "super_admin">;
}

export interface CreateUserResult {
  userId: string;
  email: string;
  username?: string;
  role: string;
}

export async function createUserAsSuperAdmin(input: CreateUserInput): Promise<CreateUserResult> {
  const { data, error } = await supabase.functions.invoke("create-user", {
    body: input,
  });

  // Handle Supabase function invoke errors
  if (error) {
    throw new Error(error.message || "Failed to invoke create-user function");
  }

  // Handle application-level errors from the edge function
  if (data?.error) {
    throw new Error(data.error);
  }

  // Handle success response - edge function returns { success: true, user: {...} }
  if (data?.success && data?.user) {
    return {
      userId: data.user.id,
      email: data.user.email,
      username: data.user.username || undefined,
      role: data.user.role,
    };
  }

  // Fallback for unexpected response format
  if (data?.userId && data?.email) {
    return data as CreateUserResult;
  }

  throw new Error("Unexpected response from server");
}
