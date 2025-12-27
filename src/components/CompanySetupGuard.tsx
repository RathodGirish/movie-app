import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import type { ReactNode } from "react";

/**
 * Forces role=user accounts to complete company setup before using the app.
 * Admin/Super Admin bypass this requirement.
 */
export function CompanySetupGuard({ children }: { children: ReactNode }) {
  const { isLoading, profile, hasCompanyInfo } = useAuth();
  const location = useLocation();

  if (isLoading) return <>{children}</>;

  if (profile?.role === "user" && !hasCompanyInfo) {
    if (location.pathname !== "/profile") {
      return <Navigate to="/profile" replace />;
    }
  }

  return <>{children}</>;
}


