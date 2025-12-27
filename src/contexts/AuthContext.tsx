import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export type AppRole = "super_admin" | "admin" | "user";

export interface AuthUserProfile {
  userId: string;
  username: string | null;
  role: AppRole;
}

interface AuthContextType {
  isLoading: boolean;
  session: Session | null;
  user: User | null;
  profile: AuthUserProfile | null;
  isAuthenticated: boolean;
  hasCompanyInfo: boolean;
  selectedTemplate: string;
  setSelectedTemplate: (template: string) => void;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};

const STORAGE_KEY = 'selected_invoice_template';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [sessionLoading, setSessionLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AuthUserProfile | null>(null);
  const [hasCompanyInfo, setHasCompanyInfo] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState("template-one");

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        setSession(data.session ?? null);
        setUser(data.session?.user ?? null);
      } finally {
        if (active) setSessionLoading(false);
      }
    };

    load();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
    });

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      setSelectedTemplate(saved);
    }

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      if (!user) {
        setProfile(null);
        setHasCompanyInfo(false);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);

      // Profile is required for RBAC. This must be created by Super Admin.
      const { data: prof, error: profErr } = await supabase
        .from("user_profiles")
        .select("user_id, username, role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;

      let loadedRole: AppRole = "user";
      if (profErr) {
        setProfile(null);
      } else if (prof) {
        loadedRole = (prof.role as AppRole) ?? "user";
        setProfile({
          userId: prof.user_id,
          username: prof.username,
          role: loadedRole,
        });
      } else {
        setProfile(null);
      }

      // Only check company_info for regular users
      // Admins and super_admins don't need company info
      if (loadedRole === "user") {
        const { data: ci, error: ciErr } = await supabase
          .from("company_info")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!active) return;
        setHasCompanyInfo(!ciErr && !!ci);
      } else {
        // Admins/super_admins always bypass company check
        setHasCompanyInfo(true);
      }

      if (active) setProfileLoading(false);
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const login = async (identifier: string, password: string) => {
    const id = identifier.trim();
    const isEmail = id.includes("@");

    let email = id;
    if (!isEmail) {
      const { data, error } = await supabase.rpc("lookup_email_by_username", { p_username: id });
      if (error || !data) {
        throw new Error("Invalid username or password");
      }
      email = data as string;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  };

  const logout = () => {
    void supabase.auth.signOut();
  };

  const isAuthenticated = !!session;
  // isLoading is true until both session AND profile are loaded
  const isLoading = sessionLoading || (isAuthenticated && profileLoading);

  const value = useMemo<AuthContextType>(
    () => ({
      isLoading,
      session,
      user,
      profile,
      isAuthenticated,
      hasCompanyInfo,
      selectedTemplate,
      setSelectedTemplate,
      login,
      logout,
    }),
    [isLoading, session, user, profile, isAuthenticated, hasCompanyInfo, selectedTemplate]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
