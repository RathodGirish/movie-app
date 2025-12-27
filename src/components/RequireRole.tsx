import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth, type AppRole } from "@/contexts/AuthContext";

const roleHierarchy: Record<AppRole, number> = {
  user: 0,
  admin: 1,
  super_admin: 2,
};

export function RequireRole({ role, children }: { role: AppRole; children: ReactNode }) {
  const { isLoading, profile } = useAuth();
  if (isLoading) return <>{children}</>;

  // Check if user's role level is >= required role level
  const userLevel = profile ? roleHierarchy[profile.role] : -1;
  const requiredLevel = roleHierarchy[role];

  if (userLevel < requiredLevel) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}


